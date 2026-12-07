import { formatoPrecio } from "../api/catalogo";
import MensajeError from "./MensajeError";

const describirValor = (descuento) =>
  descuento.tipo === "porcentaje"
    ? `${Number(descuento.valor)}%`
    : formatoPrecio.format(Number(descuento.valor));

const describirMinimo = (descuento) =>
  Number(descuento.minimo_compra) > 0
    ? ` · desde ${formatoPrecio.format(Number(descuento.minimo_compra))}`
    : "";

/**
 * Campo para aplicar un cupón y vitrina de códigos disponibles.
 * Recibe el estado que devuelve `useDescuento`.
 */
export default function DescuentoCodigo({
  disponibles = [],
  codigo,
  onCodigo,
  descuento,
  error,
  cargando,
  onAplicar,
  onQuitar,
}) {
  return (
    <div className="border-t border-border pt-4">
      <p className="text-xs uppercase tracking-wide text-mauve">
        Código de descuento
      </p>

      {descuento ? (
        <div className="mt-2 flex items-center justify-between gap-3 border border-dashed border-dusty-rose/60 bg-silk/40 px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-wine">
              {descuento.codigo}
            </p>
            <p className="text-xs text-mauve">
              Descuento: −{formatoPrecio.format(descuento.monto)}
            </p>
          </div>
          <button
            type="button"
            onClick={onQuitar}
            className="shrink-0 text-xs uppercase tracking-wide text-mauve underline underline-offset-4 transition-colors hover:text-wine"
          >
            Quitar
          </button>
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onAplicar(codigo);
          }}
          className="mt-2 flex gap-2"
        >
          <input
            value={codigo}
            onChange={(event) => onCodigo(event.target.value)}
            placeholder="Escribe tu código"
            aria-label="Código de descuento"
            autoComplete="off"
            className="h-10 min-w-0 flex-1 border border-border bg-white px-3 text-sm uppercase text-plum outline-none transition-colors placeholder:normal-case placeholder:text-mauve focus:border-wine"
          />
          <button
            type="submit"
            disabled={cargando}
            className="h-10 shrink-0 bg-wine px-4 text-xs font-medium uppercase tracking-wide text-white transition-colors hover:bg-dusty-rose disabled:cursor-not-allowed disabled:opacity-50"
          >
            {cargando ? "…" : "Aplicar"}
          </button>
        </form>
      )}

      {error && (
        <MensajeError className="mt-2">{error}</MensajeError>
      )}

      {!descuento && disponibles.length > 0 && (
        <div className="mt-3">
          <p className="text-xs uppercase tracking-wide text-mauve">
            Códigos disponibles
          </p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {disponibles.map((opcion) => (
              <button
                key={opcion.codigo}
                type="button"
                onClick={() => onAplicar(opcion.codigo)}
                className="border border-border bg-white px-2.5 py-1.5 text-xs text-plum transition-colors hover:border-dusty-rose hover:text-wine"
              >
                <span className="font-medium">{opcion.codigo}</span>
                <span className="text-mauve">
                  {" "}
                  · {describirValor(opcion)}
                  {describirMinimo(opcion)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
