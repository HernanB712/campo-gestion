// Baja la pizarra de precios de la BCR (Soja, Maíz, Girasol, Trigo) y el dólar MEP
// de Ámbito, y actualiza data/precios.json. Pensado para correr semanalmente
// desde GitHub Actions, pero también funciona corriéndolo a mano con `npm run precios`.
// Sin dependencias externas: la tabla de la BCR es simple y estable, así que se
// parsea con un regex chico en vez de sumar una librería de HTML completa.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.join(__dirname, "..", "data", "precios.json");
const DIAS_VENTANA = 14; // cuántos días hacia atrás se vuelven a chequear en cada corrida

const PRODUCTOS = { soja: 13, trigo: 8, maiz: 3, girasol: 9 };
const UA = "campo-gestion-bot/1.0 (+https://github.com/HernanB712/campo-gestion)";

function fmt(d) {
  return d.toISOString().slice(0, 10);
}

function ddmmyyyyToIso(s) {
  const m = s.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const [, dd, mm, yyyy] = m;
  return `${yyyy}-${mm}-${dd}`;
}

function textoCelda(td) {
  return td.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function parsePrecioArs(txt) {
  const t = txt.trim();
  // "S/C" (sin cotización) y "S/E" son los códigos que usa la BCR para "sin
  // dato" ese día -- hay que tratarlos como null, nunca como precio.
  if (!t || /^S\/[A-ZÁÉÍÓÚ]+$/i.test(t)) return null;
  const limpio = t.replace(/[^0-9,.-]/g, "").replace(/\./g, "").replace(",", ".");
  // Red de seguridad: si no quedó ningún dígito después de limpiar (un
  // código de "sin dato" que no reconocíamos), Number("") da 0 -- nunca
  // hay que guardar un precio en 0, mejor dejarlo vacío.
  if (!limpio) return null;
  const n = Number(limpio);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function filasDeTabla(html) {
  const tbody = html.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
  if (!tbody) return [];
  const filas = [];
  for (const trMatch of tbody[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const tds = [...trMatch[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => textoCelda(m[1]));
    if (tds.length) filas.push(tds);
  }
  return filas;
}

async function fetchBcr(productId, dateStart, dateEnd) {
  const url = `https://www.cac.bcr.com.ar/es/precios-de-pizarra/consultas?product=${productId}&type=any&date_start=${dateStart}&date_end=${dateEnd}&period=day&op=Filtrar`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`BCR respondió ${res.status} para product=${productId}`);
  const html = await res.text();
  const resultado = [];
  for (const tds of filasDeTabla(html)) {
    if (tds.length < 2) continue;
    const fecha = ddmmyyyyToIso(tds[0]);
    if (!fecha) continue;
    // Con type=any la tabla tiene 3 columnas (fecha / marca estimado / precio);
    // si la BCR cambia el formato y hay solo 2, el precio es la última celda.
    const marcaEstimado = tds.length >= 3 ? tds[1] : "";
    const precioTxt = tds.length >= 3 ? tds[2] : tds[1];
    resultado.push({
      fecha,
      precio: parsePrecioArs(precioTxt),
      estimado: /\(E\)/.test(marcaEstimado),
    });
  }
  return resultado;
}

async function fetchMep(dateStart, dateEnd) {
  const url = `https://mercados.ambito.com/dolar/mep/historico-general/${dateStart}/${dateEnd}`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`Ambito respondió ${res.status}`);
  const data = await res.json();
  const mapa = {};
  for (const fila of data) {
    if (!Array.isArray(fila) || fila.length < 3) continue;
    const fecha = ddmmyyyyToIso(String(fila[0]));
    const venta = Number(String(fila[2]).replace(",", "."));
    if (fecha && Number.isFinite(venta) && venta > 0) mapa[fecha] = venta;
  }
  return mapa;
}

function mepParaFecha(mapa, fecha) {
  if (mapa[fecha]) return mapa[fecha];
  const anteriores = Object.keys(mapa).filter((f) => f <= fecha).sort();
  if (anteriores.length) return mapa[anteriores[anteriores.length - 1]];
  const siguientes = Object.keys(mapa).filter((f) => f >= fecha).sort();
  if (siguientes.length) return mapa[siguientes[0]];
  return null;
}

async function main() {
  const hoy = new Date();
  const desde = new Date(hoy);
  desde.setDate(desde.getDate() - DIAS_VENTANA);
  const dateStart = fmt(desde);
  const dateEnd = fmt(hoy);

  let db = { actualizado: null, precios: {} };
  if (existsSync(DATA_PATH)) {
    db = JSON.parse(readFileSync(DATA_PATH, "utf8"));
  }

  const mepMapa = await fetchMep(dateStart, dateEnd);

  for (const [cereal, productId] of Object.entries(PRODUCTOS)) {
    const filas = await fetchBcr(productId, dateStart, dateEnd);
    for (const { fecha, precio, estimado } of filas) {
      // Si la BCR no fijó precio ni estimativo ("S/C"), no se escribe nada para
      // ese cereal/fecha — nunca se inventa ni se pone en cero.
      if (precio == null) continue;
      const mep = mepParaFecha(mepMapa, fecha);
      if (!db.precios[fecha]) db.precios[fecha] = {};
      db.precios[fecha][cereal] = {
        ars_tn: precio,
        mep: mep,
        usd_tn: mep ? Number((precio / mep).toFixed(2)) : null,
        estimado,
      };
    }
  }

  db.actualizado = hoy.toISOString();
  mkdirSync(path.dirname(DATA_PATH), { recursive: true });
  writeFileSync(DATA_PATH, JSON.stringify(db, null, 2) + "\n");
  console.log(`OK — ${Object.keys(db.precios).length} fechas guardadas en data/precios.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
