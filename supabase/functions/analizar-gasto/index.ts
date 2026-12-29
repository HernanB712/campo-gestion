// Campo · Gestión — Edge Function "analizar-gasto" (paso 8: carga con IA)
//
// Recibe una foto de factura (base64) y/o un texto dictado por voz, y le pide
// a Claude que sugiera: fecha, monto, moneda, proveedor, descripción, rubro y
// campo. Nunca corrige sola: si algo no está claro, lo deja en null y explica
// por qué en "aviso" — la confirmación final siempre la hace la persona.
//
// La clave de Anthropic se lee de un secreto del proyecto (ANTHROPIC_API_KEY),
// nunca viaja al navegador. Deployá esto desde el dashboard de Supabase
// (Edge Functions → Deploy a new function → Via Editor), pegando este archivo.

import Anthropic from "npm:@anthropic-ai/sdk";

const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: CORS_HEADERS });
  }

  try {
    const { image_base64, image_media_type, texto_dictado, rubros, campos } = await req.json();

    if (!image_base64 && !texto_dictado) {
      return new Response(
        JSON.stringify({ error: "Mandá una foto y/o un texto dictado." }),
        { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }

    const listaRubros: string[] = Array.isArray(rubros) ? rubros : [];
    const listaCampos: string[] = Array.isArray(campos) ? campos : [];

    const partesDescripcion: string[] = [];
    if (image_base64) partesDescripcion.push("una foto de una factura o comprobante");
    if (texto_dictado) partesDescripcion.push(`un texto dictado por voz: "${texto_dictado}"`);

    const content: Anthropic.ContentBlockParam[] = [];
    if (image_base64) {
      content.push({
        type: "image",
        source: { type: "base64", media_type: image_media_type || "image/jpeg", data: image_base64 },
      });
    }
    content.push({
      type: "text",
      text:
        `Esto es ${partesDescripcion.join(" y ")}, de un gasto de un campo agropecuario en Argentina. ` +
        `Extraé los datos del gasto. Si un dato no está claro o no figura, dejalo en null y explicá por qué en "aviso" — nunca inventes un valor. ` +
        `Si te dan un precio por hectárea (o por unidad) Y la cantidad de hectáreas (o unidades) tratadas en el mismo texto, sí podés calcular vos el monto total multiplicando ambos — no es inventar, es la cuenta que te dieron los datos para hacer; explicá esa cuenta en "aviso" para que se pueda revisar. Si falta precio por hectárea o la cantidad de hectáreas, dejá "monto" en null y pedí el dato que falta. ` +
        `Si el monto que se ve es muy distinto de lo que parecería razonable, o hay algo ambiguo, avisalo igual en "aviso". ` +
        `Para "campo": "Campo chico" y "Campo grande" son los dos campos propios. Si el texto dice explícitamente que el gasto es general, de la empresa, no es de un campo puntual, o es de un vehículo/insumo compartido entre campos (ej. combustible de una camioneta que se usa en los dos), elegí "General" — no inventes ni fuerces "Campo chico" o "Campo grande" en ese caso. ` +
        `Para "moneda": si el texto dice "pesos", "$" o "ARS" es ARS; si dice "dólares" o "USD" es USD. Solo dejalo en null si de verdad no se menciona ninguna de las dos.`,
    });

    // Anthropic structured outputs no acepta "type": ["string","null"] (eso dio
    // el error "Enum value ... does not match declared type") -- un campo
    // opcional se expresa como anyOf: [{...}, {type:"null"}].
    const nullable = (schema: Record<string, unknown>) => ({ anyOf: [schema, { type: "null" }] });
    const enumONull = (valores: string[]) => valores.length
      ? nullable({ type: "string", enum: valores })
      : nullable({ type: "string" });

    const schema = {
      type: "object",
      properties: {
        fecha: nullable({ type: "string", description: "Fecha del gasto en formato YYYY-MM-DD" }),
        monto: nullable({ type: "number", description: "Monto numérico, sin símbolo de moneda" }),
        moneda: nullable({ type: "string", enum: ["ARS", "USD"] }),
        proveedor: nullable({ type: "string" }),
        descripcion_sugerida: nullable({ type: "string", description: "Descripción corta, ej: Gasoil camioneta" }),
        rubro_sugerido: enumONull(listaRubros),
        campo_sugerido: enumONull(listaCampos),
        confianza: { type: "string", enum: ["alta", "media", "baja"] },
        aviso: nullable({ type: "string", description: "Aviso en castellano para el usuario, o null si no hay nada que avisar" }),
      },
      required: [
        "fecha", "monto", "moneda", "proveedor", "descripcion_sugerida",
        "rubro_sugerido", "campo_sugerido", "confianza", "aviso",
      ],
      additionalProperties: false,
    };

    const response = await anthropic.messages.create({
      model: "claude-opus-4-8",
      max_tokens: 1024,
      system:
        "Ayudás a cargar gastos de un campo agropecuario en Argentina a partir de una foto de factura y/o un dictado " +
        "de voz. Tu trabajo es extraer datos, nunca inventarlos ni corregir en silencio: si algo no está claro, se " +
        "deja en null y se explica en el campo aviso para que la persona lo confirme con un toque.",
      messages: [{ role: "user", content }],
      output_config: { format: { type: "json_schema", schema } },
    } as Anthropic.MessageCreateParams);

    const textBlock = response.content.find((b) => b.type === "text");
    const datos = textBlock && "text" in textBlock ? JSON.parse(textBlock.text) : null;

    // Vehículos (combustible, mantenimiento, seguro, etc.) son gastos de la
    // empresa en general, no de un campo puntual -- no cambian si cambia el
    // vehículo. Si la IA no detectó un campo explícito en el texto, se asume
    // "General" sin que haga falta aclararlo cada vez.
    if (datos && datos.rubro_sugerido === "Vehículos" && !datos.campo_sugerido && listaCampos.includes("General")) {
      datos.campo_sugerido = "General";
    }

    // Si el dictado dice explícitamente "pesos" o "dólares", se toma esa
    // moneda directo, sin depender de que la IA lo interprete -- en
    // Argentina nadie dice "ARS" ni "pesos argentinos" en voz alta.
    if (datos && !datos.moneda && texto_dictado) {
      const t = texto_dictado.toLowerCase();
      if (/\bpesos?\b/.test(t)) datos.moneda = "ARS";
      else if (/\bd[óo]lares?\b/.test(t) || /\busd\b/.test(t)) datos.moneda = "USD";
    }

    return new Response(JSON.stringify({ datos }), {
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }
});
