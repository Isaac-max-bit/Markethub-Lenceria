import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { aTarjeta, listarMasVendidos } from "../api/catalogo";
import CatalogoCard from "../components/CatalogoCard";
import EstadoCatalogo from "../components/EstadoCatalogo";

const LIMITE = 12;

// Caché en memoria: al volver a la página no se repite la petición.
let cache = null;
let enVuelo = null;

export default function MasVendidos() {
  const [productos, setProductos] = useState(() => cache ?? []);
  const [cargando, setCargando] = useState(!cache);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (cache) return undefined;

    let vigente = true;
    const peticion = enVuelo ?? listarMasVendidos({ limite: LIMITE });
    enVuelo = peticion;

    peticion
      .then((datos) => {
        cache = datos;
        if (vigente) setProductos(datos);
      })
      .catch((fallo) => {
        if (vigente) setError(fallo);
      })
      .finally(() => {
        enVuelo = null;
        if (vigente) setCargando(false);
      });

    return () => {
      vigente = false;
    };
  }, []);

  const recargar = useCallback(async () => {
    cache = null;
    enVuelo = null;
    setCargando(true);
    setError(null);

    try {
      const datos = await listarMasVendidos({ limite: LIMITE });
      cache = datos;
      setProductos(datos);
    } catch (fallo) {
      setError(fallo);
    } finally {
      setCargando(false);
    }
  }, []);

  return (
    <div className="min-h-screen bg-white font-body text-plum">
      <section className="mx-auto max-w-[1400px] px-6 pb-20 pt-6">
        <h1 className="sr-only">Más vendidos</h1>

        <nav aria-label="Ruta de navegación">
          <ol className="flex flex-wrap items-center gap-2 text-sm text-plum">
            <li>
              <Link to="/home" className="hover:text-wine hover:underline">
                Inicio
              </Link>
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="uppercase">
                Más vendidos
              </span>
            </li>
          </ol>
        </nav>

        <div className="mt-6">
          {!cargando && !error && productos.length > 0 && (
            <p className="mb-4 text-xs text-mauve" role="status">
              {productos.length}{" "}
              {productos.length === 1 ? "producto" : "productos"} en el ranking
            </p>
          )}

          <EstadoCatalogo
            cargando={cargando}
            error={error}
            vacio={productos.length === 0}
            mensajeCargando="Cargando los más vendidos…"
            mensajeVacio="Todavía no hay productos para mostrar."
            onReintentar={recargar}
          >
            <ul className="grid grid-cols-2 gap-x-5 gap-y-8 md:grid-cols-3 xl:grid-cols-4 xl:gap-x-6">
              {productos.map((producto, posicion) => (
                <CatalogoCard
                  key={producto.id}
                  product={aTarjeta(producto)}
                  indice={posicion}
                />
              ))}
            </ul>
          </EstadoCatalogo>
        </div>

        <div className="mt-14 text-center">
          <Link
            to="/productos"
            className="inline-flex items-center justify-center border border-plum px-9 py-3 text-[12px] font-semibold uppercase tracking-[0.2em] text-plum transition-colors hover:bg-plum hover:text-white"
          >
            Ver toda la colección
          </Link>
        </div>
      </section>
    </div>
  );
}
