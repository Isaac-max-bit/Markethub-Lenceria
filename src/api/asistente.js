import { api } from './client';

// ============================================================
// ASISTENTE DE NEGOCIO (solo admin)
// Todas las llamadas pasan por el backend: la llave de OpenRouter
// nunca llega al frontend.
//
// Contrato esperado (ver Día 2 del plan):
//   POST /api/asistente/chat      -> { success, data: { respuesta, fuentes, consultadoEn, modelo, competidores?, cuota? } }
//   GET  /api/asistente/cuota     -> { success, data: { restantes, limite } }
//   POST /api/asistente/competidores -> { success, data }
// ============================================================

// Las rutas del asistente responden { success, mensaje, data }, igual que el dashboard.
const datosDe = (respuesta) => respuesta?.data ?? respuesta;

/** Envía un mensaje al asistente en un modo: mercado | competencia | estrategia | inventario | contenido. */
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

/** Aprueba o descarta un competidor propuesto. accion: "aprobar" | "descartar". */
export const responderCompetidor = async (competidor, accion, { signal } = {}) =>
  datosDe(
    await api("/api/asistente/competidores", {
      method: "POST",
      body: { accion, competidor },
      signal,
    }),
  );