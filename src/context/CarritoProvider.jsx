import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  actualizarCantidad as apiActualizarCantidad,
  agregarAlCarrito as apiAgregar,
  confirmarPedido as apiConfirmar,
  eliminarDelCarrito as apiEliminar,
  obtenerCarrito,
  vaciarCarrito as apiVaciar,
} from "../api/carrito";
import {
  crearItemInvitado,
  guardarCarritoInvitado,
  leerCarritoInvitado,
  limpiarCarritoInvitado,
} from "../api/carritoInvitado";
import { cerrarSesion } from "../api/sesion";
import { useSesion } from "../hooks/useSesion";
import { CarritoContext } from "./CarritoContext";

// ============================================================
// ESTADO GLOBAL DEL CARRITO
// - Con sesión: vive en el backend (tabla Carrito) y cada acción
//   devuelve el carrito actualizado por el servidor.
// - Sin sesión: vive en localStorage con la misma forma, así los
//   componentes no distinguen entre ambos modos.
// Al iniciar sesión, lo que había como invitado se pasa al carrito
// de la cuenta (si todavía hay stock).
// ============================================================

const CARRITO_VACIO = { items: [], total: 0, cantidad: 0 };

// La clienta puede agregar varias prendas seguidas. En lugar de enviar una
// petición por cada clic, se espera un momento y se manda todo junto. El
// carrito se muestra al instante con una línea temporal (`tmp-<variante>`)
// que luego reemplaza el servidor con el id real.
const ESPERA_AGREGAR_MS = 2500;
const MAX_CANTIDAD = 99;
const PREFIJO_TEMPORAL = "tmp-";

const idTemporal = (varianteId) => `${PREFIJO_TEMPORAL}${varianteId}`;
const esIdTemporal = (id) => String(id ?? "").startsWith(PREFIJO_TEMPORAL);
const varianteDeIdTemporal = (id) =>
  Number(String(id).slice(PREFIJO_TEMPORAL.length));

const normalizar = (datos) => ({
  items: Array.isArray(datos?.items) ? datos.items : [],
  total: Number(datos?.total) || 0,
  cantidad: Number(datos?.cantidad) || 0,
});

const resumirItems = (items) => ({
  items,
  total: items.reduce((suma, item) => suma + (Number(item.subtotal) || 0), 0),
  cantidad: items.reduce(
    (suma, item) => suma + (Number(item.cantidad) || 0),
    0,
  ),
});

// Pinta las adiciones que todavía no viajan al backend sobre el último
// carrito confirmado por el servidor. Así la bolsa se actualiza al instante.
const fusionarPendientes = (base, pendientes) => {
  const normal = normalizar(base);

  if (!pendientes || pendientes.size === 0) return normal;

  const items = normal.items.map((item) => ({ ...item }));

  for (const [varianteId, entrada] of pendientes) {
    const cantidad = Math.max(
      1,
      Math.round(Number(entrada.cantidad) || 1),
    );
    const existente = items.find(
      (item) => Number(item.variante_id) === Number(varianteId),
    );

    if (existente) {
      existente.cantidad += cantidad;
      existente.subtotal = (Number(existente.precio) || 0) * existente.cantidad;
      continue;
    }

    const datos = entrada.datos ?? {};
    const precio = Number(datos.precio) || 0;

    items.push({
      id_carrito: idTemporal(varianteId),
      variante_id: Number(varianteId),
      cantidad,
      talla: datos.talla ?? null,
      color: datos.color ?? null,
      stock: Math.max(0, Number(datos.stock) || 0),
      producto_id: datos.producto_id ?? null,
      nombre: datos.nombre ?? "Producto",
      precio,
      precio_anterior: datos.precio_anterior ?? null,
      imagen: datos.imagen ?? null,
      subtotal: precio * cantidad,
    });
  }

  return resumirItems(items);
};

// Pasa las líneas del carrito invitado al carrito del servidor.
// Si una prenda ya no tiene stock se omite en lugar de romper el login.
const fusionarCarrito = async (invitado) => {
  let ultimo = null;

  for (const item of invitado.items) {
    try {
      ultimo = await apiAgregar({
        variante_id: item.variante_id,
        cantidad: item.cantidad,
      });
    } catch {
      // Producto agotado o eliminado: se descarta solo esa línea.
    }
  }

  return ultimo || obtenerCarrito();
};

// Una sola carga a la vez por usuario. React en modo estricto ejecuta
// los efectos dos veces: compartir la promesa evita fusionar el
// carrito invitado dos veces (y duplicar cantidades).
let cargaActual = null;

const cargarCarrito = (usuarioId) => {
  if (cargaActual?.usuarioId === usuarioId) return cargaActual.promesa;

  const promesa = (async () => {
    const invitado = leerCarritoInvitado();
    let datos = await obtenerCarrito();

    if (invitado.items.length > 0) {
      datos = await fusionarCarrito(invitado);
      limpiarCarritoInvitado();
    }

    return datos;
  })();

  cargaActual = { usuarioId, promesa };

  promesa
    .finally(() => {
      if (cargaActual?.promesa === promesa) cargaActual = null;
    })
    .catch(() => {
      // El error real lo recibe quien espera la promesa.
    });

  return promesa;
};

export function CarritoProvider({ children }) {
  const usuario = useSesion();
  const usuarioId = usuario?.id_usuario ?? null;

  const [carrito, setCarrito] = useState(() =>
    usuarioId ? CARRITO_VACIO : leerCarritoInvitado(),
  );
  const [cargando, setCargando] = useState(Boolean(usuarioId));
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState(null);
  const [sesionActual, setSesionActual] = useState(usuarioId);
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const peticionRef = useRef(0);

  // Cola de adiciones pendientes de enviar al backend y último carrito
  // confirmado por el servidor (base para pintar las pendientes).
  const pendientesRef = useRef(new Map());
  const temporizadorRef = useRef(null);
  const loteEnCursoRef = useRef(null);
  const servidorRef = useRef(CARRITO_VACIO);
  const usuarioIdRef = useRef(usuarioId);

  // Al iniciar o cerrar sesión se cambia de fuente de datos antes de
  // consultar. Ajustar el estado en el render evita un efecto extra.
  if (sesionActual !== usuarioId) {
    setSesionActual(usuarioId);
    setCarrito(usuarioId ? CARRITO_VACIO : leerCarritoInvitado());
    setError(null);
    setCargando(Boolean(usuarioId));
  }

  const aplicar = useCallback((datos) => {
    servidorRef.current = normalizar(datos);
    setCarrito(fusionarPendientes(servidorRef.current, pendientesRef.current));
  }, []);

  // Al cambiar de sesión, lo pendiente pertenece a la anterior: no debe
  // viajar a la cuenta nueva (ni a la invitada). También se reinicia la
  // base del servidor usada para pintar las adiciones en espera.
  useEffect(() => {
    usuarioIdRef.current = usuarioId;
    pendientesRef.current.clear();

    if (temporizadorRef.current) {
      clearTimeout(temporizadorRef.current);
      temporizadorRef.current = null;
    }

    servidorRef.current = usuarioId ? CARRITO_VACIO : leerCarritoInvitado();
  }, [usuarioId]);

  // Al desmontar no queda ningún temporizador vivo.
  useEffect(
    () => () => {
      if (temporizadorRef.current) clearTimeout(temporizadorRef.current);
      pendientesRef.current.clear();
    },
    [],
  );

  // Carga inicial, cambio de usuario y fusión del carrito invitado.
  useEffect(() => {
    if (!usuarioId) {
      // El carrito invitado ya se cargó al ajustar la sesión en el
      // render (y al cerrar sesión). Solo se invalida la petición
      // anterior para que no pise el estado.
      peticionRef.current += 1;
      return undefined;
    }

    let vigente = true;
    const peticion = ++peticionRef.current;

    cargarCarrito(usuarioId)
      .then((datos) => {
        if (!vigente || peticion !== peticionRef.current) return;

        aplicar(datos);
        setCargando(false);
      })
      .catch((fallo) => {
        if (!vigente || peticion !== peticionRef.current) return;

        setError(fallo);
        setCargando(false);
        if (fallo.estado === 401) cerrarSesion();
      });

    return () => {
      vigente = false;
    };
  }, [usuarioId, aplicar]);

  // ----------------------------------------------------------
  // ADICIONES AGRUPADAS
  // ----------------------------------------------------------
  // Envía lo acumulado y reconcilia con el servidor. Nunca lanza: deja
  // el error en el estado para que la interfaz lo muestre y devuelve
  // `{ ok, error }` a quien necesite decidir (por ejemplo, el checkout).
  const enviarPendientes = useCallback(async () => {
    if (pendientesRef.current.size === 0) {
      return { ok: true, error: null };
    }

    const sesion = usuarioId;
    let ultimoError = null;
    setProcesando(true);

    try {
      while (pendientesRef.current.size > 0) {
        const lote = [...pendientesRef.current.entries()];
        pendientesRef.current.clear();

        const resultados = await Promise.allSettled(
          lote.map(([varianteId, entrada]) =>
            apiAgregar({
              variante_id: Number(varianteId),
              cantidad: entrada.cantidad,
            }),
          ),
        );

        // Si la sesión cambió mientras viajaba el lote (por ejemplo, al
        // cerrar sesión), no se pinta el carrito de la cuenta anterior.
        if (usuarioIdRef.current !== sesion) {
          return { ok: true, error: null };
        }

        const rechazado = resultados.find(
          (resultado) => resultado.status === "rejected",
        );
        const cumplidos = resultados
          .filter((resultado) => resultado.status === "fulfilled")
          .map((resultado) => resultado.value);

        if (rechazado) ultimoError = rechazado.reason;

        // Una sola consulta final deja el carrito igual que el servidor,
        // incluso si alguna variante no tenía stock suficiente.
        let datos;
        try {
          datos = await obtenerCarrito();
        } catch (fallo) {
          datos = cumplidos[cumplidos.length - 1];
          if (!datos) throw fallo;
        }

        aplicar(datos);

        if (rechazado) {
          setError(rechazado.reason);
          if (rechazado.reason?.estado === 401) {
            cerrarSesion();
            break;
          }
        }
      }
    } catch (fallo) {
      ultimoError = fallo;
      setError(fallo);
      if (fallo.estado === 401) cerrarSesion();
    } finally {
      setProcesando(false);
    }

    return { ok: !ultimoError, error: ultimoError };
  }, [aplicar, usuarioId]);

  // Serializa los envíos: si ya hay un lote en curso, el siguiente espera
  // su turno para no competir por el mismo carrito.
  const flushPendientes = useCallback(() => {
    if (temporizadorRef.current) {
      clearTimeout(temporizadorRef.current);
      temporizadorRef.current = null;
    }

    if (!usuarioId) return Promise.resolve({ ok: true, error: null });

    const anterior = loteEnCursoRef.current ?? Promise.resolve();
    const tarea = anterior.then(() => enviarPendientes());

    loteEnCursoRef.current = tarea;

    const liberar = () => {
      if (loteEnCursoRef.current === tarea) loteEnCursoRef.current = null;
    };

    tarea.then(liberar, liberar);

    return tarea;
  }, [usuarioId, enviarPendientes]);

  // Reinicia la espera en cada clic: el lote sale cuando la clienta deja
  // de agregar prendas por unos segundos.
  const programarFlush = useCallback(() => {
    if (temporizadorRef.current) clearTimeout(temporizadorRef.current);

    temporizadorRef.current = setTimeout(() => {
      temporizadorRef.current = null;
      flushPendientes();
    }, ESPERA_AGREGAR_MS);
  }, [flushPendientes]);

  // Traduce el id temporal de una línea pendiente al id real que asignó
  // el servidor después del envío.
  const resolverId = useCallback((id) => {
    if (!esIdTemporal(id)) return id;

    const varianteId = varianteDeIdTemporal(id);
    const item = servidorRef.current.items.find(
      (linea) => Number(linea.variante_id) === varianteId,
    );

    return item?.id_carrito ?? null;
  }, []);

  const recargar = useCallback(async () => {
    if (!usuarioId) {
      peticionRef.current += 1;
      setCarrito(leerCarritoInvitado());
      setError(null);
      setCargando(false);
      return;
    }

    // Antes de volver a leer, asegura que lo pendiente ya esté guardado.
    await flushPendientes();

    const peticion = ++peticionRef.current;
    setCargando(true);
    setError(null);

    try {
      const datos = await cargarCarrito(usuarioId);
      if (peticion === peticionRef.current) aplicar(datos);
    } catch (fallo) {
      if (peticion !== peticionRef.current) return;

      setError(fallo);
      if (fallo.estado === 401) cerrarSesion();
    } finally {
      if (peticion === peticionRef.current) setCargando(false);
    }
  }, [usuarioId, aplicar, flushPendientes]);

  const ejecutar = useCallback(
    async (accion) => {
      setProcesando(true);
      setError(null);

      try {
        const datos = await accion();
        aplicar(datos);
        return datos;
      } catch (fallo) {
        setError(fallo);
        if (fallo.estado === 401) cerrarSesion();
        throw fallo;
      } finally {
        setProcesando(false);
      }
    },
    [aplicar],
  );

  // ----------------------------------------------------------
  // ACCIONES
  // ----------------------------------------------------------
  const actualizarInvitado = useCallback((items) => {
    const datos = guardarCarritoInvitado(items);
    setCarrito(datos);
    return datos;
  }, []);

  const agregar = useCallback(
    async (datos) => {
      if (usuarioId) {
        const varianteId = Number(datos.variante_id);

        if (!Number.isInteger(varianteId) || varianteId <= 0) {
          const fallo = new Error("No se pudo identificar el producto.");
          setError(fallo);
          throw fallo;
        }

        const cantidad = Math.max(1, Math.round(Number(datos.cantidad) || 1));
        const actual = fusionarPendientes(
          servidorRef.current,
          pendientesRef.current,
        );
        const existente = actual.items.find(
          (item) => Number(item.variante_id) === varianteId,
        );
        const nueva = (existente?.cantidad || 0) + cantidad;
        const stock = Math.max(0, Number(datos.stock) || 0);

        if (nueva > MAX_CANTIDAD) {
          const fallo = new Error("Máximo 99 unidades por producto");
          setError(fallo);
          throw fallo;
        }

        if (stock > 0 && nueva > stock) {
          const fallo = new Error(
            `Solo hay ${stock} unidad(es) disponibles de esta talla`,
          );
          setError(fallo);
          throw fallo;
        }

        // Se acumula por variante: varios clics seguidos en la misma
        // talla/color viajan como una sola cantidad.
        const previa = pendientesRef.current.get(varianteId);
        const meta = { ...datos };
        delete meta.cantidad;

        pendientesRef.current.set(varianteId, {
          datos: { ...meta, variante_id: varianteId },
          cantidad: (previa?.cantidad || 0) + cantidad,
        });

        setError(null);

        const optimista = fusionarPendientes(
          servidorRef.current,
          pendientesRef.current,
        );
        setCarrito(optimista);
        programarFlush();

        return optimista;
      }

      setProcesando(true);
      setError(null);

      try {
        const actual = leerCarritoInvitado();
        const varianteId = Number(datos.variante_id);
        const cantidad = Math.max(1, Math.round(Number(datos.cantidad) || 1));
        const existente = actual.items.find(
          (item) => item.variante_id === varianteId,
        );
        const nueva = (existente?.cantidad || 0) + cantidad;
        const stock = Math.max(0, Number(datos.stock) || 0);

        if (nueva > MAX_CANTIDAD) {
          throw new Error("Máximo 99 unidades por producto");
        }

        if (stock > 0 && nueva > stock) {
          throw new Error(
            `Solo hay ${stock} unidad(es) disponibles de esta talla`,
          );
        }

        const items = existente
          ? actual.items.map((item) =>
              item.variante_id === varianteId
                ? { ...item, cantidad: nueva, subtotal: item.precio * nueva }
                : item,
            )
          : [...actual.items, crearItemInvitado({ ...datos, cantidad })];

        return actualizarInvitado(items);
      } catch (fallo) {
        setError(fallo);
        throw fallo;
      } finally {
        setProcesando(false);
      }
    },
    [usuarioId, actualizarInvitado, programarFlush],
  );

  const actualizar = useCallback(
    async (id, cantidad) => {
      if (usuarioId) {
        const deseada = Math.min(
          MAX_CANTIDAD,
          Math.max(0, Math.round(Number(cantidad) || 0)),
        );

        // Si la línea todavía no ha viajado al backend, basta con ajustar
        // lo pendiente. El envío agrupado llevará la cantidad final.
        if (esIdTemporal(id)) {
          const varianteId = varianteDeIdTemporal(id);
          const entrada = pendientesRef.current.get(varianteId);

          if (entrada) {
            const enServidor = servidorRef.current.items.find(
              (item) => Number(item.variante_id) === varianteId,
            );
            const base = enServidor?.cantidad || 0;
            const porAgregar = deseada - base;

            if (porAgregar > 0) {
              pendientesRef.current.set(varianteId, {
                ...entrada,
                cantidad: porAgregar,
              });
            } else {
              pendientesRef.current.delete(varianteId);
            }

            const datos = fusionarPendientes(
              servidorRef.current,
              pendientesRef.current,
            );
            setCarrito(datos);
            programarFlush();
            return datos;
          }
        }

        // Línea ya enviada (o en vuelo): se espera el lote y se usa el id real.
        await flushPendientes();
        const realId = resolverId(id);
        if (realId == null) return servidorRef.current;

        return ejecutar(() => apiActualizarCantidad(realId, deseada));
      }

      const nueva = Math.min(
        MAX_CANTIDAD,
        Math.max(0, Math.round(Number(cantidad) || 0)),
      );
      const items = leerCarritoInvitado()
        .items.map((item) =>
          item.id_carrito === String(id)
            ? { ...item, cantidad: nueva, subtotal: item.precio * nueva }
            : item,
        )
        .filter((item) => item.cantidad > 0);

      return actualizarInvitado(items);
    },
    [usuarioId, ejecutar, actualizarInvitado, flushPendientes, resolverId, programarFlush],
  );

  const eliminar = useCallback(
    async (id) => {
      if (usuarioId) {
        // Si la línea aún no se envió, se descarta sin tocar la red.
        if (esIdTemporal(id)) {
          const varianteId = varianteDeIdTemporal(id);

          if (pendientesRef.current.has(varianteId)) {
            pendientesRef.current.delete(varianteId);
            const datos = fusionarPendientes(
              servidorRef.current,
              pendientesRef.current,
            );
            setCarrito(datos);
            return datos;
          }
        }

        await flushPendientes();
        const realId = resolverId(id);
        if (realId == null) return servidorRef.current;

        return ejecutar(() => apiEliminar(realId));
      }

      const items = leerCarritoInvitado().items.filter(
        (item) => item.id_carrito !== String(id),
      );

      return actualizarInvitado(items);
    },
    [usuarioId, ejecutar, actualizarInvitado, flushPendientes, resolverId],
  );

  const vaciar = useCallback(async () => {
    if (usuarioId) {
      // Se va a vaciar todo: lo que aún no viajó ya no hace falta.
      pendientesRef.current.clear();
      if (temporizadorRef.current) {
        clearTimeout(temporizadorRef.current);
        temporizadorRef.current = null;
      }
      setCarrito(servidorRef.current);

      // Si hay un lote en vuelo, se espera para que el vaciado quede al final.
      if (loteEnCursoRef.current) {
        try {
          await loteEnCursoRef.current;
        } catch {
          // El error ya quedó en el estado.
        }
      }

      // Nada de lo que llegue después del vaciado debe quedar en espera.
      pendientesRef.current.clear();
      if (temporizadorRef.current) {
        clearTimeout(temporizadorRef.current);
        temporizadorRef.current = null;
      }

      return ejecutar(() => apiVaciar());
    }

    limpiarCarritoInvitado();
    setCarrito(CARRITO_VACIO);
    return CARRITO_VACIO;
  }, [usuarioId, ejecutar]);

  // Solo para usuarios con sesión: convierte el carrito del servidor.
  const confirmar = useCallback(
    async (codigo) => {
      setError(null);

      try {
        // El pedido debe incluir también lo que está en espera de envío.
        if (usuarioId) {
          const resultado = await flushPendientes();
          if (!resultado.ok) throw resultado.error;
        }

        setProcesando(true);
        const datos = await apiConfirmar(codigo);
        servidorRef.current = CARRITO_VACIO;
        setCarrito(CARRITO_VACIO);
        return datos;
      } catch (fallo) {
        setError(fallo);
        if (fallo.estado === 401) cerrarSesion();
        throw fallo;
      } finally {
        setProcesando(false);
      }
    },
    [usuarioId, flushPendientes],
  );

  // Compra sin cuenta: ya no se permite. El checkout exige sesión y el
  // backend solo crea pedidos con `POST /carrito/confirmar`.

  const limpiarError = useCallback(() => setError(null), []);

  const abrirCarrito = useCallback(() => setCarritoAbierto(true), []);
  const cerrarCarrito = useCallback(() => setCarritoAbierto(false), []);

  const valor = useMemo(
    () => ({
      ...carrito,
      esInvitado: !usuarioId,
      cargando,
      procesando,
      error,
      carritoAbierto,
      recargar,
      agregar,
      actualizar,
      eliminar,
      vaciar,
      confirmar,
      abrirCarrito,
      cerrarCarrito,
      limpiarError,
    }),
    [
      carrito,
      usuarioId,
      cargando,
      procesando,
      error,
      carritoAbierto,
      recargar,
      agregar,
      actualizar,
      eliminar,
      vaciar,
      confirmar,
      abrirCarrito,
      cerrarCarrito,
      limpiarError,
    ],
  );

  return (
    <CarritoContext.Provider value={valor}>{children}</CarritoContext.Provider>
  );
}
