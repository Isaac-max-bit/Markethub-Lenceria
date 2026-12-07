import { Navigate, Outlet, useLocation } from "react-router-dom";
import { obtenerToken } from "../api/sesion";
import { useSesion } from "../hooks/useSesion";

// Protege /pago: para completar un pedido siempre se necesita una cuenta.
// Si no hay sesión, se envía al registro conservando el destino y el
// carrito de invitado (que se fusiona al iniciar sesión).
export default function RutaCuenta() {
  const usuario = useSesion();
  const ubicacion = useLocation();

  if (!usuario || !obtenerToken()) {
    return (
      <Navigate
        to="/registro"
        replace
        state={{ desde: ubicacion.pathname, motivo: "checkout" }}
      />
    );
  }

  return <Outlet />;
}
