import { useEffect } from "react";

const FOCALIZABLES =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Para paneles modales (carrito, menú móvil): al abrirse mueve el foco
// adentro, mantiene Tab dentro del panel y, al cerrarse, devuelve el foco
// al elemento que lo abrió. `inicial` es un ref opcional del primer foco.
export function useAtrapaFoco(activo, contenedorRef, inicial) {
  useEffect(() => {
    const contenedor = contenedorRef.current;
    if (!activo || !contenedor) return undefined;

    const previo = document.activeElement;

    const visibles = () =>
      [...contenedor.querySelectorAll(FOCALIZABLES)].filter(
        (elemento) => elemento.getClientRects().length > 0,
      );

    const temporizador = setTimeout(() => {
      (inicial?.current ?? visibles()[0])?.focus();
    }, 60);

    const alPulsar = (evento) => {
      if (evento.key !== "Tab") return;

      const lista = visibles();
      if (lista.length === 0) return;

      const primero = lista[0];
      const ultimo = lista[lista.length - 1];

      if (!contenedor.contains(document.activeElement)) {
        evento.preventDefault();
        (evento.shiftKey ? ultimo : primero).focus();
        return;
      }

      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    };

    document.addEventListener("keydown", alPulsar);

    return () => {
      clearTimeout(temporizador);
      document.removeEventListener("keydown", alPulsar);
      if (previo instanceof HTMLElement) previo.focus();
    };
  }, [activo, contenedorRef, inicial]);
}
