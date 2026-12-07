import { useEffect, useState } from "react";
import { obtenerSeguimiento } from "../api/pedido";

const TERMINALES = new Set(["ENTREGADO", "CANCELADO"]);

/**
 * Consulta el seguimiento de un pedido y lo refresca cada 2 segundos
 * hasta que llega a un estado final. Así la confirmación de compra
 * muestra el avance de PENDIENTE a ENTREGADO sin recargar la página.
 */
export function useSeguimiento(idPedido) {
  const [datos, setDatos] = useState(null);

  useEffect(() => {
    if (!idPedido) return undefined;

    let vigente = true;
    let temporizador = null;
    const control = new AbortController();

    const cargar = async () => {
      try {
        const resultado = await obtenerSeguimiento(idPedido, {
          signal: control.signal,
        });

        if (!vigente) return;
        setDatos(resultado);

        const estado = String(resultado?.estado || "").toUpperCase();
        if (TERMINALES.has(estado)) return;
      } catch {
        // Si falla una consulta, se reintenta en el siguiente ciclo.
      }

      if (vigente) temporizador = setTimeout(cargar, 2000);
    };

    cargar();

    return () => {
      vigente = false;
      if (temporizador) clearTimeout(temporizador);
      control.abort();
    };
  }, [idPedido]);

  return datos;
}
