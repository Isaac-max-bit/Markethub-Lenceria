import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Ban,
  Check,
  ChevronDown,
  Clock,
  PackageCheck,
  Search,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { cambiarEstadoPedido, obtenerPedidos } from "../../api/admin";
import { formatoPrecio, normalizarTexto } from "../../api/catalogo";
import { cerrarSesion } from "../../api/sesion";
import Aviso from "../components/Aviso";
import { Kpi } from "../components/Tarjetas";
import Ventana from "../components/Ventana";

const fechaCorta = new Intl.DateTimeFormat("es-CO", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

const formatearFecha = (valor) => {
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? "—" : fechaCorta.format(fecha);
};

const ESTADOS = ["PENDIENTE", "EN CAMINO", "ENTREGADO", "CANCELADO"];

const ESTILO_ESTADO = {
  PENDIENTE: "bg-champagne/35 text-ink",
  "EN CAMINO": "bg-act text-ink",
  ENTREGADO: "bg-dusty-rose text-white",
  CANCELADO: "bg-border text-muted",
};

// El backend no permite mover un pedido ENTREGADO o CANCELADO.
const esFinal = (estado) => estado === "ENTREGADO" || estado === "CANCELADO";

const campoBase =
  "h-10 w-full border border-border bg-page px-3 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-accent";

function ConfirmarEstado({ pedido, estado, onCerrar, onCambiado }) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const cancelando = estado === "CANCELADO";

  const confirmar = async () => {
    setGuardando(true);
    setError("");

    try {
      await cambiarEstadoPedido(pedido.id_pedido, estado);
      await onCambiado(`Pedido #${pedido.id_pedido} marcado como ${estado}.`);
    } catch (errorCambio) {
      if (errorCambio?.estado === 401) {
        cerrarSesion();
        return;
      }
      setError(errorCambio?.message || "No se pudo cambiar el estado.");
      setGuardando(false);
    }
  };

  return (
    <Ventana
      titulo="Cambiar estado del pedido"
      descripcion={`Pedido #${pedido.id_pedido}`}
      onCerrar={guardando ? () => {} : onCerrar}
      ancho="max-w-md"
    >
      <div className="px-6 py-5">
        <p className="text-sm text-ink">
          El pedido pasará de{" "}
          <strong className="font-semibold">{pedido.estado ?? "—"}</strong> a{" "}
          <strong className="font-semibold">{estado}</strong>.
        </p>

        {cancelando && (
          <p className="mt-3 text-sm text-muted">
            Al cancelarlo, las unidades vuelven al inventario. Un pedido
            cancelado ya no se puede modificar.
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mt-4 flex items-start gap-2 border border-error-borde bg-error-bg px-3 py-2 text-sm font-medium text-error"
          >
            <AlertCircle size={16} strokeWidth={1.8} className="mt-0.5" />
            {error}
          </p>
        )}
      </div>

      <footer className="flex justify-end gap-3 border-t border-border px-6 py-4">
        <button
          type="button"
          onClick={onCerrar}
          disabled={guardando}
          className="h-11 border border-border px-5 text-sm text-ink transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
        >
          Volver
        </button>
        <button
          type="button"
          onClick={confirmar}
          disabled={guardando}
          className="h-11 bg-dusty-rose px-6 text-sm font-medium text-white transition-colors hover:bg-wine disabled:opacity-60"
        >
          {guardando ? "Guardando..." : "Confirmar"}
        </button>
      </footer>
    </Ventana>
  );
}

function FilaPedido({ pedido, abierto, onAlternar, onCambiar }) {
  const bloqueado = esFinal(pedido.estado);
  const opciones = ESTADOS.filter((estado) => estado !== pedido.estado);

  return (
    <li>
      <button
        type="button"
        onClick={onAlternar}
        aria-expanded={abierto}
        className="flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-page/50 sm:gap-4"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-act text-dusty-rose">
          <ShoppingBag size={19} strokeWidth={1.7} aria-hidden="true" />
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-[16px] font-semibold text-ink">
            Pedido #{pedido.id_pedido}
            <span className="ml-2 font-normal text-muted">
              · {pedido.cliente?.nombre || "Cliente sin nombre"}
            </span>
          </span>
          <span className="mt-0.5 block truncate text-xs text-muted">
            {formatearFecha(pedido.fecha)} · {pedido.cantidad} unidad
            {pedido.cantidad === 1 ? "" : "es"}
          </span>
        </span>

        <span
          className={`hidden shrink-0 px-[9px] py-1 text-[13px] uppercase tracking-[0.12em] sm:inline-flex ${
            ESTILO_ESTADO[pedido.estado] ?? "bg-border text-muted"
          }`}
        >
          {pedido.estado ?? "Sin estado"}
        </span>

        <span className="w-28 shrink-0 text-right font-display text-[15px] font-semibold text-ink">
          {formatoPrecio.format(pedido.total)}
        </span>

        <ChevronDown
          size={18}
          strokeWidth={1.7}
          aria-hidden="true"
          className={`shrink-0 text-muted transition-transform ${
            abierto ? "rotate-180" : ""
          }`}
        />
      </button>

      {abierto && (
        <div className="grid gap-5 border-t border-border bg-page/40 px-5 py-5 md:grid-cols-2">
          <div>
            <h4 className="text-[13px] font-medium uppercase tracking-[0.14em] text-muted">
              Cliente
            </h4>
            <dl className="mt-2 space-y-1 text-sm text-ink">
              <div>{pedido.cliente?.nombre || "—"}</div>
              <div className="text-muted">{pedido.cliente?.email || "—"}</div>
              <div className="text-muted">
                {pedido.cliente?.telefono || "Sin teléfono"}
              </div>
              <div className="text-muted">
                {pedido.cliente?.direccion || "Sin dirección"}
              </div>
            </dl>

            <h4 className="mt-5 text-[13px] font-medium uppercase tracking-[0.14em] text-muted">
              Cambiar estado
            </h4>
            {bloqueado ? (
              <p className="mt-2 text-sm text-muted">
                Este pedido ya está {pedido.estado?.toLowerCase()} y no admite
                más cambios.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {opciones.map((estado) => (
                  <button
                    key={estado}
                    type="button"
                    onClick={() => onCambiar(pedido, estado)}
                    className="h-9 border border-border bg-card px-3 text-xs text-ink transition-colors hover:border-accent hover:text-accent"
                  >
                    {estado}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <h4 className="text-[13px] font-medium uppercase tracking-[0.14em] text-muted">
              Productos
            </h4>
            <ul className="mt-2 divide-y divide-border border border-border bg-card">
              {pedido.items.map((item) => (
                <li
                  key={item.id_detalle}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-ink">
                      {item.cantidad} × {item.nombre}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {[item.talla, item.color].filter(Boolean).join(" · ") ||
                        "Sin variante"}
                    </span>
                  </span>
                  <span className="shrink-0 text-ink">
                    {formatoPrecio.format(item.subtotal)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </li>
  );
}

export default function Pedidos() {
  const navigate = useNavigate();
  const [pedidos, setPedidos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState("TODOS");
  const [abierto, setAbierto] = useState(null);
  const [cambio, setCambio] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [ahora, setAhora] = useState(() => Date.now());

  // Reloj para detectar pedidos recientes sin llamar a Date.now()
  // durante el render.
  useEffect(() => {
    const intervalo = setInterval(() => setAhora(Date.now()), 15000);
    return () => clearInterval(intervalo);
  }, []);

  const cerrarAviso = useCallback(() => setAviso(null), []);

  const cargar = useCallback(
    async (signal, silencioso = false) => {
      if (!silencioso) setCargando(true);
      setError("");

      try {
        const lista = await obtenerPedidos({ signal });
        if (signal?.aborted) return;
        setPedidos(Array.isArray(lista) ? lista : []);
      } catch (errorCarga) {
        if (errorCarga?.name === "AbortError") return;

        if (errorCarga?.estado === 401) {
          cerrarSesion();
          navigate("/login", { replace: true });
          return;
        }

        setError(
          errorCarga?.message ||
            "No se pudieron cargar los pedidos. Revisa que el backend esté encendido.",
        );
      } finally {
        if (!signal?.aborted) setCargando(false);
      }
    },
    [navigate],
  );

  useEffect(() => {
    const controlador = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargar(controlador.signal);
    return () => controlador.abort();
  }, [cargar]);

  // Solo para el indicador "En vivo": hay un pedido activo y reciente.
  const hayActivos = pedidos.some((pedido) => {
    if (!["PENDIENTE", "EN CAMINO"].includes(pedido.estado)) return false;

    const fecha = new Date(pedido.fecha).getTime();
    return Number.isFinite(fecha) && ahora - fecha < 120000;
  });

  // Refresco en vivo: detecta pedidos nuevos y cambios de estado sin
  // recargar la página. Se pausa si la pestaña no está visible.
  useEffect(() => {
    const controlador = new AbortController();
    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") {
        cargar(controlador.signal, true);
      }
    }, 5000);

    return () => {
      clearInterval(intervalo);
      controlador.abort();
    };
  }, [cargar]);

  const alCambiar = useCallback(
    async (mensaje) => {
      setCambio(null);
      setAviso({ tipo: "ok", texto: mensaje });
      await cargar(undefined, true);
    },
    [cargar],
  );

  const conteo = useMemo(() => {
    const base = Object.fromEntries(ESTADOS.map((estado) => [estado, 0]));
    for (const pedido of pedidos) {
      if (pedido.estado in base) base[pedido.estado] += 1;
    }
    return base;
  }, [pedidos]);

  const filtrados = useMemo(() => {
    const termino = normalizarTexto(busqueda);

    return pedidos.filter((pedido) => {
      if (filtro !== "TODOS" && pedido.estado !== filtro) return false;
      if (!termino) return true;

      const texto = normalizarTexto(
        `${pedido.id_pedido} ${pedido.cliente?.nombre ?? ""} ${
          pedido.cliente?.email ?? ""
        }`,
      );
      return texto.includes(termino);
    });
  }, [pedidos, busqueda, filtro]);

  return (
    <section className="space-y-5">
      <header>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-[28px] font-semibold text-ink">
            Pedidos
          </h1>
          {hayActivos && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[12px] font-medium uppercase tracking-wide text-emerald-800">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              En vivo
            </span>
          )}
        </div>
        <p className="mt-1 text-base text-muted">
          {pedidos.length} pedidos · se muestran los 500 más recientes
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-error-borde bg-error-bg px-4 py-3 text-sm font-medium text-error"
        >
          <AlertCircle size={17} strokeWidth={1.8} className="mt-0.5" />
          {error}
        </div>
      )}

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          etiqueta="Pendientes"
          valor={conteo.PENDIENTE}
          icono={Clock}
          tono="bg-dusty-rose text-white"
        />
        <Kpi
          etiqueta="En camino"
          valor={conteo["EN CAMINO"]}
          icono={Truck}
          tono="bg-[#e9a9a6] text-plum"
        />
        <Kpi
          etiqueta="Entregados"
          valor={conteo.ENTREGADO}
          icono={PackageCheck}
          tono="bg-vino text-silk"
        />
        <Kpi
          etiqueta="Cancelados"
          valor={conteo.CANCELADO}
          icono={Ban}
          tono="bg-champagne text-plum"
        />
      </div>

      <article className="overflow-hidden rounded-lg border border-border bg-card">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex flex-wrap gap-2">
            {["TODOS", ...ESTADOS].map((estado) => (
              <button
                key={estado}
                type="button"
                onClick={() => setFiltro(estado)}
                aria-pressed={filtro === estado}
                className={`h-9 border px-3 text-xs uppercase tracking-[0.1em] transition-colors ${
                  filtro === estado
                    ? "border-accent bg-act text-ink"
                    : "border-border text-muted hover:border-accent hover:text-accent"
                }`}
              >
                {estado === "TODOS" ? "Todos" : estado}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              size={17}
              strokeWidth={1.7}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              value={busqueda}
              onChange={(evento) => setBusqueda(evento.target.value)}
              placeholder="Buscar por n.º o cliente..."
              aria-label="Buscar pedidos"
              className={`${campoBase} pl-10`}
            />
          </div>
        </header>

        {cargando ? (
          <div className="divide-y divide-border">
            {Array.from({ length: 6 }).map((_, indice) => (
              <div key={indice} className="px-5 py-4">
                <div className="h-12 animate-pulse rounded-md bg-border" />
              </div>
            ))}
          </div>
        ) : filtrados.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-act text-dusty-rose">
              <Check size={30} strokeWidth={1.5} />
            </span>
            <h2 className="mt-4 font-display text-lg font-semibold text-ink">
              {pedidos.length === 0
                ? "Todavía no hay pedidos"
                : "No hay pedidos con ese filtro"}
            </h2>
            <p className="mt-1 max-w-sm text-sm text-muted">
              {pedidos.length === 0
                ? "Cuando un cliente compre, el pedido aparecerá aquí."
                : "Prueba con otro estado o con otra búsqueda."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {filtrados.map((pedido) => (
              <FilaPedido
                key={pedido.id_pedido}
                pedido={pedido}
                abierto={abierto === pedido.id_pedido}
                onAlternar={() =>
                  setAbierto((actual) =>
                    actual === pedido.id_pedido ? null : pedido.id_pedido,
                  )
                }
                onCambiar={(item, estado) => setCambio({ pedido: item, estado })}
              />
            ))}
          </ul>
        )}
      </article>

      {cambio && (
        <ConfirmarEstado
          pedido={cambio.pedido}
          estado={cambio.estado}
          onCerrar={() => setCambio(null)}
          onCambiado={alCambiar}
        />
      )}

      <Aviso aviso={aviso} onCerrar={cerrarAviso} />
    </section>
  );
}
