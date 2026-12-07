import { useEffect, useMemo, useState } from "react";
import { Check, Clock, XCircle } from "lucide-react";

const ICON_STROKE = 1.6;

// El backend avanza solo los pedidos nuevos: PENDIENTE -> EN CAMINO
// -> ENTREGADO a los 10 segundos (ver pedidoDemo.servicio.js).
const SEGUNDOS_DEMO = 10;

const PASOS = [
  {
    estado: "PENDIENTE",
    titulo: "Pedido realizado",
    texto: "Recibimos tu pedido.",
  },
  {
    estado: "EN CAMINO",
    titulo: "En camino",
    texto: "Tu pedido salió de nuestra bodega.",
  },
  {
    estado: "ENTREGADO",
    titulo: "Entregado",
    texto: "Tu pedido llegó a su destino.",
  },
];

const ORDEN = PASOS.map((paso) => paso.estado);

const fechaHora = new Intl.DateTimeFormat("es-CO", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

const formatear = (valor) => {
  if (!valor) return null;
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fechaHora.format(fecha);
};

const sumarSegundos = (valor, segundos) => {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return null;
  return new Date(fecha.getTime() + segundos * 1000).toISOString();
};

/**
 * Línea de tiempo del pedido. Recibe un pedido con `fecha`, `estado` y,
 * opcionalmente, `seguimiento` (lista de `{ estado, fecha }` que envía
 * el backend). Muestra la hora de cada paso y una cuenta regresiva
 * mientras el pedido está pendiente o en camino.
 */
export default function OrderTracking({ pedido, compacto = false }) {
  const estado = String(pedido?.estado || "PENDIENTE").toUpperCase();
  const cancelado = estado === "CANCELADO";
  const indiceActual = cancelado ? 0 : Math.max(0, ORDEN.indexOf(estado));
  const fechaPedido = pedido?.fecha ?? null;

  const tiempos = useMemo(() => {
    const mapa = {};

    for (const evento of pedido?.seguimiento ?? []) {
      if (evento?.estado) {
        mapa[String(evento.estado).toUpperCase()] = evento.fecha;
      }
    }

    // Respaldo si la respuesta no trae la línea de tiempo.
    if (!mapa.PENDIENTE && fechaPedido) mapa.PENDIENTE = fechaPedido;
    if (!mapa["EN CAMINO"] && indiceActual >= 1 && fechaPedido) {
      mapa["EN CAMINO"] = sumarSegundos(
        fechaPedido,
        Math.round(SEGUNDOS_DEMO / 2),
      );
    }
    if (!mapa.ENTREGADO && indiceActual >= 2 && fechaPedido) {
      mapa.ENTREGADO = sumarSegundos(fechaPedido, SEGUNDOS_DEMO);
    }

    return mapa;
  }, [pedido?.seguimiento, fechaPedido, indiceActual]);

  const [ahora, setAhora] = useState(() => Date.now());
  const activo =
    !cancelado && (estado === "PENDIENTE" || estado === "EN CAMINO");
  const inicio = fechaPedido ? new Date(fechaPedido).getTime() : 0;
  const reciente = inicio > 0 && ahora - inicio < 120000;

  useEffect(() => {
    if (!activo || !reciente) return undefined;
    const intervalo = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(intervalo);
  }, [activo, reciente]);

  const restante =
    inicio > 0
      ? Math.max(0, Math.ceil((inicio + SEGUNDOS_DEMO * 1000 - ahora) / 1000))
      : 0;

  if (!pedido) return null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs uppercase tracking-[0.18em] text-mauve">
          Seguimiento
        </p>
        {reciente && activo && restante > 0 && (
          <span className="inline-flex items-center gap-1.5 text-xs text-dusty-rose">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-dusty-rose opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-dusty-rose" />
            </span>
            Llega en ~{restante} s
          </span>
        )}
      </div>

      <ol
        className={`relative mt-4 space-y-4 border-l border-border ${
          compacto ? "pl-5" : "pl-6"
        }`}
      >
        {PASOS.map((paso, indice) => {
          const alcanzado = indiceActual >= indice;
          const fecha = alcanzado ? tiempos[paso.estado] : null;

          return (
            <li key={paso.estado} className="relative">
              <span
                className={`absolute top-0 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full border ${
                  alcanzado
                    ? "border-wine bg-wine text-white"
                    : "border-border bg-white text-mauve"
                } ${compacto ? "-left-5" : "-left-6"}`}
                aria-hidden="true"
              >
                {alcanzado ? (
                  <Check size={12} strokeWidth={2.4} />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                )}
              </span>

              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p
                  className={`text-sm ${
                    alcanzado ? "font-medium text-wine" : "text-mauve"
                  }`}
                >
                  {paso.titulo}
                </p>
                {fecha && (
                  <time className="text-xs text-mauve" dateTime={fecha}>
                    {formatear(fecha)}
                  </time>
                )}
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-mauve">
                {paso.texto}
              </p>
            </li>
          );
        })}

        {cancelado && (
          <li className="relative">
            <span
              className={`absolute top-0 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full border border-red-200 bg-red-50 text-red-700 ${
                compacto ? "-left-5" : "-left-6"
              }`}
              aria-hidden="true"
            >
              <XCircle size={12} strokeWidth={2.2} />
            </span>
            <p className="text-sm font-medium text-red-800">
              Pedido cancelado
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-mauve">
              Si tienes dudas, contáctanos.
            </p>
          </li>
        )}
      </ol>

      {activo && (!reciente || restante <= 0) && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-mauve">
          <Clock size={13} strokeWidth={ICON_STROKE} aria-hidden="true" />
          Estamos preparando tu pedido.
        </p>
      )}
    </div>
  );
}
