import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bot, Maximize2, X } from "lucide-react";
import { useSesion } from "../../hooks/useSesion";
import { useAtrapaFoco } from "../../hooks/useAtrapaFoco";
import ChatAsistente from "./ChatAsistente";

// Botón flotante que abre el asistente en un panel lateral, desde cualquier
// página del panel. Solo para administradores.
//
// - Escritorio: el panel no bloquea la página; Escape lo cierra y el foco
//   vuelve al botón.
// - Celular: el panel ocupa toda la pantalla y mantiene el foco adentro.
// - La conversación no se pierde al cambiar de sección: el hilo vive en un
//   almacén compartido (chatCompartido.js) junto con la página /admin/asistente,
//   así que al maximizar el chat continúa donde iba.
// - En /admin/asistente (la página a pantalla completa) no se muestra.

const CONSULTA_ESCRITORIO = "(min-width: 768px)";

const suscribir = (aviso) => {
  const media = window.matchMedia(CONSULTA_ESCRITORIO);
  media.addEventListener("change", aviso);
  return () => media.removeEventListener("change", aviso);
};

const useEscritorio = () =>
  useSyncExternalStore(
    suscribir,
    () => window.matchMedia(CONSULTA_ESCRITORIO).matches,
    () => true,
  );

export default function AsistenteFlotante() {
  const usuario = useSesion();
  const { pathname } = useLocation();
  const escritorio = useEscritorio();
  const [abierto, setAbierto] = useState(false);
  const [montado, setMontado] = useState(false);
  const panelRef = useRef(null);
  const botonRef = useRef(null);
  const estabaAbierto = useRef(false);

  const esAdmin = String(usuario?.rol || "").toLowerCase() === "admin";
  const visible = esAdmin && pathname !== "/admin/asistente";

  // Celular: pantalla completa con el foco atrapado.
  useAtrapaFoco(abierto && !escritorio && visible, panelRef);

  // Al abrir (escritorio) el foco pasa al panel; al cerrar vuelve al botón.
  useEffect(() => {
    if (abierto) {
      if (!escritorio) return undefined;
      const temporizador = setTimeout(() => panelRef.current?.focus(), 60);
      return () => clearTimeout(temporizador);
    }

    if (estabaAbierto.current) botonRef.current?.focus();
    return undefined;
  }, [abierto, escritorio]);

  useEffect(() => {
    estabaAbierto.current = abierto;
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return undefined;

    const alPulsar = (evento) => {
      if (evento.key === "Escape") setAbierto(false);
    };

    document.addEventListener("keydown", alPulsar);
    return () => document.removeEventListener("keydown", alPulsar);
  }, [abierto]);

  // En celular el panel ocupa toda la pantalla: la página de atrás no debe
  // seguir desplazándose mientras está abierto.
  useEffect(() => {
    if (!abierto || !visible || escritorio) return undefined;

    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = overflowPrevio;
    };
  }, [abierto, visible, escritorio]);

  // En /admin/asistente solo se oculta: el chat queda montado y el hilo se
  // comparte con la página, así que la conversación continúa donde iba.
  if (!visible && !montado) return null;

  return (
    <>
      {visible && !abierto && (
        <button
          ref={botonRef}
          type="button"
          onClick={() => {
            setMontado(true);
            setAbierto(true);
          }}
          aria-haspopup="dialog"
          aria-label="Abrir el asistente de tu negocio"
          className="fixed bottom-5 right-5 z-[45] inline-flex items-center gap-2 rounded-full bg-solid px-4 py-3 text-sm font-medium text-silk shadow-lg transition-transform hover:-translate-y-0.5 md:bottom-6 md:right-6"
        >
          <Bot size={20} strokeWidth={1.8} aria-hidden="true" />
          <span>Asistente</span>
        </button>
      )}

      <div
        ref={panelRef}
        role="dialog"
        aria-label="Asistente de tu negocio"
        aria-modal={!escritorio}
        tabIndex={-1}
        className={`fixed inset-y-0 right-0 z-[45] flex w-full flex-col border-l border-border bg-card shadow-2xl outline-none transition-[transform,visibility] duration-300 md:w-[460px] ${
          abierto && visible
            ? "visible translate-x-0"
            : "invisible translate-x-full"
        }`}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
            <Bot size={18} strokeWidth={1.8} className="text-dusty-rose" aria-hidden="true" />
            Asistente de tu negocio
          </h2>

          <div className="flex items-center gap-1">
            <Link
              to="/admin/asistente"
              onClick={() => setAbierto(false)}
              aria-label="Abrir en pantalla completa"
              title="Abrir en pantalla completa"
              className="flex h-9 w-9 items-center justify-center text-muted transition-colors hover:text-ink"
            >
              <Maximize2 size={16} strokeWidth={1.8} aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setAbierto(false)}
              aria-label="Cerrar el asistente"
              className="flex h-9 w-9 items-center justify-center text-muted transition-colors hover:text-ink"
            >
              <X size={18} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1">
          {montado && (
            <ChatAsistente panel activo={visible && abierto} />
          )}
        </div>
      </div>
    </>
  );
}
