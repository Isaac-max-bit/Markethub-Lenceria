// Servidor de PRUEBA para la interfaz del asistente. No usa OpenRouter ni Supabase.
// Uso: node tools/mock-asistente.mjs   (escucha en http://localhost:3000)
//
// Disparadores para probar estados de error desde el chat:
//   - mensaje que contenga "limite"    -> 429 (límite alcanzado)
//   - mensaje que contenga "fallo"     -> 503 (modelo no disponible)
//   - mensaje que contenga "sin datos" -> respuesta sin fuentes ni competidores

import { createServer } from "node:http";

const PUERTO = Number(process.env.PORT) || 3000;
const LIMITE = 20;
let consultasUsadas = 0;

const cabeceras = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

const responder = (res, estado, cuerpo) => {
  res.writeHead(estado, cabeceras);
  res.end(JSON.stringify(cuerpo));
};

const RESPUESTAS = {
  mercado: {
    respuesta: [
      "**[MOCK] Tendencias del mercado**",
      "- Crece la demanda de pijamas y conjuntos cómodos.",
      "- Las compras por WhatsApp pesan más en ciudades intermedias.",
      "",
      "| Categoría | Tendencia | Nota |",
      "|---|---|---|",
      "| Pijamas | Al alza | Temporada de diciembre |",
      "| Brasieres | Estable | Tallas amplias muy buscadas |",
    ].join("\n"),
    fuentes: [
      { titulo: "[MOCK] Informe de moda íntima", url: "https://example.com/informe" },
    ],
    competidores: [],
  },
  competencia: {
    respuesta:
      "**[MOCK] Competidores identificados**\n1. Tienda de ejemplo A: precios medios.\n2. Tienda de ejemplo B: enfoque en tallas grandes.",
    fuentes: [{ titulo: "[MOCK] Directorio", url: "https://example.com/directorio" }],
    competidores: [
      { nombre: "[MOCK] Tienda A", url: "https://example.com/a" },
      { nombre: "[MOCK] Tienda B", url: "https://example.com/b" },
      { nombre: "[MOCK] Sin enlace seguro", url: "javascript:alert(1)" },
    ],
  },
  estrategia: {
    respuesta:
      "**[MOCK] Estrategias**\n- Campaña de San Valentín con conjuntos.\n- Paquete de tres pantys con descuento.",
    fuentes: [],
    competidores: [],
  },
  inventario: {
    respuesta:
      "**[MOCK] Inventario**\n- Hay 3 variantes con menos de 5 unidades.\n- No hay costo cargado para 2 productos: su margen es estimado.",
    fuentes: [],
    competidores: [],
  },
  contenido: {
    respuesta:
      "**[MOCK] Descripción**\nBody de encaje con tiro medio, ideal para uso diario.",
    fuentes: [],
    competidores: [],
  },
};

const servidor = createServer((req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, cabeceras);
    return res.end();
  }

  let cuerpo = "";
  req.on("data", (trozo) => (cuerpo += trozo));
  req.on("end", () => {
    const url = req.url.split("?")[0];

    if (req.method === "GET" && url === "/api/asistente/cuota") {
      return responder(res, 200, {
        success: true,
        data: { restantes: LIMITE - consultasUsadas, limite: LIMITE },
      });
    }

    if (req.method === "POST" && url === "/api/asistente/chat") {
      const { modo, mensaje = "" } = JSON.parse(cuerpo || "{}");

      if (mensaje.includes("limite")) {
        return responder(res, 429, { success: false, error: "Límite alcanzado" });
      }
      if (mensaje.includes("fallo")) {
        return responder(res, 503, { success: false, error: "Modelo no disponible" });
      }

      consultasUsadas += 1;
      const base = RESPUESTAS[modo] ?? RESPUESTAS.estrategia;
      const esSinDatos = mensaje.includes("sin datos");

      return responder(res, 200, {
        success: true,
        data: {
          respuesta: esSinDatos ? "No tengo ese dato." : base.respuesta,
          fuentes: esSinDatos ? [] : base.fuentes,
          competidores: esSinDatos ? [] : base.competidores,
          consultadoEn: new Date().toISOString(),
          modelo: "mock",
          cuota: { restantes: LIMITE - consultasUsadas, limite: LIMITE },
        },
      });
    }

    if (req.method === "POST" && url === "/api/asistente/competidores") {
      return responder(res, 200, { success: true, data: { ok: true } });
    }

    responder(res, 404, { success: false, error: "Ruta no encontrada en el mock" });
  });
});

servidor.listen(PUERTO, () => {
  console.log(`Mock del asistente en http://localhost:${PUERTO}`);
});