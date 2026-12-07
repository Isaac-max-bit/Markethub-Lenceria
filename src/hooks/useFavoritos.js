import { useCallback, useSyncExternalStore } from "react";

// Favoritos guardados en este navegador (localStorage). Todas las tarjetas
// comparten el mismo estado, así que marcar una actualiza las demás vistas.
const CLAVE = "favoritos";
const oyentes = new Set();
let ids = null;

const leer = () => {
  if (ids) return ids;
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE) ?? "[]");
    ids = new Set(Array.isArray(guardado) ? guardado.map(String) : []);
  } catch {
    ids = new Set();
  }
  return ids;
};

const guardar = (siguiente) => {
  ids = siguiente;
  try {
    localStorage.setItem(CLAVE, JSON.stringify([...siguiente]));
  } catch {
    // Sin almacenamiento disponible: el favorito dura solo la sesión.
  }
  oyentes.forEach((oyente) => oyente());
};

const suscribir = (oyente) => {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
};

export function useFavorito(id) {
  const clave = String(id);
  const activo = useSyncExternalStore(suscribir, () => leer().has(clave));

  const alternar = useCallback(() => {
    const siguiente = new Set(leer());
    if (siguiente.has(clave)) siguiente.delete(clave);
    else siguiente.add(clave);
    guardar(siguiente);
  }, [clave]);

  return [activo, alternar];
}
