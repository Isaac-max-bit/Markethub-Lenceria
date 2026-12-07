import { useCallback, useEffect, useState } from "react";
import {
  obtenerDescuentosPublicos,
  validarDescuento,
} from "../api/descuentos";
import {
  guardarCodigoDescuento,
  leerCodigoDescuento,
  limpiarCodigoDescuento,
} from "../api/descuentoAplicado";

// ============================================================
// DESCUENTO DEL PEDIDO
// Mantiene el código escrito, los códigos disponibles y el
// descuento validado contra el subtotal actual. El monto final
// siempre lo recalcula el backend al confirmar el pedido.
// ============================================================
export function useDescuento(total) {
  const [disponibles, setDisponibles] = useState([]);
  const [codigo, setCodigo] = useState(() => leerCodigoDescuento());
  const [descuento, setDescuento] = useState(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    let vigente = true;

    obtenerDescuentosPublicos()
      .then((lista) => {
        if (vigente) setDisponibles(Array.isArray(lista) ? lista : []);
      })
      .catch(() => {
        // Si falla, la tienda sigue funcionando sin la vitrina de códigos.
      });

    return () => {
      vigente = false;
    };
  }, []);

  // Si había un código guardado (por ejemplo, se aplicó en el carrito y
  // se pasó a pagar), se revalida con el subtotal actual.
  useEffect(() => {
    const guardado = leerCodigoDescuento();
    if (!guardado || total <= 0) return undefined;

    let vigente = true;

    validarDescuento(guardado, total)
      .then((resultado) => {
        if (!vigente) return;

        if (resultado?.valido) {
          setDescuento(resultado);
          setCodigo(resultado.codigo);
          setError("");
        } else {
          setDescuento(null);
          setCodigo("");
          limpiarCodigoDescuento();
          setError(resultado?.error || "El código ya no es válido.");
        }
      })
      .catch((fallo) => {
        if (!vigente) return;
        setDescuento(null);
        setError(fallo?.message || "No se pudo validar el código.");
      });

    return () => {
      vigente = false;
    };
  }, [total]);

  const aplicar = useCallback(
    async (valor) => {
      const limpio = String(valor || "")
        .trim()
        .toUpperCase();

      if (!limpio) {
        setError("Escribe un código de descuento.");
        return false;
      }

      setCargando(true);
      setError("");

      try {
        const resultado = await validarDescuento(limpio, total);

        if (!resultado?.valido) {
          setDescuento(null);
          setError(resultado?.error || "El código no es válido.");
          return false;
        }

        setDescuento(resultado);
        setCodigo(resultado.codigo);
        guardarCodigoDescuento(resultado.codigo);
        return true;
      } catch (fallo) {
        setDescuento(null);
        setError(fallo?.message || "No se pudo validar el código.");
        return false;
      } finally {
        setCargando(false);
      }
    },
    [total],
  );

  const quitar = useCallback(() => {
    setDescuento(null);
    setCodigo("");
    setError("");
    limpiarCodigoDescuento();
  }, []);

  return {
    disponibles,
    codigo,
    setCodigo,
    descuento,
    error,
    cargando,
    aplicar,
    quitar,
  };
}
