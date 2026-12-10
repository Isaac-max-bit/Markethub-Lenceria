import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useReducirMovimiento } from "../hooks/useReducirMovimiento";

export default function HeroCarousel({ slides, interval = 6500 }) {
  const [current, setCurrent] = useState(0);
  const [encima, setEncima] = useState(false);
  const reducirMovimiento = useReducirMovimiento();

  // Avanza solo, salvo que la persona tenga el mouse o el foco
  // sobre el carrusel, o haya pedido reducir el movimiento (WCAG 2.2.2).
  const automatico =
    slides.length > 1 && !encima && !reducirMovimiento;

  const goTo = (index) => {
    setCurrent((index + slides.length) % slides.length);
  };

  useEffect(() => {
    if (!automatico) return;

    const timer = setTimeout(() => {
      setCurrent((i) => (i + 1) % slides.length);
    }, interval);

    return () => clearTimeout(timer);
  }, [current, slides.length, interval, automatico]);

  if (!slides.length) return null;

  return (
    <section
      aria-roledescription="carrusel"
      aria-label="Colecciones destacadas"
      onMouseEnter={() => setEncima(true)}
      onMouseLeave={() => setEncima(false)}
      onFocus={() => setEncima(true)}
      onBlur={() => setEncima(false)}
      className="group relative w-full overflow-hidden bg-silk"
    >
      <ul
        aria-live={automatico ? "off" : "polite"}
        className="flex w-full transition-transform duration-700 ease-out motion-reduce:transition-none"
        style={{ transform: `translateX(-${current * 100}%)` }}
      >
        {slides.map((slide, index) => (
          <li
            key={slide.id}
            className="w-full min-w-0 shrink-0"
            aria-hidden={index !== current}
          >
            <Link
              to={slide.to}
              tabIndex={index === current ? 0 : -1}
              className="relative block w-full aspect-[32/19] md:aspect-[96/37]"
            >
              <picture className="absolute inset-0 block h-full w-full">
                <source media="(min-width: 768px)" srcSet={slide.image} />

                <img
                  src={slide.mobileImage}
                  alt={slide.alt}
                  loading={index === 0 ? "eager" : "lazy"}
                  style={{ objectPosition: slide.position ?? "center" }}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </picture>

              {/* Overlay suave: unifica las fotos y da más contraste al texto. */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-plum/40 via-plum/5 to-plum/10"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 shadow-[inset_0_0_140px_rgba(62,26,38,0.28)]"
              />
            </Link>
          </li>
        ))}
      </ul>

      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => goTo(current - 1)}
            aria-label="Imagen anterior"
            className="absolute left-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center bg-white/80 text-2xl text-plum opacity-0 transition-all duration-300 hover:bg-white focus-visible:opacity-100 group-hover:opacity-100"
          >
            ‹
          </button>

          <button
            type="button"
            onClick={() => goTo(current + 1)}
            aria-label="Imagen siguiente"
            className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center bg-white/80 text-2xl text-plum opacity-0 transition-all duration-300 hover:bg-white focus-visible:opacity-100 group-hover:opacity-100"
          >
            ›
          </button>

          <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1">
            {slides.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => goTo(index)}
                aria-label={`Ir a la imagen ${index + 1}`}
                aria-current={index === current}
                className="group/punto flex h-6 w-10 items-center justify-center"
              >
                <span
                  aria-hidden="true"
                  className={`block h-[3px] w-8 transition-colors ${
                    index === current
                      ? "bg-white"
                      : "bg-white/50 group-hover/punto:bg-white/80"
                  }`}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
