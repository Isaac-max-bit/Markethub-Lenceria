import { useEffect, useRef, useState } from "react";

// Devuelve [ref, visible]. `visible` pasa a true la primera vez que el
// elemento entra en pantalla; sirve para animar su aparición al hacer scroll.
// Sin IntersectionObserver (navegadores muy viejos) se muestra de inmediato.
export function useAparecer() {
  const ref = useRef(null);
  const [visto, setVisto] = useState(false);
  const sinObservador = typeof IntersectionObserver === "undefined";

  useEffect(() => {
    const elemento = ref.current;
    if (!elemento || sinObservador) return undefined;

    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting) {
          setVisto(true);
          observador.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
    );

    observador.observe(elemento);
    return () => observador.disconnect();
  }, [sinObservador]);

  return [ref, visto || sinObservador];
}
