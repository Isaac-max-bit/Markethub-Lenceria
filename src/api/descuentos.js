import { api } from "./client";

// ============================================================
// DESCUENTOS PÚBLICOS
// El backend solo expone los códigos activos y vigentes. El
// monto final siempre lo calcula el servidor.
// ============================================================

/** GET /descuentos/publicos — códigos que la tienda puede mostrar. */
export const obtenerDescuentosPublicos = ({ signal } = {}) =>
  api("/descuentos/publicos", { signal });

/** POST /descuentos/validar — valida un código contra el subtotal. */
export const validarDescuento = (codigo, subtotal) =>
  api("/descuentos/validar", {
    method: "POST",
    body: { codigo, subtotal },
  });
