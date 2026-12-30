# Campo · Gestión — Hoja de ruta v2

Este archivo es el contexto de trabajo para Claude Code. Leelo completo antes de empezar.
Usuario: Hernán (administra los números del campo de su mamá, que es la dueña). Hablamos en castellano rioplatense.

## Punto de partida
- Hoy existe una app de un solo archivo HTML (`campo_cereales_XX.html`, la versión más nueva está en esta carpeta).
- Pestañas actuales: Stock (por cereal y acopio, valuado en USD MEP), Movimientos (Cosecha / Venta / Traslado), Precios & Gráfico (histórico hasta 5 años).
- Cereales: Soja, Maíz, Girasol, Trigo. Acopios: Morel Vuliez, ATS, Cargill.
- Precios: pizarra de la Bolsa de Comercio de Rosario (BCR), convertidos a dólar MEP (API de Ámbito, con tabla mensual de respaldo).
- Librerías: Chart.js, SheetJS. Los datos hoy viven en localStorage del navegador.
- Problema actual: Hernán baja a mano un Excel de BCR y lo importa. Quiere que eso se haga solo.

## Reglas que no se negocian
1. Todo cambio general aplica igual a los cuatro cereales. Olvidarse de uno (casi siempre Trigo) es el error más repetido.
2. Nunca inventar datos. Los precios salen de fuentes reales (BCR). Si falta un dato, se deja vacío y se avisa.
3. Diagnosticar la causa real, no poner parches.
4. Validar el JavaScript antes de entregar (sintaxis, variables duplicadas). Un error rompe toda la app sin avisar.
5. No meter grandes volúmenes de datos dentro del HTML: van en archivos aparte o en la base.
6. Antes de cambios importantes, explicar qué se va a hacer y pedir aprobación. Hernán no es programador: explicar en simple.
7. Mantener la estética actual (tema oscuro agrícola, ícono de espiga dorada). Hasta 0 costo fijo mensual.
8. Hay un número de versión visible al lado del logo (`#appVersion` en `index.html`, ej. "v0.1"), para que Hernán sepa si está viendo la versión nueva o una vieja guardada en caché. **Subirlo un paso en cada commit que toque `index.html`** (v0.1 → v0.2 → ...).

## Objetivo
Pasar de "HTML en mi compu" a una app web instalable (PWA) que:
- Se use cómoda en la compu (Hernán: trabajo, análisis, capturas para compartir).
- Se instale en el celular como app, para Hernán y para su mamá.
- Comparta los mismos datos entre ambos, actualizados.

## Usuarios y permisos
- **Hernán**: acceso total (stock, ventas, cotizaciones, gastos, configuración). También carga gastos desde su celu.
- **Mamá**: puede cargar y corregir gastos, y ver todo lo demás. No puede tocar stock, ventas ni cotizaciones.
- Cada registro guarda quién lo cargó y cuándo.

## Módulos

### 1. Cotizaciones automáticas
- Tarea programada semanal (GitHub Actions, gratis) que baja la pizarra BCR de los cuatro cereales, convierte a USD MEP y guarda el resultado (archivo JSON en el repo o en la base).
- La app lee esos datos al abrir. Se mantiene la importación manual de Excel como respaldo.
- Si la fuente falla, la app muestra la fecha del último dato, no inventa nada.

### 2. Stock y movimientos
- Lo actual, migrado a la base compartida. Sumar un campo "campo de origen" a las cosechas.

### 3. Gastos por campo (nuevo)
- Son **dos campos propios**, en ubicaciones distintas. Se analizan por separado. (Nombres a definir por Hernán.)
- Registro: fecha, campo, rubro, monto (ARS y/o USD, con conversión a MEP del día), descripción corta, foto de factura opcional, quién cargó.
- Asignación a una campaña (ej. 2026/27) y, si aplica, a un cultivo.
- Clasificación estándar de margen bruto agrícola:
  - **Costos directos del cultivo**: semillas, fertilizantes, agroquímicos, labores (siembra, pulverización/fumigación, cosecha).
  - **Gastos de comercialización**: flete, secada, acondicionamiento, comisiones y gastos de acopio.
  - **Gastos de estructura del campo**: alambrados, tranqueras, limpieza, mantenimiento, impuestos (inmobiliario, etc.), honorarios, vehículos.
  - **Mejoras / inversiones**: lo que dura varios años; se registra aparte para no distorsionar una sola campaña.
- La lista de rubros debe poder editarse.

### 4. Resultado por campo y costo de oportunidad
- Por campo y por campaña: ingresos (ventas), menos costos directos, menos comercialización = margen bruto; menos estructura = resultado.
- Al lado, comparar contra **lo que habría dado alquilarlo**: quintales de soja por hectárea × precio de soja × hectáreas. Es solo referencia, no un gasto.
- Comparación de gastos por rubro entre años.
- **Datos pendientes que trae Hernán**: hectáreas de cada campo y quintales de soja por hectárea que se pagan en la zona.

### 5. Calendario de plata
- Vista mes a mes: arriba lo que entra (ventas de cosecha), abajo lo que sale (insumos, labores, anticipos de Ganancias, Bienes Personales, inmobiliario y otros vencimientos).
- Objetivo: anticipar necesidades de efectivo y decidir cuándo vender cereal.
- Los vencimientos los carga Hernán (o se confirman con el contador). La app no calcula impuestos ni reemplaza al contador: ordena la información para hacerle mejores preguntas.

### 6. Carga inteligente (IA)
- Desde el celu: foto de la factura y/o dictado por voz (ej. "gasoil para la camioneta, campo de arriba").
- La IA (API de Anthropic, pago por uso con tope de gasto) lee monto, fecha, proveedor y sugiere rubro y campo.
- **La IA no corrige sola: avisa.** Ej.: "la factura dice 150.000 y cargaste 15.000, ¿cuál es?" o "este gasto es el triple de lo habitual, ¿está bien?". El usuario confirma con un toque.
- La clave de API nunca va en el código del navegador: se usa desde una función del servidor (por ejemplo, Edge Function de Supabase).
- Las fotos se comprimen antes de subir (~200 KB).

## Diseño
- **Celular (pensado para la mamá)**: al abrir, un botón grande "Cargar gasto" y abajo 3–4 números: gastado este mes, stock actual, próximo vencimiento. Letra grande, pocos toques. Si le cuesta, lo abandona.
- **Compu**: tablero amplio. Arriba, los dos campos lado a lado con su resultado y la comparación contra alquiler. Debajo, pestañas: Gastos, Stock, Precios, Calendario.
- **Vista resumen** limpia para mostrarle a la mamá cómo vienen las cosas.

## Infraestructura (todo en planes gratuitos)
- Código y publicación: GitHub (repositorio + GitHub Pages) y GitHub Actions para la tarea semanal.
- Base de datos, usuarios y fotos: Supabase (o Firebase), plan gratis. Permisos por usuario con reglas en la base (Row Level Security).
- IA: cuenta en la plataforma de Anthropic (console), saldo prepago con tope.

## Orden de trabajo
1. **Boceto visual** de la app nueva (celu y compu), sin programar la lógica. Hernán lo revisa y se lo muestra a su mamá.
2. **Cotizaciones automáticas** semanales (el mayor ahorro de trabajo manual).
3. **Publicar la app** (GitHub Pages, instalable en celu) y migrar los datos actuales de localStorage a la base compartida, sin perder nada.
4. **Usuarios y permisos** (Hernán total, mamá gastos).
5. **Módulo de gastos** por campo, con rubros y fotos.
6. **Resultado por campo** + comparación contra alquiler + comparación entre años.
7. **Calendario de plata** y vencimientos.
8. **Carga con IA** (foto + voz + avisos de posibles errores).

En cada paso: mostrar el resultado, probarlo, y recién ahí pasar al siguiente. Al cerrar cada sesión, actualizar este archivo con el estado y lo que queda pendiente.

## Pendiente de la mamá de Hernán
Lista viva: cada vez que surge un dato que solo lo tiene ella, se agrega acá. Hernán se la manda cuando junta varias.
- [ ] Actividad real de la campaña desde mayo 2026 hasta hoy: cosechas y ventas que no están cargadas en ningún lado (el último movimiento registrado es del 08/05/2026).
- [ ] A qué campo (Campo chico o Campo grande) pertenece cada uno de los 4 movimientos históricos ya cargados — por ahora quedaron todos puestos en "Campo chico" a modo de relleno, hay que corregirlos desde la app (botón ✎ en Movimientos) con el dato real.
- [x] Hectáreas: Hernán dio un valor aproximado para arrancar — **Campo chico 80 ha, Campo grande 100 ha**. Son estimados, a confirmar con la mamá. Editables desde la pestaña Resultado (card "Datos de referencia").
- [x] Alquiler de la zona: Hernán dio **8 qq de soja/ha** como estimado para arrancar. A confirmar. Editable desde el mismo lugar.
- [ ] Confirmar que "Campo chico" y "Campo grande" son los nombres/la forma de identificarlos que ella también reconoce (ya están así en la app, pero conviene chequear que no haya otra forma más clara de nombrarlos o identificarlos, por ej. por partido/localidad).

## Estado
- [x] Paso 1 — listo. Boceto visual aprobado por Hernán (`boceto_celular.html` y `boceto_compu.html`, publicados también como Artifacts). Mantienen la estética oscura, tipografías y espiga dorada de la app actual.
- [x] Repositorio creado: `github.com/HernanB712/campo-gestion`, público. **Importante**: se excluyó a propósito `PROYECTO_RESUMEN.md` (vía `.gitignore`, queda solo local) y se sacó del HTML un seed hardcodeado con movimientos reales (cosechas/ventas reales de ATS) porque el repo es público — no debe volver a cargarse ahí info real de stock/ventas.
- [x] Paso 2 — listo (a confirmar primera corrida real del cron). Cotizaciones automáticas semanales.
  - `scripts/fetch-precios.mjs` (sin dependencias externas): pide la pizarra de la BCR con `type=any` (trae precio oficial **y** estimativo BCR cuando no hay pizarra fijada — a pedido de Hernán, para no dejar huecos en el gráfico, pero tampoco poner 0 ni inventar). Marca cada dato con `estimado: true/false`. IDs de producto: Soja=13, Trigo=8, Maíz=3, Girasol=9.
  - Dólar MEP: `mercados.ambito.com/dolar/mep/historico-general/<desde>/<hasta>` (mismo que usa hoy el HTML).
  - `.github/workflows/precios-bcr.yml`: corre los lunes 09:00 ARG (12:00 UTC) y con botón manual (workflow_dispatch) en la pestaña Actions del repo. Comitea `data/precios.json` solo si cambió.
  - `data/precios.json`: formato `{ fecha: { cereal: { ars_tn, mep, usd_tn, estimado } } }`. Si un cereal no tiene ni precio oficial ni estimativo ese día, no aparece esa clave (nunca 0).
  - Pendiente: que Hernán dispare manualmente el workflow una vez desde GitHub (pestaña Actions → "Actualizar precios BCR" → "Run workflow") para confirmar que corre bien en CI, no solo local.
  - **Backfill de histórico de 5 años, a pedido de Hernán**: la BCR pagina los resultados (10 filas por página, sin importar el rango de fechas pedido), así que `fetch-precios.mjs` por sí solo (pensado para correr semanal con una ventana chica) solo traía la última página. Se corrió una vez a mano (script aparte, no quedó en el repo) que sí recorre todas las páginas (122 páginas × 4 cereales) para el rango 2021-12-29 a 2026-12-28, usando el mismo parser y el mismo formato de `data/precios.json`. Resultado: **1214 fechas reales de BCR cargadas** para Soja, Maíz, Girasol y Trigo, convertidas a USD MEP con el dólar del día exacto de cada fecha — nada inventado, todo de la fuente real. Verificado localmente: la app carga el archivo sin errores y el gráfico en "5A" tiene datos de punta a punta.
- [x] Paso 3 — listo. App publicada en GitHub Pages: https://hernanb712.github.io/campo-gestion/ (verificado: carga, manifest 200, service worker registrado). `campo_cereales_20_1.html` se renombró a `index.html` (necesario para que Pages lo sirva en la raíz). Ahora al abrir la app pide `data/precios.json` solo y completa el histórico sin pisar datos manuales; si el precio es un estimativo BCR (no pizarra oficial) lo marca "(est.)" en la barra de precios. Se agregó `manifest.webmanifest` + `sw.js` + `icons/espiga.svg` para que sea instalable en el celu.
  - Pendiente dentro de este paso: todavía NO se migraron los datos de localStorage a una base compartida (eso depende de Supabase, que es el paso 4).
  - Bug encontrado y no corregido (no bloqueante): el modal "Cargar precios del día" no tiene campo para Trigo, así que una carga manual nunca guarda ese cereal en el histórico. Corregirlo cuando Hernán lo pida.
- [x] Paso 4 — listo. Usuarios y permisos + Supabase.
  - Proyecto Supabase creado por Hernán (región US East — no se puede cambiar después de creada, no importa para esta app). URL: `https://mgxvnwwcbhyppkgsfnah.supabase.co`. Key pública (`sb_publishable_...`) ya está en `index.html` — es la key pensada para ir en el navegador, no es secreta.
  - Dos usuarios ya creados a mano por Hernán en Authentication → Users: `h.barone@tecnoredenergia.ar` (Hernán, admin) y `seztala@yahoo.com.ar` (mamá, gastos). Las contraseñas las eligió y las tiene cada uno — nunca pasaron por este chat.
  - `supabase/schema.sql` tiene las tablas (`profiles`, `movimientos`) y las reglas de Row Level Security: cualquiera logueado puede leer todo; solo el rol `admin` puede insertar/editar/borrar movimientos.
  - Bug propio encontrado y corregido: el `schema.sql` original no tenía los `GRANT` de Postgres (solo las políticas de RLS), así que daba "permission denied for table profiles/movimientos" (code 42501) aunque las políticas estuvieran bien. Hernán ya corrió el fix a mano en su proyecto (`grant ... to authenticated`) y el archivo `schema.sql` del repo se actualizó para incluirlo desde el principio.
  - Login confirmado funcionando de punta a punta: Hernán entra y la app lo reconoce como admin ("acceso total").
  - `index.html` ya tiene: pantalla de login (obligatoria para entrar), botón "Salir", y oculta para el rol `gastos` las tarjetas de agregar movimiento, importar Excel BCR y precio histórico manual, y el botón "Cargar precios del día" (mamá no toca stock/ventas/cotizaciones, como pide el CLAUDE.md).
  - `agregarMovimiento`/`eliminarMov` ahora escriben directo en la tabla `movimientos` de Supabase en vez de `localStorage`.
  - La app vieja corría como archivo local (`file://`), un origen distinto a `https://hernanb712.github.io/...`, así que no había nada que migrar automáticamente desde ahí — el botón `btnMigrarMovimientos` quedó en el código pero no tuvo uso real. Los 4 movimientos históricos reales (que se habían sacado del HTML al hacer público el repo, ver más arriba) se volvieron a cargar a mano por Hernán desde el formulario, y quedaron bien: Soja 44.84 tn, Girasol 95.72 tn (230 cosecha − 134.28 venta), Trigo 181.39 tn — verificado contra la tabla de Stock.
  - **Probado y confirmado de punta a punta**: Hernán (admin) puede agregar/borrar movimientos; su mamá (`seztala@yahoo.com.ar`, rol `gastos`) ve los mismos datos de Stock/Movimientos/Precios pero sin ningún botón para modificar nada.
  - Pendiente, no bloqueante: pedirle a la mamá de Hernán la actividad real de la campaña desde mayo 2026 (último movimiento cargado) hasta hoy, porque nadie la tenía registrada en ningún lado.
  - Historial de precios migrado a la base en una sesión posterior — ver más abajo.

- [x] Paso 5 — listo. Módulo de gastos.
  - Campos confirmados por Hernán: **"Campo chico"** y **"Campo grande"** (nombres definitivos, no son de ejemplo).
  - `supabase/02_gastos.sql` (correr en el SQL Editor, DESPUÉS de `schema.sql`): tablas `rubros` (editable, seedeada con la lista estándar del CLAUDE.md agrupada en directo/comercializacion/estructura/mejora) y `gastos` (fecha, campo, rubro, campaña, cultivo opcional, monto+moneda con conversión a MEP del día, descripción, foto, quién cargó). Permisos: Hernán y su mamá pueden cargar y corregir gastos; borrar un gasto queda solo para Hernán (los dos pueden ver todo). Crea también el bucket de Storage `facturas` (público de lectura, solo usuarios logueados pueden subir).
  - `index.html`: nueva pestaña "Gastos" con botón grande "+ Cargar gasto" (visible para los dos roles), filtros por categoría, tabla con total del mes. Al cargar un gasto se pide el dólar MEP del día a Ámbito y se guardan el monto en ARS y en USD. Las fotos se comprimen en el navegador (canvas, apuntando a ~200 KB) antes de subirlas.
  - **Probado y confirmado de punta a punta** con la cuenta real de la mamá de Hernán: carga un gasto, lo edita (✎), no tiene botón de borrar, "Cargado por" muestra su email. Total del mes y filtros por categoría funcionando.

- [x] Arreglos entre pasos (no son del "Orden de trabajo", pedidos aparte). Listo y probado.
  - **Bug del Trigo corregido**: el modal "Cargar precios del día", el formulario "Agregar precio histórico manual" y la tabla "Precios registrados" no tenían campo/columna de Trigo — se agregaron los tres (cuidado si se vuelve a tocar esta zona: es el error que más se repite, por regla del CLAUDE.md).
  - **Histórico de precios migrado a la base compartida**: `supabase/03_precios_historico.sql` crea `precios_historico` (una fila por fecha, con los 4 cereales), con el mismo esquema de permisos que las cotizaciones: cualquiera logueado lee, solo Hernán (admin) escribe/borra. El seed mensual hardcodeado y `data/precios.json` (automático semanal) siguen funcionando igual que antes — esto solo suma lo que Hernán carga a mano o por Excel, para que su mamá también lo vea.
  - **Probado y confirmado**: Hernán importó un Excel de Trigo (más de un año de cotizaciones), el gráfico lo muestra bien, y entrando con la cuenta de la mamá se ve el mismo histórico actualizado.

- [x] Paso 6 — listo. Resultado por campo + comparación contra alquiler.
  - `supabase/04_resultado_por_campo.sql`: agrega columna `campana` a `movimientos` (le faltaba); crea `campos_config` (hectáreas por campo) y `config_general` (hoy solo `alquiler_qq_soja_ha`), ambas editables solo por admin, con los valores estimados de Hernán como seed. Los 4 movimientos viejos que no tenían campo/campaña quedaron con `campo='Campo chico'` y `campana='2026/27'` de relleno — **falta corregirlos con el dato real** (ver lista de pendientes de la mamá), pero ya se puede: ver bug corregido abajo.
  - `index.html`: el formulario de movimientos ahora tiene Campo y Campaña, y se puede **editar** un movimiento (antes solo se podía borrar) — botón ✎ junto al de borrar, ambos solo para admin.
  - Nueva pestaña **"Resultado"**: tarjetas de Campo chico y Campo grande lado a lado (ingresos − directos − comercialización = margen bruto; − estructura = resultado; mejoras se muestran aparte, sin restar, como pide el CLAUDE.md), comparación contra alquilar (hectáreas × qq/ha × precio de soja del día ÷ 10), y una tabla de gastos por rubro comparando campañas. La tarjeta de "Datos de referencia" (hectáreas, alquiler) es editable solo para admin.
  - Todos los cálculos de ingresos/gastos para esta pestaña se hacen en USD (igual que el resto de la app: movimientos ya cargan precio en USD/tn, gastos usan el `monto_usd` convertido a MEP del día).
  - **Dos bugs encontrados al probar con la base real, ya corregidos**:
    1. Supabase devuelve los `id` tipo `bigint` como texto (ej. `"7"`), pero el `onclick` generado los interpola sin comillas — `editarMov`/`abrirModalGasto` comparaban con `===` estricto y nunca encontraban la fila. Se cambió a comparar con `String(x.id) === String(id)` en los dos lugares, más un aviso en consola/alert si vuelve a pasar por otra causa.
    2. El botón ✎ de Movimientos llenaba el formulario de "Agregar movimiento rápido", pero ese formulario vive en la pestaña **Stock**, no en Movimientos — si uno clickeaba editar parado en Movimientos, no se veía nada (la pestaña Stock estaba oculta, `scrollIntoView` en un elemento oculto no hace nada). Ahora `editarMov` cambia a la pestaña Stock antes de hacer scroll.
  - **Probado y confirmado**: Hernán editó un movimiento cambiándole el campo, y la pestaña Resultado se actualizó bien.

- [x] Paso 7 — listo (con un agregado en curso, ver abajo). Calendario de plata y vencimientos.
  - `supabase/05_calendario.sql`: tabla `vencimientos` (fecha, concepto, monto, obs, pagado). Permisos: cualquiera logueado lee, solo admin carga/corrige/borra (CLAUDE.md: "los vencimientos los carga Hernán o se confirman con el contador"). **Corrido y probado por Hernán.**
  - `index.html`: nueva pestaña **"Calendario"** con card para agregar vencimientos (solo admin) y una grilla de 6 meses (1 atrás + actual + 4 adelante, el actual resaltado). Cada mes muestra Entradas y Salidas.
  - **Pedido de Hernán después de ver el primer resultado**: quería las ventas también en pesos (no solo USD), para poder comparar de verdad entradas vs. salidas del mes — el gráfico de Precios sigue en USD aparte, para poder comparar entre años.
  - `supabase/06_movimientos_en_pesos.sql`: agrega `mep_dia` y `monto_ars` a `movimientos`. **Pendiente: Hernán todavía no corrió este archivo.**
  - `index.html`: nueva función `obtenerMepParaFecha(fecha)` pide a Ámbito el dólar MEP del día exacto de esa fecha (con fallback al día hábil más cercano) — no el de hoy, para no inventar la conversión de ventas viejas. Al guardar un movimiento con precio, se calcula y guarda `mep_dia`/`monto_ars`. Los movimientos viejos que no lo tenían se completan solos (`backfillMepMovimientos`, corre una vez por sesión para el admin). La tabla de Movimientos ahora tiene columna "Total ARS", y el Calendario ya suma todo en pesos con un "Neto del mes" (verde/rojo).
  - **Ojo**: al probar esto (29/12/2026), la API de Ámbito (`historico-general`) devolvió error 500 para cualquier rango de fechas — parece una caída temporal del servicio, no un bug nuestro (la misma API ya la usa hace semanas la pizarra automática y el import de Excel, y venía andando bien). El código ya está pensado para esto: si no consigue el dólar de un día, muestra "—" y un aviso, y lo reintenta solo en el próximo login. Si en unos días sigue sin andar, revisar si Ámbito cambió algo en esa API.
  - Probado localmente con datos simulados (sin pegarle a la API real, por la caída): se renderizan los 6 meses, columnas de Movimientos alineadas (12 en header y en filas), el aviso de "falta el dólar" aparece cuando corresponde, y el Neto del mes calcula bien.

- [x] Paso 8 — listo. Carga con IA (foto + voz).
  - Cuenta de Anthropic creada por Hernán (console.anthropic.com, individual, tope $5/mes). **Incidente de seguridad durante la creación de la clave**: la primera clave quedó expuesta sin querer en una captura de pantalla pegada en el chat — se revocó y se generó una nueva, que Hernán guardó él mismo sin pasarla por acá. Lección para sesiones futuras: pedir SIEMPRE que las claves se copien con el botón de copiar y se guarden aparte, nunca con captura de pantalla.
  - `supabase/functions/analizar-gasto/index.ts`: función de servidor (Deno/Supabase Edge Function) que recibe una foto en base64 y/o un texto dictado, y le pide a Claude (`claude-opus-4-8`, salida JSON estructurada vía `output_config.format`) que sugiera fecha, monto, moneda, proveedor, descripción, rubro (de la lista real de rubros) y campo. Si algo no está claro, lo deja en `null` y explica por qué en `aviso` — nunca corrige sola, como pide el CLAUDE.md. La clave de Anthropic se lee de `Deno.env.get('ANTHROPIC_API_KEY')`, nunca viaja al navegador. Deployada y probada por Hernán vía Supabase Dashboard (Edge Functions → Via Editor), con secreto `ANTHROPIC_API_KEY` ya configurado.
  - **Bug propio encontrado y corregido**: el primer esquema de salida usaba `"type": ["string", "null"]` para los campos opcionales — Anthropic structured outputs no lo acepta (daba `Enum value 'ARS' does not match declared type`). Se cambió a `anyOf: [{...}, {type:"null"}]`, que sí está soportado. Confirmado end-to-end con un pedido real: "gasoil para la camioneta, salió ciento cincuenta mil pesos, campo chico" → extrajo monto $150.000 ARS, descripción "Gasoil camioneta", rubro "Vehículos" (de la lista real) y campo "Campo chico" correctamente, avisando que faltaban fecha y proveedor.
  - `index.html`: modal de Cargar/Editar gasto ahora tiene botón **"🎤 Dictar"** (Web Speech API del navegador, `es-AR`, dispara el análisis solo al terminar de hablar) y **"✨ Analizar con IA"** (por si solo se sacó una foto, sin dictar). Los campos vacíos se completan solos con lo que sugiere la IA; si un campo ya tenía un valor cargado y la IA sugiere otro distinto, **no lo pisa** — lo muestra en un aviso rojo con un botón "usar X" para aplicarlo con un toque (el ejemplo exacto del CLAUDE.md: "la factura dice 150.000 y cargaste 15.000, ¿cuál es?"). El `aviso` de la IA se muestra siempre que vino.
  - **Segundo bug propio encontrado y corregido**: el botón "usar X" no hacía nada — el `onclick` generado mezclaba comillas dobles del atributo HTML con las que agrega `JSON.stringify()`, cortando el atributo a la mitad. Se cambió el `onclick` a comillas simples para que no choquen.
  - Probado localmente (foto simulada + dictado simulado, contra la función real ya desplegada): los campos se completan solos, el aviso de discrepancia aparece cuando corresponde y el botón "usar X" ahora sí actualiza el campo. Falta probar con una foto de factura real y con el micrófono real del celu (el dictado se probó solo seteando la variable a mano, no hablándole de verdad al navegador).
  - **Nota de seguridad, no urgente**: la función hoy acepta llamados sin sesión iniciada (no exige verificación de JWT) — cualquiera que tenga la URL podría llamarla y consumir crédito de la cuenta de Anthropic. El tope de $5/mes limita el daño posible. Si en algún momento se quiere cerrar esto del todo, hay que activar "Verify JWT" en la configuración de la función en Supabase y confirmar que la app (que sí manda la sesión del usuario) la sigue llamando bien.
  - **Hernán probó en el celu real y encontró 3 cosas para ajustar — las tres ya corregidas**:
    1. El dictado no entiende bien "precio por hectárea" sin la cantidad de hectáreas, y no calculaba el total — era correcto no inventarlo, pero el prompt ahora explica que SI te dan precio/unidad Y la cantidad de unidades juntos, puede multiplicar y mostrar la cuenta en el aviso (eso no es inventar, es la cuenta que los datos permiten hacer).
    2. El modal de Cargar gasto se desbordaba en el celular y había que desplazarse de costado. La causa real no era el modal (ya estaba bien con `max-width:95vw`) sino el **menú de arriba**: con las pestañas nuevas (Resultado, Calendario) ya no entraban ni siquiera acortadas en una pantalla de ~375px, y eso empujaba toda la página de costado. Se arregló haciendo que el menú se deslice horizontalmente él solo (`overflow-x:auto` contenido dentro del `header`), sin mover el resto de la página — probado en un iframe de 375px, ya no se desborda.
    3. Pregunta válida de Hernán: un gasto como el combustible de la camioneta no es de un campo puntual, es de la empresa en general (y no cambia si cambia de vehículo). Se agregó una tercera opción de campo, **"General"**, para estos casos — no se suman al resultado de ningún campo (ni "Campo chico" ni "Campo grande"), pero sí se listan y suman en Gastos, y aparecen con su propio total en la pestaña Resultado para que no se pierdan de vista. `supabase/07_gasto_campo_general.sql` actualiza la restricción de la base. **Pendiente: Hernán todavía no corrió ese archivo ni redeployó la función con el prompt mejorado.**
  - Se agregó un número de versión visible junto al logo (`#appVersion`) para esta etapa de pruebas — regla 8 del CLAUDE.md.
  - **Después del arreglo del menú (punto 2 de arriba), Hernán seguía viendo el modal de "Cargar gasto" corrido/cortado en el celu real** (confirmado que no era caché: veía la versión nueva y pasaba igual en Chrome normal). El modal hermano "Cargar precios del día" (no tocado) se veía bien centrado — eso aisló el problema a algo específico de la pestaña Gastos, no al modal en sí.
    - **Causa real encontrada**: la tabla de Gastos (y las de Movimientos y Precios registrados) no tenían el contenedor `overflow-x:auto` que sí usan otras tablas de la app (`.table-wrap`). Con datos reales (descripciones largas, "Cargado por" con nombre y apellido), la tabla es más ancha que la pantalla y estira toda la página de costado — y un modal `position:fixed` centrado "en la pantalla" se descentra cuando la página entera quedó más ancha que el celular (el navegador lo centra contra esa página ancha, no contra lo que se ve). Es la misma familia de bug que el del menú (punto 2), pero en un lugar distinto.
    - **Arreglo**: se envolvieron las tablas de Gastos, Movimientos y Precios registrados en `<div class="table-wrap">` (ya existía esa clase, se usaba en otras dos tablas) para que cada tabla se desplace sola de costado si no entra, sin estirar la página. Además se agregó `overflow-x:hidden` al `body` como red de seguridad general, para que ningún elemento futuro vuelva a empujar la página de costado.
    - Reproducido y verificado localmente: con una tabla de Gastos simulada con datos largos, antes del arreglo la página medía 652px de ancho contra 387px de pantalla (se descentraba el modal); después del arreglo, 382px, sin desborde, y el modal de Cargar gasto quedó centrado con margen parejo a los dos lados.
  - Versión subida a **v0.2**.
  - **Probando ya con facturas reales, Hernán subió una foto, la IA la analizó bien, pero "Guardar" no hacía nada** (ni guardaba ni mostraba error). Causa real: `guardarGasto()` no tenía `catch` — si algo fallaba de forma inesperada en el medio (lo más probable, al subir la foto a Supabase Storage, un camino nunca antes probado de punta a punta con una foto real), el botón se reactivaba en silencio, sin avisar nada. Se agregó un `catch` que muestra cualquier error inesperado en rojo debajo del formulario. Versión subida a **v0.3**. **Probado y confirmado por Hernán: ahora guarda bien un gasto con foto real analizada por IA.**
  - **Probando con otra factura, el mensaje de error de "Analizar IA" decía literalmente "No se pudo analizar: undefined"** — el error que tira `sb.functions.invoke` ante una respuesta no-2xx no siempre trae `.message`. Se cambió el catch para leer el cuerpo real de la respuesta de la función (el motivo que arma nuestro propio catch del lado del servidor) y usar un texto genérico como último recurso, nunca "undefined". Versión subida a **v0.4**.
  - **Probando con dictado por voz** ("gasoil a la camioneta, 15/11, 80 mil pesos, que no se asigne a ningún campo porque es un gasto general"): la fecha se entendió bien, pero no detectó la moneda (pesos) ni el campo "General" — tuvo que ponerlo a mano. Hernán aclaró que el micrófono no corta antes de tiempo (espera unos segundos sin voz antes de terminar, como corresponde), así que el transcript ya le llegaba completo a la IA — el problema no era el dictado en sí. Causa real encontrada: `analizarGastoConIA()` mandaba a la función `campos: ['Campo chico', 'Campo grande']`, **sin "General"** — como la salida de la IA está forzada a elegir de esa lista (structured outputs), era físicamente imposible que sugiriera "General" aunque el audio lo pidiera explícitamente. Se agregó a la lista. De paso, se mejoró el prompt de la función para explicar cuándo corresponde "General" (gasto de la empresa, no de un campo puntual, ej. combustible de un vehículo compartido) y cómo detectar pesos/dólares por el texto, para no depender solo de la lista de opciones.
    - Versión subida a **v0.5**. Redeployada por Hernán.
  - **Pedido de Hernán**: que combustible/vehículos se asigne solo a "General" sin tener que aclararlo cada vez, y que "pesos"/"dólares" se detecten siempre. En vez de confiar solo en el prompt (probabilístico), se agregaron dos reglas fijas en el código de la función: si `rubro_sugerido` es "Vehículos" y no se detectó un campo puntual explícito, se asigna "General"; si el dictado dice literalmente "pesos" o "dólares"/"usd", se asigna esa moneda directo. Redeployada por Hernán.
  - Se agregó un cartel "Escuché: ..." arriba del modal al dictar, para poder ver el texto exacto que entendió el micrófono (útil para diagnosticar si falla el reconocimiento de voz y no la IA). Versión subida a **v0.6**.
  - **Mejora pedida por Hernán**: poder tocar la miniatura de la foto de factura para verla grande y comparar los datos mientras se revisa lo que sugirió la IA. Se agregó un lightbox (`#lightboxFoto`) con zoom por pellizco (pointer events, soporta 2 dedos), arrastre para paneo cuando está con zoom, doble toque para resetear, y botón ✕ o tocar el fondo para cerrar. Probado localmente simulando el gesto de pinch (sin poder pellizcar de verdad en este entorno): abre, escala y cierra bien. Versión subida a **v0.7**.

- [x] **Backfill de histórico BCR (5 años) + bug de huecos en el gráfico de precios encontrado y corregido.**
  - A pedido de Hernán, se cargó el histórico real de los 4 cereales de los últimos 5 años en `data/precios.json` (1214 fechas, 2021-12-29 a 2026-12-28). La BCR pagina de a 10 filas sin importar el rango pedido, así que hizo falta recorrer ~122 páginas por cereal con un script aparte (no quedó en el repo). Nada inventado, todo de la pizarra real, convertido a USD MEP con el dólar del día exacto de cada fecha.
  - **Hernán reportó huecos en el gráfico después de esto.** Causa real (no era del backfill en sí): había **cuatro lugares** del código donde guardar el precio de un solo cereal para una fecha podía pisar con `null` los otros tres cereales de esa misma fecha si no se completaban en ese momento:
    1. `sincronizarHistoricoDesdeDB()` reemplazaba el registro local entero con lo que viniera de la fila de la base (ej. una fila vieja de un import de Excel de un solo cereal, con los otros 3 en `null`), en cada login.
    2. `cargarPreciosAutomaticos()` (carga automática de `data/precios.json`) saltaba la fecha entera si ya existía localmente aunque fuera parcial, así que nunca llegaba a completar los cereales faltantes.
    3. `guardarPreciosModal()` ("Cargar precios del día") y 4. `agregarPrecioHistorico()` ("precio histórico manual") armaban un registro nuevo de cero con los campos no tipeados en `null`, pisando lo que ya hubiera para esa fecha si no se completaban los 4 campos.
    5. `importarExcel()` hacía lo mismo al crear una fecha nueva en el mapa local (y esos `null` después se guardaban en la base, alimentando el problema #1 para la próxima sincronización).
  - **Arreglo**: los cinco lugares ahora fusionan en vez de reemplazar — un cereal sin dato nuevo conserva el valor real que ya tuviera (local o de la base), nunca se pisa con `null`. Probado localmente simulando el caso real (fecha con solo Trigo cargado + `data/precios.json` con los 4 cereales reales): después del arreglo, los 4 cereales quedan completos y nada se pierde. Versión subida a **v0.8**.
  - Las filas viejas de `precios_historico` que ya tenían algún cereal en `null` (por el bug anterior) **no hace falta corregirlas a mano**: como ahora la fusión siempre completa con el valor local (que a su vez se completa solo desde `data/precios.json`, que ya tiene los 4 cereales reales), el hueco se cierra solo en cuanto la app carga una vez — no queda un `null` permanente en pantalla, aunque la fila de la base en sí siga incompleta puertas adentro.

- [x] **Dos cosas más que encontró Hernán mirando el gráfico de 5 años, las dos revisadas y la primera corregida:**
  1. **Bug confirmado — precios en 0 por un código de "sin cotización" no reconocido**: la BCR marca los días sin pizarra con "S/C" **o también "S/E"** (verificado contra el HTML real de la BCR del 11 y 12/12/2023); el parser (`scripts/fetch-precios.mjs`) solo reconocía "S/C", así que un "S/E" se colaba, quedaba sin ningún dígito después de limpiar el texto, y `Number("")` da `0` en JavaScript — terminaba guardándose un precio de **0** en vez de dejarlo vacío (justo lo que la regla 2 del CLAUDE.md prohíbe). Encontrados y borrados **10 valores en 0** en `data/precios.json` (Soja/Maíz 11/12/2023, los 4 cereales 12/12/2023 y 24/01/2025). Parser corregido con dos capas: reconoce cualquier código "S/algo", y además nunca deja pasar un resultado en 0 aunque aparezca un código nuevo que no conozcamos todavía. Versión subida a **v0.9**.
  2. **Los saltos bruscos de precio en 2022-2023 (subidas/bajadas fuertes en Soja, Maíz y Girasol los mismos días) parecen reales, no un error**: coinciden en fecha con los programas "dólar soja"/"dólar agro" del gobierno de esa época (ventanas de tipo de cambio especial para exportar granos, ej. 05/09/2022, fines de abril y julio de 2023, octubre 2023) — un evento económico real que mueve el precio en pesos de golpe, no un glitch de datos. Revisé los valores de ARS y de dólar MEP de esos días contra los vecinos y son consistentes entre sí (no hay un MEP raro ni un salto que se revierta al día siguiente), así que no toqué nada ahí. Si Hernán quiere, se puede confirmar cruzando con alguna fuente de esos programas, pero no hay indicio de bug.
  - **Bug de UI encontrado y corregido de paso**: los botones de período (3M/6M/1A/2A) venían marcados como "activos" los cuatro juntos desde que carga la página (el HTML los tenía así de arranque, y nada los corregía hasta que el usuario tocaba alguno). Se corrigió el HTML inicial y, más importante, se hizo que `renderPrecios()` llame a `setPeriodo(periodoActual)` en vez de armar el gráfico directo, para que los botones siempre quden sincronizados con el período que se está mostrando.