import { useAparecer } from "../hooks/useAparecer";

// Envuelve contenido que aparece suavemente al entrar en pantalla.
// `retraso` (ms) permite escalonar elementos hermanos.
export default function Aparecer({
  as: Etiqueta = "div",
  retraso = 0,
  className = "",
  style,
  children,
  ...resto
}) {
  const [ref, visible] = useAparecer();

  return (
    <Etiqueta
      ref={ref}
      style={{ ...style, "--retraso": `${retraso}ms` }}
      className={`aparecer ${visible ? "aparecer-visible" : ""} ${className}`}
      {...resto}
    >
      {children}
    </Etiqueta>
  );
}
