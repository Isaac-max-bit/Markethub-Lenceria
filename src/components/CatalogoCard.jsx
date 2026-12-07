import { useState } from "react";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { useFavorito } from "../hooks/useFavoritos";
import { useAparecer } from "../hooks/useAparecer";

const formatPrice = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);

// Tarjeta del catálogo por categorías: imagen con esquinas redondeadas,
// distintivos arriba, segunda imagen al pasar el mouse y corazón de favoritos.
export default function CatalogoCard({ product, indice: posicionGrilla = 0 }) {
  const [ref, visible] = useAparecer();
  const [sinImagen, setSinImagen] = useState(false);
  const [segundaRota, setSegundaRota] = useState(false);
  const [favorito, alternarFavorito] = useFavorito(product.id);

  const imagenes = (
    product.images?.length ? product.images : [product.image]
  ).filter(Boolean);
  const principal = imagenes[0];
  // Al pasar el mouse (o enfocar la tarjeta con teclado) la segunda aparece
  // POR ENCIMA de la primera, que se queda quieta: así no hay un momento con
  // las dos fotos mezcladas (que parpadea). Espera 150 ms para no reaccionar
  // cuando el mouse solo pasa de largo.
  const segunda = segundaRota ? null : (imagenes[1] ?? null);

  const descuento = product.oldPrice
    ? Math.round((1 - product.price / product.oldPrice) * 100)
    : null;

  return (
    <li
      ref={ref}
      style={{ "--retraso": `${(posicionGrilla % 4) * 80}ms` }}
      className={`aparecer group ${visible ? "aparecer-visible" : ""}`}
    >
      <div className="relative overflow-hidden rounded-xl bg-[#F1EFEC]">
        <Link
          to={`/productos/${product.id}`}
          tabIndex={-1}
          aria-hidden="true"
          className="block"
        >
          {sinImagen ? (
            <div className="flex aspect-[5/6] w-full flex-col items-center justify-center gap-2 text-dusty-rose">
              <span className="text-3xl">♡</span>
              <p className="text-sm text-mauve">Fotografía del producto</p>
            </div>
          ) : (
            <div className="relative aspect-[5/6] w-full">
              <img
                src={principal}
                alt=""
                loading="lazy"
                onError={() => setSinImagen(true)}
                className={`absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out ${
                  segunda ? "" : "group-hover:scale-105"
                }`}
              />
              {segunda && (
                <img
                  src={segunda}
                  alt=""
                  loading="lazy"
                  onError={() => setSegundaRota(true)}
                  className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-700 ease-in-out group-hover:opacity-100 group-hover:delay-150 motion-reduce:group-hover:delay-0 group-focus-within:opacity-100"
                />
              )}
            </div>
          )}
        </Link>

        {product.nuevo && (
          <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-wine">
            Nuevo
          </span>
        )}

        {descuento !== null && (
          <span className="pointer-events-none absolute right-3 top-3 rounded-md bg-dusty-rose px-2 py-1 text-xs font-semibold text-white">
            -{descuento}%
          </span>
        )}

        <button
          type="button"
          onClick={alternarFavorito}
          aria-pressed={favorito}
          aria-label={
            favorito
              ? `Quitar ${product.name} de favoritos`
              : `Guardar ${product.name} en favoritos`
          }
          className="absolute bottom-3 left-3 flex h-9 w-9 items-center justify-center rounded-full text-plum transition-colors hover:bg-white/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-wine"
        >
          <Heart
            size={22}
            strokeWidth={1.6}
            aria-hidden="true"
            className={favorito ? "corazon-pop fill-dusty-rose text-dusty-rose" : ""}
          />
        </button>
      </div>

      <Link to={`/productos/${product.id}`} className="mt-3 block">
        <h2 className="text-sm font-medium uppercase leading-snug text-plum">
          {product.name}
        </h2>
        <p className="mt-1 text-sm text-plum/85">
          {formatPrice(product.price)}
          {product.oldPrice && (
            <span className="ml-2 text-xs text-mauve line-through">
              {formatPrice(product.oldPrice)}
            </span>
          )}
        </p>
      </Link>
    </li>
  );
}
