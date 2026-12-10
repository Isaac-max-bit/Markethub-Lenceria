import { useEffect, useMemo, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import CartDrawer from "../components/CartDrawer";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { obtenerDescuentosPublicos } from "../api/descuentos";
import { formatoPrecio } from "../api/catalogo";
import { useReducirMovimiento } from "../hooks/useReducirMovimiento";

const ANUNCIOS_BASE = [
  "Envío gratis en prendas sin descuento",
  "Pago contraentrega disponible",
];

const mensajeDeDescuento = (descuento) => {
  const valor =
    descuento.tipo === "porcentaje"
      ? `${Number(descuento.valor)}%`
      : formatoPrecio.format(Number(descuento.valor));

  return `${valor} de descuento con el código ${descuento.codigo}`;
};

export default function MainLayout() {
  const { pathname } = useLocation();
  const [descuentos, setDescuentos] = useState([]);
  const [indice, setIndice] = useState(0);
  const [encima, setEncima] = useState(false);
  const reducirMovimiento = useReducirMovimiento();
  const mainRef = useRef(null);
  const rutaAnterior = useRef(pathname);

  // Tras navegar, el foco pasa al contenido para que lectores de pantalla y
  // teclado sepan que la página cambió.
  useEffect(() => {
    if (rutaAnterior.current === pathname) return;
    rutaAnterior.current = pathname;
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  useEffect(() => {
    let vigente = true;

    obtenerDescuentosPublicos()
      .then((lista) => {
        if (vigente) setDescuentos(Array.isArray(lista) ? lista : []);
      })
      .catch(() => {
        // La barra sigue funcionando con los anuncios base.
      });

    return () => {
      vigente = false;
    };
  }, []);

  const mensajes = useMemo(() => {
    const promos = descuentos.map(mensajeDeDescuento);
    return [...promos, ...ANUNCIOS_BASE];
  }, [descuentos]);

  useEffect(() => {
    // Los anuncios rotan solos: se detienen al pasar el mouse o enfocar la barra, y no rotan si se pidió reducir el movimiento.
    if (mensajes.length <= 1 || encima || reducirMovimiento) {
      return undefined;
    }

    const intervalo = setInterval(() => {
      setIndice((actual) => (actual + 1) % mensajes.length);
    }, 5000);

    return () => clearInterval(intervalo);
  }, [mensajes.length, encima, reducirMovimiento]);

  const mensaje = mensajes[indice % mensajes.length];

  return (
    <div className="min-h-screen bg-white font-body text-plum">
      <a
        href="#contenido"
        className="sr-only z-[70] bg-white px-4 py-2 text-sm font-semibold text-wine focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Saltar al contenido
      </a>

      <section
        aria-label="Anuncios de la tienda"
        onMouseEnter={() => setEncima(true)}
        onMouseLeave={() => setEncima(false)}
        onFocus={() => setEncima(true)}
        onBlur={() => setEncima(false)}
        className="relative flex h-9 items-center justify-center overflow-hidden bg-dusty-rose px-4"
      >
        <p
          key={mensaje}
          className="anuncio-entrar font-body text-center text-[10px] font-medium uppercase leading-none tracking-[0.26em] text-[#fdf2ee] md:text-[11px] md:tracking-[0.32em]"
        >
          {mensaje}
        </p>
      </section>

      <Navbar />

      <main
        id="contenido"
        ref={mainRef}
        tabIndex={-1}
        key={pathname}
        className="pagina-entrar outline-none"
      >
        <Outlet />
      </main>

      <Footer />

      <CartDrawer />
    </div>
  );
}
