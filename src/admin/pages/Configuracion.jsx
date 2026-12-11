import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import { guardarConfiguracion, obtenerConfiguracion } from "../../api/admin";
import { cerrarSesion } from "../../api/sesion";
import Aviso from "../components/Aviso"; 

const campoBase = 
"h-11 w-full border border-border bg-page px-3 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-accent";

const campoTexto =
"min-h-28 w-full border border-border bg-page px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-accent";

const etiquetaCampo = 
"mb-1.5 block text-[13px] font-medium uppercase tracking-[0.14em] text-muted";

// Claves que acepta el backend (configuracion.servicio.js).
const VACIO = {
  nombre_tienda: "",
  email_contacto: "",
  telefono: "",
  direccion: "",
  costo_envio: "0",
  envio_gratis_desde: "0",
  umbral_stock_bajo: "5",
  aviso_tienda: "",
  tono_marca: "",
};

function Campo({ id, etiqueta, ayuda, ...resto }) {
  return (
    <div>
      <label htmlFor={id} className={etiquetaCampo}>
        {etiqueta}
      </label>
      <input id={id} className={campoBase} {...resto} />
      {ayuda && <p className="mt-1.5 text-xs text-muted">{ayuda}</p>}
    </div>
  );
}

export default function Configuracion() {
  const navigate = useNavigate();
  const [valores, setValores] = useState(VACIO);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState(null);

  const cerrarAviso = useCallback(() => setAviso(null), []);

  useEffect(() => {
    const controlador = new AbortController();

    (async () => {
      try {
        const datos = await obtenerConfiguracion({ signal: controlador.signal });
        if (controlador.signal.aborted) return;
        setValores({ ...VACIO, ...datos });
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
                "No se pudo cargar la configuración. Revisa que el backend esté encendido.",
        );
      } finally {
        if (!controlador.signal.aborted) setCargando(false);
      }
    })();

    return () => controlador.abort();
  }, [navigate]);

  const cambiar = (clave) => (evento) =>
    setValores((actual) => ({ ...actual, [clave]: evento.target.value }));

  const enviar = async (evento) => {
    evento.preventDefault();
    setError("");
    setGuardando(true);

    try {
      const guardado = await guardarConfiguracion(valores);
      setValores({ ...VACIO, ...guardado });
      setAviso({ tipo: "ok", texto: "Configuración guardada correctamente." });
    } catch (errorGuardado) {
      if (errorGuardado?.estado === 401) {
        cerrarSesion();
        navigate("/login", { replace: true });
        return;
      }
      setError(errorGuardado?.message || "No se pudo guardar la configuración.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <section className="space-y-5">
      <header>
        <h1 className="font-display text-[28px] font-semibold text-ink">
          Configuración
        </h1>
        <p className="mt-1 text-base text-muted">
          Datos generales de la tienda, envíos e inventario.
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

      {cargando ? (
        <div className="h-96 animate-pulse rounded-lg bg-border" />
      ) : (
        <form onSubmit={enviar} className="space-y-5">
          <article className="rounded-lg border border-border bg-card p-6">
            <h2 className="font-display text-lg font-semibold text-ink">
              Tienda
            </h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Campo
                id="cfg-nombre"
                etiqueta="Nombre de la tienda"
                value={valores.nombre_tienda}
                onChange={cambiar("nombre_tienda")}
                maxLength={80}
              />
              <Campo
                id="cfg-email"
                etiqueta="Correo de contacto"
                type="email"
                value={valores.email_contacto}
                onChange={cambiar("email_contacto")}
                maxLength={254}
              />
              <Campo
                id="cfg-telefono"
                etiqueta="Teléfono"
                value={valores.telefono}
                onChange={cambiar("telefono")}
                maxLength={20}
              />
              <Campo
                id="cfg-direccion"
                etiqueta="Dirección"
                value={valores.direccion}
                onChange={cambiar("direccion")}
                maxLength={160}
              />
              <div className="md:col-span-2">
                <Campo
                  id="cfg-aviso"
                  etiqueta="Aviso de la tienda"
                  ayuda="Mensaje corto para los clientes (máx. 160 caracteres)."
                  value={valores.aviso_tienda}
                  onChange={cambiar("aviso_tienda")}
                  maxLength={160}
                />
              </div>
            </div>
          </article>

          <article className="rounded-lg border border-border bg-card p-6">
            <h2 className="font-display text-lg font-semibold text-ink">
              Envíos e inventario
            </h2>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <Campo
                id="cfg-envio"
                etiqueta="Costo de envío (COP)"
                type="number"
                min="0"
                value={valores.costo_envio}
                onChange={cambiar("costo_envio")}
              />
              <Campo
                id="cfg-gratis"
                etiqueta="Envío gratis desde (COP)"
                ayuda="Usa 0 si no ofreces envío gratis."
                type="number"
                min="0"
                value={valores.envio_gratis_desde}
                onChange={cambiar("envio_gratis_desde")}
              />
              <Campo
                id="cfg-stock"
                etiqueta="Umbral de stock bajo"
                ayuda="Unidades a partir de las cuales se avisa."
                type="number"
                min="0"
                step="1"
                value={valores.umbral_stock_bajo}
                onChange={cambiar("umbral_stock_bajo")}
              />
            </div>
          </article>

          <article className="rounded-lg border border-border bg-card p-6">
            <h2 className="font-display text-lg font-semibold text-ink">
              Asistente de tu negocio
            </h2>
            <p className="mt-1 text-sm text-muted">
              Cómo quieres que suene el contenido que escribe para redes y
              WhatsApp.
            </p>
            <div className="mt-4">
              <label htmlFor="cfg-tono" className={etiquetaCampo}>
                Guía de tono de marca
              </label>
              <textarea
                id="cfg-tono"
                className={campoTexto}
                value={valores.tono_marca}
                onChange={cambiar("tono_marca")}
                maxLength={600}
                rows={4}
                placeholder="Ejemplo: cercano y femenino, sin exageraciones, tuteando a la clienta."
              />
              <p className="mt-1.5 text-xs text-muted">
                Se usa al escribir descripciones y publicaciones. Máximo 600
                caracteres.
              </p>
            </div>
          </article>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={guardando}
              className="h-11 bg-dusty-rose px-6 text-sm font-medium text-white transition-colors hover:bg-wine disabled:opacity-60"
            >
              {guardando ? "Guardando..." : "Guardar cambios"}
            </button>
          </div>
        </form>
      )}

      <Aviso aviso={aviso} onCerrar={cerrarAviso} />
    </section>
  );
}
