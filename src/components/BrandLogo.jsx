import logo from "../assets/logo.svg";
import logoCrudo from "../assets/logo.svg?raw";

// Tonos del logo. El SVG original es rosa; para fondos oscuros o claros
// se recolorea con filtros para no perder el contraste.
const TONOS = {
  brand: "",
  light: "brightness-0 invert",
  dark: "brightness-0",
};

// Trazo del logo, para poder dibujar solo una parte con su propio viewBox.
const TRAZO_LOGO = logoCrudo.match(/ d="([^"]+)"/)?.[1] ?? "";
const FIN_L = TRAZO_LOGO.indexOf("Z");
// Solo la "L" inicial de "Lujo" (primer subpath cerrado del SVG).
const TRAZO_L = FIN_L > 0 ? TRAZO_LOGO.slice(0, FIN_L + 1) : TRAZO_LOGO;

/**
 * Solo la "L" inicial del logotipo, recortada del SVG original.
 * Se usa como avatar en el panel administrativo.
 */
export function BrandInicial({ className = "h-8 w-8" }) {
  return (
    <svg
      viewBox="-95 -768 690 768"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path d={TRAZO_L} fill="currentColor" />
    </svg>
  );
}

/**
 * Logo oficial de Lujo Rosado.
 * El tamaño se controla con clases de altura, por ejemplo `h-8`.
 */
export default function BrandLogo({
  tono = "brand",
  className = "h-8",
  alt = "Lujo Rosado",
}) {
  return (
    <img
      src={logo}
      alt={alt}
      draggable="false"
      className={`w-auto select-none ${TONOS[tono] ?? TONOS.brand} ${className}`}
    />
  );
}
