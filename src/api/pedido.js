import { api } from "./client";

// ============================================================
// SEGUIMIENTO DE PEDIDOS
// El estado y los tiempos son públicos; no exponen datos del cliente.
// La creación de pedidos solo existe con sesión (POST /carrito/confirmar).
// ============================================================

/** GET /pedidos/:id/seguimiento — estado y tiempos del pedido. */
export const obtenerSeguimiento = (id, { signal } = {}) =>
  api(`/pedidos/${encodeURIComponent(id)}/seguimiento`, {
    signal,
    auth: false,
  });
