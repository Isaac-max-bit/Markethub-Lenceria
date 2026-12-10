import { api, apiStream, APIError } from './client';

// ============================================================
// ASISTENTE DE NEGOCIO (solo admin)
// Todas las llamadas pasan por el backend: la llave de OpenRouter
// nunca llega al frontend.
//
// Contrato esperado (ver Día 2 del plan):
//   POST /api/asistente/chat      -> { success, data: { respuesta, fuentes, consultadoEn, modelo, competidores?, cuota? } }
//   POST /api/asistente/chat/stream -> SSE: delta | estado | reiniciar | fin | error
//   GET  /api/asistente/cuota     -> { success, data: { restantes, limite } }
//   POST /api/asistente/competidores -> { success, data }
// ============================================================

// Las rutas del asistente responden { success, mensaje, data }, igual que el dashboard.
const datosDe = (respuesta) => respuesta?.data ?? respuesta;

/** Envía un mensaje al asistente en un modo: general | mercado | competencia | estrategia | inventario | contenido. */
export const consultarAsistente = async (
  { modo, mensaje, historial = [] },
  { signal } = {},
) =>
  datosDe(
    await api("/api/asistente/chat", {
      method: "POST",
      body: { modo, mensaje, historial },
      signal,
    }),
  );

/** Cuota diaria restante, consultada por el backend con GET /api/v1/key de OpenRouter. */
export const obtenerCuotaAsistente = async ({ signal } = {}) =>
  datosDe(await api("/api/asistente/cuota", { signal }));

/**
 * Igual que consultarAsistente, pero recibe el texto por partes mientras el
 * modelo lo escribe. onDelta recibe cada fragmento; al final devuelve los
 * mismos datos que la respuesta normal.
 */
export const consultarAsistenteStream = async (
  { modo, mensaje, historial = [], onDelta, onEstado, onReset },
  { signal } = {},
) => {
  let fin = null;
  let fallo = null;

  await apiStream("/api/asistente/chat/stream", {
    body: { modo, mensaje, historial },
    signal,
    onEvento: (evento, datos) => {
      if (evento === "delta") onDelta?.(datos?.texto ?? "");
      else if (evento === "estado") onEstado?.(datos ?? {});
      else if (evento === "reiniciar") onReset?.();
      else if (evento === "fin") fin = datos;
      else if (evento === "error") fallo = datos;
    },
  });

  if (fallo) {
    const estado =
      fallo.tipo === "limite" ? 429 : fallo.tipo === "solicitud" ? 400 : 503;
    throw new APIError(
      fallo.mensaje || "El asistente no está disponible en este momento.",
      estado,
      fallo,
    );
  }

  if (!fin) {
    throw new APIError(
      "La respuesta del asistente quedó incompleta. Intenta de nuevo.",
      0,
      null,
    );
  }

  return fin;
};

/** Aprueba o descarta un competidor propuesto. accion: "aprobar" | "descartar". */
export const responderCompetidor = async (competidor, accion, { signal } = {}) =>
  datosDe(
    await api("/api/asistente/competidores", {
      method: "POST",
      body: { accion, competidor },
      signal,
    }),
  );