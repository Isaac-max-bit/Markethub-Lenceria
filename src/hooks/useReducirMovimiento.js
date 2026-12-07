import { useSyncExternalStore } from "react";

// true cuando la persona pidió "reducir movimiento" en su sistema.
const CONSULTA = "(prefers-reduced-motion: reduce)";

const suscribir = (aviso) => {
  const media = window.matchMedia(CONSULTA);
  media.addEventListener("change", aviso);
  return () => media.removeEventListener("change", aviso);
};

export const useReducirMovimiento = () =>
  useSyncExternalStore(
    suscribir,
    () => window.matchMedia(CONSULTA).matches,
    () => false,
  );
