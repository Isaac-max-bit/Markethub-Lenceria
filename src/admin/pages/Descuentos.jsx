import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Pencil,
  Plus,
  Search,
  TicketPercent,
  Trash2,
} from "lucide-react";
import {
  actualizarDescuento,
  crearDescuento,
  eliminarDescuento,
  obtenerDescuentos,
} from "../../api/admin";
import { formatoPrecio, normalizarTexto } from "../../api/catalogo";
import { cerrarSesion } from "../../api/sesion";
import Aviso from "../components/Aviso";
import { Kpi } from "../components/Tarjetas";
import Ventana from "../components/Ventana";

const campoBase =
  "h-11 w-full border border-border bg-page px-3 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-accent";

const etiquetaCampo =
  "mb-1.5 block text-[13px] font-medium uppercase tracking-[0.14em] text-muted";

const fechaCorta = new Intl.DateTimeFormat("es-CO", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const formatearFecha = (valor) => {
  if (!valor) return null;
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fechaCorta.format(fecha);
};

// <input type="datetime-local"> trabaja en hora local sin zona.
const aInputFecha = (valor) => {
  if (!valor) return "";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "";
  const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};

const deInputFecha = (valor) => (valor ? new Date(valor).toISOString() : null);

const describirValor = (descuento) =>
  descuento.tipo === "porcentaje"
    ? `${Number(descuento.valor)}%`
    : formatoPrecio.format(Number(descuento.valor));

// Estado calculado a partir de activo, fechas y usos.
const estadoDe = (descuento) => {
  const ahora = Date.now();
  if (!descuento.activo) return { texto: "Inactivo", clase: "bg-border text-muted" };
  if (descuento.fecha_fin && new Date(descuento.fecha_fin).getTime() < ahora)
    return { texto: "Vencido", clase: "bg-border text-muted" };
  if (descuento.fecha_inicio && new Date(descuento.fecha_inicio).getTime() > ahora)
    return { texto: "Programado", clase: "bg-champagne/35 text-ink" };
  if (descuento.usos_maximos && descuento.usos >= descuento.usos_maximos)
    return { texto: "Agotado", clase: "bg-border text-muted" };
  return { texto: "Vigente", clase: "bg-act text-ink" };
};

function FormularioDescuento({ descuento, onCerrar, onGuardado }) {
  const editando = Boolean(descuento?.id_descuento);
  const [codigo, setCodigo] = useState(descuento?.codigo ?? "");
  const [descripcion, setDescripcion] = useState(descuento?.descripcion ?? "");
  const [tipo, setTipo] = useState(descuento?.tipo ?? "porcentaje");
  const [valor, setValor] = useState(descuento?.valor ?? "");
  const [minimo, setMinimo] = useState(descuento?.minimo_compra ?? 0);
  const [usosMax, setUsosMax] = useState(descuento?.usos_maximos ?? "");
  const [inicio, setInicio] = useState(aInputFecha(descuento?.fecha_inicio));
  const [fin, setFin] = useState(aInputFecha(descuento?.fecha_fin));
  const [activo, setActivo] = useState(descuento?.activo ?? true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const enviar = async (evento) => {
    evento.preventDefault();
    setError("");

    const codigoLimpio = codigo.trim().toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z0-9_-]{3,30}$/.test(codigoLimpio)) {
      setError(
        "El código debe tener de 3 a 30 letras, números, guiones o guion bajo.",
      );
      return;
    }

    const numeroValor = Number(valor);
    if (!Number.isFinite(numeroValor) || numeroValor <= 0) {
      setError("El valor debe ser mayor que 0.");
      return;
    }
    if (tipo === "porcentaje" && numeroValor > 100) {
      setError("Un descuento en porcentaje no puede superar 100.");
      return;
    }
    if (inicio && fin && new Date(fin) < new Date(inicio)) {
      setError("La fecha final no puede ser anterior a la inicial.");
      return;
    }

    const datos = {
      codigo: codigoLimpio,
      descripcion: descripcion.trim(),
      tipo,
      valor: numeroValor,
      minimo_compra: Number(minimo) || 0,
      usos_maximos: usosMax === "" ? null : Number(usosMax),
      fecha_inicio: deInputFecha(inicio),
      fecha_fin: deInputFecha(fin),
      activo,
    };

    setGuardando(true);

    try {
      if (editando) {
        await actualizarDescuento(descuento.id_descuento, datos);
      } else {
        await crearDescuento(datos);
      }

      await onGuardado(
        editando
          ? "Descuento actualizado correctamente."
          : "Descuento creado correctamente.",
      );
    } catch (errorGuardado) {
      if (errorGuardado?.estado === 401) {
        cerrarSesion();
        return;
      }
      setError(errorGuardado?.message || "No se pudo guardar el descuento.");
      setGuardando(false);
    }
  };

  return (
    <Ventana
      titulo={editando ? "Editar descuento" : "Nuevo descuento"}
      descripcion="Código promocional que el cliente podrá aplicar en su compra."
      onCerrar={guardando ? () => {} : onCerrar}
      ancho="max-w-xl"
    >
      <form onSubmit={enviar}>
        <div className="grid gap-4 px-6 py-5 sm:grid-cols-2">
          <div>
            <label htmlFor="descuento-codigo" className={etiquetaCampo}>
              Código
            </label>
            <input
              id="descuento-codigo"
              value={codigo}
              onChange={(evento) => setCodigo(evento.target.value.toUpperCase())}
              placeholder="Ej. VERANO10"
              maxLength={30}
              autoFocus
              className={campoBase}
            />
          </div>

          <div>
            <label htmlFor="descuento-tipo" className={etiquetaCampo}>
              Tipo
            </label>
            <select
              id="descuento-tipo"
              value={tipo}
              onChange={(evento) => setTipo(evento.target.value)}
              className={campoBase}
            >
              <option value="porcentaje">Porcentaje (%)</option>
              <option value="monto">Monto fijo ($)</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="descuento-descripcion" className={etiquetaCampo}>
              Descripción (opcional)
            </label>
            <input
              id="descuento-descripcion"
              value={descripcion}
              onChange={(evento) => setDescripcion(evento.target.value)}
              placeholder="Ej. Promoción de temporada"
              maxLength={120}
              className={campoBase}
            />
          </div>

          <div>
            <label htmlFor="descuento-valor" className={etiquetaCampo}>
              Valor {tipo === "porcentaje" ? "(1 – 100)" : "(COP)"}
            </label>
            <input
              id="descuento-valor"
              type="number"
              min="0"
              step="any"
              value={valor}
              onChange={(evento) => setValor(evento.target.value)}
              className={campoBase}
            />
          </div>

          <div>
            <label htmlFor="descuento-minimo" className={etiquetaCampo}>
              Compra mínima (COP)
            </label>
            <input
              id="descuento-minimo"
              type="number"
              min="0"
              value={minimo}
              onChange={(evento) => setMinimo(evento.target.value)}
              className={campoBase}
            />
          </div>

          <div>
            <label htmlFor="descuento-usos" className={etiquetaCampo}>
              Usos máximos
            </label>
            <input
              id="descuento-usos"
              type="number"
              min="1"
              step="1"
              value={usosMax}
              onChange={(evento) => setUsosMax(evento.target.value)}
              placeholder="Sin límite"
              className={campoBase}
            />
          </div>

          <label className="flex items-end gap-2 pb-3 text-sm text-ink">
            <input
              type="checkbox"
              checked={activo}
              onChange={(evento) => setActivo(evento.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            Descuento activo
          </label>

          <div>
            <label htmlFor="descuento-inicio" className={etiquetaCampo}>
              Inicia
            </label>
            <input
              id="descuento-inicio"
              type="datetime-local"
              value={inicio}
              onChange={(evento) => setInicio(evento.target.value)}
              className={campoBase}
            />
          </div>

          <div>
            <label htmlFor="descuento-fin" className={etiquetaCampo}>
              Termina
            </label>
            <input
              id="descuento-fin"
              type="datetime-local"
              value={fin}
              onChange={(evento) => setFin(evento.target.value)}
              className={campoBase}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="flex items-start gap-2 border border-error-borde bg-error-bg px-3 py-2 text-sm font-medium text-error sm:col-span-2"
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
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando}
            className="h-11 bg-dusty-rose px-6 text-sm font-medium text-white transition-colors hover:bg-wine disabled:opacity-60"
          >
            {guardando
              ? "Guardando..."
              : editando
                ? "Guardar cambios"
                : "Crear descuento"}
          </button>
        </footer>
      </form>
    </Ventana>
  );
}

function ConfirmarEliminarDescuento({ descuento, onCerrar, onEliminado }) {
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState("");

  const confirmar = async () => {
    setEliminando(true);
    setError("");

    try {
      await eliminarDescuento(descuento.id_descuento);
      await onEliminado();
    } catch (errorEliminar) {
      if (errorEliminar?.estado === 401) {
        cerrarSesion();
        return;
      }
      setError(errorEliminar?.message || "No se pudo eliminar el descuento.");
      setEliminando(false);
    }
  };

  return (
    <Ventana
      titulo="Eliminar descuento"
      descripcion="Esta acción no se puede deshacer."
      onCerrar={eliminando ? () => {} : onCerrar}
      ancho="max-w-md"
    >
      <div className="px-6 py-5">
        <p className="text-sm text-ink">
          ¿Seguro que quieres eliminar el código{" "}
          <strong className="font-semibold">{descuento.codigo}</strong>? Si solo
          quieres pausarlo, desactívalo desde la edición.
        </p>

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
          disabled={eliminando}
          className="h-11 border border-border px-5 text-sm text-ink transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={confirmar}
          disabled={eliminando}
          className="h-11 bg-dusty-rose px-6 text-sm font-medium text-white transition-colors hover:bg-wine disabled:opacity-60"
        >
          {eliminando ? "Eliminando..." : "Sí, eliminar"}
        </button>
      </footer>
    </Ventana>
  );
}

export default function Descuentos() {
  const navigate = useNavigate();
  const [descuentos, setDescuentos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [formulario, setFormulario] = useState(null);
  const [porEliminar, setPorEliminar] = useState(null);
  const [aviso, setAviso] = useState(null);

  const cerrarAviso = useCallback(() => setAviso(null), []);

  const cargar = useCallback(
    async (signal, silencioso = false) => {
      if (!silencioso) setCargando(true);
      setError("");

      try {
        const lista = await obtenerDescuentos({ signal });
        if (signal?.aborted) return;
        setDescuentos(Array.isArray(lista) ? lista : []);
      } catch (errorCarga) {
        if (errorCarga?.name === "AbortError") return;

        if (errorCarga?.estado === 401) {
          cerrarSesion();
          navigate("/login", { replace: true });
          return;
        }

        setError(
          errorCarga?.estado === 403
            ? "Esta sección es solo para administradores."
            : errorCarga?.message ||
                "No se pudieron cargar los descuentos. Revisa que el backend esté encendido.",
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

  const alGuardar = useCallback(
    async (mensaje) => {
      setFormulario(null);
      setAviso({ tipo: "ok", texto: mensaje });
      await cargar(undefined, true);
    },
    [cargar],
  );

  const alEliminar = useCallback(async () => {
    setPorEliminar(null);
    setAviso({ tipo: "ok", texto: "Descuento eliminado correctamente." });
    await cargar(undefined, true);
  }, [cargar]);

  const alternarActivo = async (descuento) => {
    try {
      await actualizarDescuento(descuento.id_descuento, {
        activo: !descuento.activo,
      });
      setAviso({
        tipo: "ok",
        texto: descuento.activo
          ? `Descuento ${descuento.codigo} desactivado.`
          : `Descuento ${descuento.codigo} activado.`,
      });
      await cargar(undefined, true);
    } catch (errorCambio) {
      if (errorCambio?.estado === 401) {
        cerrarSesion();
        navigate("/login", { replace: true });
        return;
      }
      setAviso({
        tipo: "error",
        texto: errorCambio?.message || "No se pudo cambiar el estado.",
      });
    }
  };

  const filtrados = useMemo(() => {
    const termino = normalizarTexto(busqueda);
    if (!termino) return descuentos;

    return descuentos.filter((descuento) =>
      normalizarTexto(
        `${descuento.codigo} ${descuento.descripcion ?? ""}`,
      ).includes(termino),
    );
  }, [descuentos, busqueda]);

  const resumen = useMemo(() => {
    const vigentes = descuentos.filter(
      (descuento) => estadoDe(descuento).texto === "Vigente",
    ).length;
    const usos = descuentos.reduce(
      (total, descuento) => total + (Number(descuento.usos) || 0),
      0,
    );
    return { vigentes, usos };
  }, [descuentos]);

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-semibold text-ink">
            Descuentos
          </h1>
          <p className="mt-1 text-base text-muted">
            {descuentos.length} códigos · {resumen.vigentes} vigentes ·{" "}
            {resumen.usos} usos en total
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFormulario({ descuento: null })}
          className="inline-flex h-11 items-center gap-2 bg-dusty-rose px-5 text-sm font-medium text-white transition-colors hover:bg-wine"
        >
          <Plus size={18} strokeWidth={1.9} />
          Nuevo descuento
        </button>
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

      <div className="grid gap-3.5 md:grid-cols-3">
        <Kpi
          etiqueta="Códigos creados"
          valor={descuentos.length}
          icono={TicketPercent}
          tono="bg-dusty-rose text-white"
        />
        <Kpi
          etiqueta="Vigentes ahora"
          valor={resumen.vigentes}
          icono={TicketPercent}
          tono="bg-[#e9a9a6] text-plum"
        />
        <Kpi
          etiqueta="Usos totales"
          valor={resumen.usos}
          icono={TicketPercent}
          tono="bg-vino text-silk"
        />
      </div>

      <article className="overflow-hidden rounded-lg border border-border bg-card">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 className="font-display text-lg font-semibold text-ink">
            Todos los descuentos
          </h2>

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
              placeholder="Buscar código..."
              aria-label="Buscar descuentos"
              className="h-10 w-full border border-border bg-page pl-10 pr-3 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-accent"
            />
          </div>
        </header>

        {cargando ? (
          <div className="divide-y divide-border">
            {Array.from({ length: 5 }).map((_, indice) => (
              <div key={indice} className="px-5 py-4">
                <div className="h-12 animate-pulse rounded-md bg-border" />
              </div>
            ))}
          </div>
        ) : filtrados.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-act text-dusty-rose">
              <TicketPercent size={30} strokeWidth={1.5} />
            </span>
            <h2 className="mt-4 font-display text-lg font-semibold text-ink">
              {descuentos.length === 0
                ? "Todavía no hay descuentos"
                : "No encontramos ese código"}
            </h2>
            <p className="mt-1 max-w-sm text-sm text-muted">
              {descuentos.length === 0
                ? "Crea tu primer código promocional."
                : "Prueba con otro texto o crea un descuento nuevo."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {filtrados.map((descuento) => {
              const estado = estadoDe(descuento);
              const inicio = formatearFecha(descuento.fecha_inicio);
              const fin = formatearFecha(descuento.fecha_fin);

              return (
                <li
                  key={descuento.id_descuento}
                  className="flex items-center gap-3 px-5 py-4 transition-colors hover:bg-page/50 sm:gap-4"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-act text-dusty-rose">
                    <TicketPercent size={19} strokeWidth={1.7} aria-hidden="true" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-display text-[16px] font-semibold text-ink">
                      {descuento.codigo}
                      <span className="ml-2 font-normal text-muted">
                        · {describirValor(descuento)}
                      </span>
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {[
                        descuento.descripcion,
                        Number(descuento.minimo_compra) > 0
                          ? `mín. ${formatoPrecio.format(Number(descuento.minimo_compra))}`
                          : null,
                        `${descuento.usos}${
                          descuento.usos_maximos
                            ? `/${descuento.usos_maximos}`
                            : ""
                        } usos`,
                        inicio || fin
                          ? `${inicio ?? "…"} → ${fin ?? "sin fin"}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>

                  <span
                    className={`hidden shrink-0 px-[9px] py-1 text-[13px] uppercase tracking-[0.12em] sm:inline-flex ${estado.clase}`}
                  >
                    {estado.texto}
                  </span>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => alternarActivo(descuento)}
                      className="h-9 px-2 text-xs text-muted transition-colors hover:text-accent"
                    >
                      {descuento.activo ? "Desactivar" : "Activar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormulario({ descuento })}
                      aria-label={`Editar ${descuento.codigo}`}
                      title="Editar"
                      className="flex h-9 w-9 items-center justify-center text-muted transition-colors hover:text-accent"
                    >
                      <Pencil size={17} strokeWidth={1.7} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPorEliminar(descuento)}
                      aria-label={`Eliminar ${descuento.codigo}`}
                      title="Eliminar"
                      className="flex h-9 w-9 items-center justify-center text-muted transition-colors hover:text-accent"
                    >
                      <Trash2 size={17} strokeWidth={1.7} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </article>

      {formulario && (
        <FormularioDescuento
          key={formulario.descuento?.id_descuento ?? "nuevo"}
          descuento={formulario.descuento}
          onCerrar={() => setFormulario(null)}
          onGuardado={alGuardar}
        />
      )}

      {porEliminar && (
        <ConfirmarEliminarDescuento
          descuento={porEliminar}
          onCerrar={() => setPorEliminar(null)}
          onEliminado={alEliminar}
        />
      )}

      <Aviso aviso={aviso} onCerrar={cerrarAviso} />
    </section>
  );
}
