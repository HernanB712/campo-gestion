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
        `Si el monto que se ve es muy distinto de lo que parecería razonable, o hay algo ambiguo, avisalo igual en "aviso".`,
    });

    const schema = {
      type: "object",
      properties: {
        fecha: { type: ["string", "null"], description: "Fecha del gasto en formato YYYY-MM-DD" },
        monto: { type: ["number", "null"], description: "Monto numérico, sin símbolo de moneda" },
        moneda: { type: ["string", "null"], enum: ["ARS", "USD", null] },
        proveedor: { type: ["string", "null"] },
        descripcion_sugerida: { type: ["string", "null"], description: "Descripción corta, ej: Gasoil camioneta" },
        rubro_sugerido: { type: ["string", "null"], enum: [...listaRubros, null] },
        campo_sugerido: { type: ["string", "null"], enum: [...listaCampos, null] },
        confianza: { type: "string", enum: ["alta", "media", "baja"] },
        aviso: { type: ["string", "null"], description: "Aviso en castellano para el usuario, o null si no hay nada que avisar" },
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
