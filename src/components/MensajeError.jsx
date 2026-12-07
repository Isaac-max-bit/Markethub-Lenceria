import { AlertCircle } from "lucide-react";

// Mensaje de error para el usuario: rojo, con ícono (para no depender solo
// del color) y anunciado por lectores de pantalla (role="alert").
export default function MensajeError({
  children,
  className = "",
  centrado = false,
}) {
  return (
    <p
      role="alert"
      className={`flex items-start gap-1.5 text-sm font-medium text-error ${
        centrado ? "justify-center text-center" : ""
      } ${className}`}
    >
      <AlertCircle
        size={16}
        strokeWidth={2}
        aria-hidden="true"
        className="mt-0.5 shrink-0"
      />
      <span>{children}</span>
    </p>
  );
}
