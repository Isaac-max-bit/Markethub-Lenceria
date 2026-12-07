// Guarda solo el código aplicado, no el monto: así se vuelve a
// validar contra el subtotal actual cuando el carrito cambia.
const CLAVE = "markethub.descuento.codigo";

export const leerCodigoDescuento = () => {
  try {
    return window.localStorage.getItem(CLAVE) || "";
  } catch {
    return "";
  }
};

export const guardarCodigoDescuento = (codigo) => {
  try {
    window.localStorage.setItem(CLAVE, codigo);
  } catch {
    // Sin localStorage el cupón sigue funcionando en esta página.
  }
};

export const limpiarCodigoDescuento = () => {
  try {
    window.localStorage.removeItem(CLAVE);
  } catch {
    // Nada que limpiar.
  }
};
