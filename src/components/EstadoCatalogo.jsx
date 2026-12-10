import MensajeError from "./MensajeError";

// Estados compartidos por las páginas que cargan el catálogo desde la API.
export default function EstadoCatalogo({
  cargando,
  error,
  vacio,
  mensajeCargando = "Cargando productos…",
  mensajeVacio = "Todavía no hay productos disponibles.",
  onReintentar,
  children,
}) {
  if (cargando) {
    return (
      <p className="py-12 text-center text-sm text-mauve" role="status">
        {mensajeCargando}
      </p>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-md py-12 text-center">
        <MensajeError centrado>{error.message}</MensajeError>
        {onReintentar && (
          <button
            type="button"
            onClick={onReintentar}
            className="mt-5 border border-wine px-7 py-2 text-sm text-wine transition-colors hover:bg-wine hover:text-white"
          >
            Reintentar
          </button>
        )}
      </div>
    );
  }

  if (vacio) {
    return (
      <p className="mx-auto max-w-md py-12 text-center text-sm text-mauve">
        {mensajeVacio}
      </p>
    );
  }

  return children;
}
