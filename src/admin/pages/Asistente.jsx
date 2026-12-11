import { Navigate } from "react-router-dom";
import { useSesion } from "../../hooks/useSesion";
import ChatAsistente from "../components/ChatAsistente";

// Página propia del asistente de tu negocio. Solo para administradores: el
// backend también lo exige, esto evita mostrar una pantalla que no funcionaría.
export default function Asistente() {
  const usuario = useSesion();
  const esAdmin = String(usuario?.rol || "").toLowerCase() === "admin";

  if (!esAdmin) return <Navigate to="/admin" replace />;

  return (
    <section className="space-y-5">
      <h1 className="font-display text-[28px] font-semibold text-ink">
        Asistente de tu negocio
      </h1>

      <ChatAsistente />
    </section>
  );
}
