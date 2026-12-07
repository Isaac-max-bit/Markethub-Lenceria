import { useEffect, useMemo, useState } from "react";
import { Outlet } from "react-router-dom";
import CartDrawer from "../components/CartDrawer";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { obtenerDescuentosPublicos } from "../api/descuentos";
import { formatoPrecio } from "../api/catalogo";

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
  const [descuentos, setDescuentos] = useState([]);
  const [indice, setIndice] = useState(0);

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
    if (mensajes.length <= 1) return undefined;

    const intervalo = setInterval(() => {
      setIndice((actual) => (actual + 1) % mensajes.length);
    }, 5000);

    return () => clearInterval(intervalo);
  }, [mensajes.length]);

  const mensaje = mensajes[indice % mensajes.length];

  return (
    <div className="min-h-screen bg-white font-body text-plum">
      <div className="flex h-8 items-center justify-center overflow-hidden bg-petal px-4">
        <p
          key={mensaje}
          className="anuncio-entrar font-body text-center text-[11px] font-semibold uppercase leading-none tracking-[0.18em] text-wine md:text-[12px] md:tracking-[0.24em]"
        >
          {mensaje}
        </p>
      </div>

      <Navbar />

      <main>
        <Outlet />
      </main>

      <Footer />

      <CartDrawer />
    </div>
  );
}
