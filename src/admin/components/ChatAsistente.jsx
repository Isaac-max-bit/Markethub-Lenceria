import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Bot, Check, Copy, ExternalLink, Send, X } from "lucide-react";
import { APIError } from "../../api/client";
import {
  consultarAsistente,
  consultarAsistenteStream,
  obtenerCuotaAsistente,
  responderCompetidor,
} from "../../api/asistente";

// Accesos rápidos: cada uno envía una consulta predefinida con su modo.
const ACCESOS = [
  {
    modo: "mercado",
    texto: "Cómo va el mercado",
    mensaje:
      "¿Cómo está el mercado de lencería en Colombia y qué significa para mi tienda?",
  },
  {
    modo: "competencia",
    texto: "Mis competidores",
    mensaje:
      "¿Quiénes son mis principales competidores en Colombia y en qué me parezco o me diferencio de ellos?",
  },
  {
    modo: "estrategia",
    texto: "Ideas para vender más",
    mensaje:
      "¿Qué puedo hacer para vender más? Dame ideas según mis ventas y lo que pasa en el mercado.",
  },
  {
    modo: "inventario",
    texto: "Qué pedir y qué no se vende",
    mensaje:
      "¿Qué productos debería volver a pedir pronto y cuáles llevan tiempo sin venderse?",
  },
  {
    modo: "contenido",
    texto: "Escribir una publicación",
    mensaje:
      "Ayúdame a escribir una publicación para redes sociales de uno de mis productos.",
  },
];

const fechaConsulta = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Bogota",
});

const fechaCorta = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "medium",
  timeZone: "America/Bogota",
});

const formatearFecha = (valor) => {
  if (!valor) return "";
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? "" : fechaConsulta.format(fecha);
};

const formatearFechaCorta = (valor) => {
  if (!valor) return "";

  // Las fechas sin hora ("2026-12-01") son días de calendario, no instantes
  // UTC. Se anclan al mediodía para que Bogotá no las muestre un día antes.
  const texto = String(valor);
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    const [anio, mes, dia] = texto.split("-").map(Number);
    const fecha = new Date(Date.UTC(anio, mes - 1, dia, 12));
    return Number.isNaN(fecha.getTime()) ? "" : fechaCorta.format(fecha);
  }

  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? "" : fechaCorta.format(fecha);
};

// Solo se muestran enlaces http(s); nunca javascript: ni datos incrustados.
const esEnlaceSeguro = (url) => /^https?:\/\//i.test(String(url ?? ""));

let contadorId = 0;
const nuevoId = () => `m-${Date.now()}-${++contadorId}`;

// Convierte el error en un mensaje legible para el administrador.
const mensajeDeError = (error) => {
  if (error instanceof APIError) {
    if (error.estado === 429) {
      return {
        tipo: "limite",
        texto:
          error.datos?.mensaje ||
          "Llegaste al límite de consultas por ahora. Espera un momento antes de volver a intentar, o revisa la cuota del día.",
      };
    }
    if (error.estado === 0) {
      return {
        tipo: "conexion",
        texto:
          "No se pudo conectar con el asistente. Verifica que el backend esté encendido.",
      };
    }
    if (error.estado === 502 || error.estado === 503) {
      return {
        tipo: "general",
        texto:
          error.datos?.mensaje ||
          "El modelo no está disponible en este momento. Intenta de nuevo en unos minutos.",
      };
    }
    return { tipo: "general", texto: error.message };
  }
  return {
    tipo: "general",
    texto: "Ocurrió un error inesperado. Intenta de nuevo.",
  };
};

// ---------- Formato de respuestas (sin HTML crudo: React escapa el texto) ----------

// Negritas, enlaces en markdown y URLs sueltas.
function inline(texto) {
  const partes = String(texto).split(
    /(\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s)<>]+)/g,
  );

  return partes.map((parte, indice) => {
    const negrita =
      parte.match(/^\*\*([^*]+)\*\*$/) || parte.match(/^\*([^*\n]+)\*$/);
    if (negrita) {
      return (
        <strong key={indice} className="font-semibold">
          {negrita[1]}
        </strong>
      );
    }

    const enlaceMarkdown = parte.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (enlaceMarkdown) {
      return (
        <a
          key={indice}
          href={enlaceMarkdown[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all text-accent underline underline-offset-2"
        >
          {enlaceMarkdown[1]}
        </a>
      );
    }

    if (/^https?:\/\//.test(parte)) {
      return (
        <a
          key={indice}
          href={parte}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all text-accent underline underline-offset-2"
        >
          {parte}
        </a>
      );
    }

    return <span key={indice}>{parte}</span>;
  });
}

// Agrupa el texto en títulos, listas, tablas y párrafos.
function parsearBloques(texto) {
  const lineas = String(texto ?? "").split("\n");
  const bloques = [];
  let i = 0;

  while (i < lineas.length) {
    const linea = lineas[i].trim();

    if (!linea) {
      i += 1;
      continue;
    }

    if (linea.startsWith("|")) {
      const filas = [];
      while (i < lineas.length && lineas[i].trim().startsWith("|")) {
        filas.push(lineas[i].trim());
        i += 1;
      }

      // Se descarta la fila separadora (|---|---|).
      const celdas = filas
        .filter((fila) => !/^\|?\s*:?-{2,}/.test(fila))
        .map((fila) =>
          fila
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map((celda) => celda.trim()),
        );

      if (celdas.length > 0) bloques.push({ tipo: "tabla", filas: celdas });
      continue;
    }

    const inicioLista = linea.match(/^([-*•]|\d+[.)])\s+/);
    if (inicioLista) {
      const ordenada = /^\d/.test(inicioLista[1]);
      const items = [];

      while (i < lineas.length) {
        const coincidencia = lineas[i].trim().match(/^([-*•]|\d+[.)])\s+(.*)$/);
        if (!coincidencia) break;
        items.push(coincidencia[2]);
        i += 1;
      }

      bloques.push({ tipo: ordenada ? "ol" : "ul", items });
      continue;
    }

    if (/^#{1,6}\s/.test(linea)) {
      bloques.push({ tipo: "titulo", texto: linea.replace(/^#{1,6}\s+/, "") });
      i += 1;
      continue;
    }

    bloques.push({ tipo: "parrafo", texto: linea });
    i += 1;
  }

  return bloques;
}

function Formato({ texto }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-ink">
      {parsearBloques(texto).map((bloque, indice) => {
        if (bloque.tipo === "tabla") {
          const [encabezado, ...cuerpo] = bloque.filas;
          return (
            <div key={indice} className="overflow-x-auto">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-border text-left text-muted">
                    {encabezado.map((celda, j) => (
                      <th key={j} className="py-2 pr-3 font-medium">
                        {inline(celda)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cuerpo.map((fila, r) => (
                    <tr key={r} className="border-b border-border last:border-0">
                      {fila.map((celda, j) => (
                        <td key={j} className="py-2 pr-3 align-top">
                          {inline(celda)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (bloque.tipo === "ul" || bloque.tipo === "ol") {
          const Lista = bloque.tipo === "ul" ? "ul" : "ol";
          return (
            <Lista
              key={indice}
              className={`space-y-1 pl-5 ${
                bloque.tipo === "ul" ? "list-disc" : "list-decimal"
              }`}
            >
              {bloque.items.map((item, j) => (
                <li key={j}>{inline(item)}</li>
              ))}
            </Lista>
          );
        }

        if (bloque.tipo === "titulo") {
          return (
            <p key={indice} className="font-display text-base font-semibold">
              {inline(bloque.texto)}
            </p>
          );
        }

        return <p key={indice}>{inline(bloque.texto)}</p>;
      })}
    </div>
  );
}

// ---------- Componente principal ----------

export default function ChatAsistente() {
  const [mensajes, setMensajes] = useState([]);
  const [entrada, setEntrada] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);
  const [cuota, setCuota] = useState(null);
  const [copiadoId, setCopiadoId] = useState(null);
  const [accionEnCurso, setAccionEnCurso] = useState(null);
  const [borrador, setBorrador] = useState(null);
  const parcialRef = useRef("");
  const finRef = useRef(null);

  // La cuota es informativa: si falla, el chat sigue funcionando.
  const refrescarCuota = useCallback(async ({ signal } = {}) => {
    try {
      const datos = await obtenerCuotaAsistente({ signal });
      setCuota(datos);
      return datos;
    } catch {
      // Sin cuota visible; no se bloquea el chat.
      return null;
    }
  }, []);

  useEffect(() => {
    const controlador = new AbortController();
    (async () => {
      await refrescarCuota({ signal: controlador.signal });
    })();
    return () => controlador.abort();
  }, [refrescarCuota]);

  // Al volver a la pestaña se consulta de nuevo: la cuota pudo renovarse.
  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === "visible") refrescarCuota();
    };

    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [refrescarCuota]);

  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [mensajes.length, enviando]);

  useEffect(() => {
    if (borrador?.texto) {
      finRef.current?.scrollIntoView({ behavior: "auto", block: "nearest" });
    }
  }, [borrador?.texto]);

  const sinCuota =
    cuota !== null &&
    cuota.restantes != null &&
    Number(cuota.restantes) <= 0;

  // Mientras la cuota esté agotada se revisa cada minuto; si OpenRouter la
  // renueva, el chat se habilita sin recargar la página.
  useEffect(() => {
    if (!sinCuota) return undefined;

    const intervalo = setInterval(() => refrescarCuota(), 60000);
    return () => clearInterval(intervalo);
  }, [sinCuota, refrescarCuota]);

  const enviar = async (modo, textoEnviado) => {
    const mensaje = textoEnviado.trim();
    if (!mensaje || enviando || sinCuota) return;

    // Historial corto: últimos 6 mensajes correctos.
    const historial = mensajes
      .filter((m) => !m.error)
      .slice(-6)
      .map((m) => ({ rol: m.rol, texto: m.texto }));

    setMensajes((actuales) => [
      ...actuales,
      { id: nuevoId(), rol: "usuario", texto: mensaje, modo },
    ]);
    setEntrada("");
    setEnviando(true);
    setError(null);
    setBorrador({ texto: "", estado: "Consultando datos y redactando…" });
    parcialRef.current = "";

    try {
      let datos;

      try {
        datos = await consultarAsistenteStream({
          modo,
          mensaje,
          historial,
          onDelta: (texto) => {
            parcialRef.current += texto;
            setBorrador((actual) => ({
              texto: (actual?.texto ?? "") + texto,
              estado: "",
            }));
          },
          onReset: () => {
            parcialRef.current = "";
            setBorrador((actual) => ({
              texto: "",
              estado: actual?.estado ?? "Consultando datos…",
            }));
          },
          onEstado: (estado) =>
            setBorrador((actual) => ({
              texto: actual?.texto ?? "",
              estado:
                estado?.estado === "herramientas"
                  ? "Consultando datos de tu tienda…"
                  : (actual?.estado ?? "Consultando datos…"),
            })),
        });
      } catch (falloStream) {
        // Compatibilidad: si el backend todavía no tiene /chat/stream, se usa
        // el chat normal sin perder la pregunta.
        if (
          falloStream instanceof APIError &&
          (falloStream.estado === 404 || falloStream.estado === 405)
        ) {
          datos = await consultarAsistente({ modo, mensaje, historial });
        } else {
          throw falloStream;
        }
      }

      setMensajes((actuales) => [
        ...actuales,
        {
          id: nuevoId(),
          rol: "asistente",
          texto: datos?.respuesta ?? "",
          fuentes: Array.isArray(datos?.fuentes) ? datos.fuentes : [],
          consultadoEn: datos?.consultadoEn ?? null,
          competidores: (Array.isArray(datos?.competidores)
            ? datos.competidores
            : []
          ).map((competidor) => ({ ...competidor, estado: "pendiente" })),
        },
      ]);
      setBorrador(null);
      parcialRef.current = "";

      if (datos?.cuota) setCuota(datos.cuota);
    } catch (fallo) {
      const parcial = parcialRef.current.trim();

      // Si el corte ocurrió después de mostrar texto, se conserva lo recibido.
      if (parcial) {
        setMensajes((actuales) => [
          ...actuales,
          {
            id: nuevoId(),
            rol: "asistente",
            texto: parcial,
            fuentes: [],
            consultadoEn: null,
            competidores: [],
          },
        ]);
      }

      setError(mensajeDeError(fallo));

      // Tras un 429 se refresca la cuota para mostrar el límite real.
      if (fallo instanceof APIError && fallo.estado === 429) {
        obtenerCuotaAsistente()
          .then(setCuota)
          .catch(() => {});
      }
    } finally {
      setBorrador(null);
      parcialRef.current = "";
      setEnviando(false);
    }
  };

  const copiar = async (id, texto) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiadoId(id);
      setTimeout(() => setCopiadoId(null), 2000);
    } catch {
      setError({
        tipo: "general",
        texto: "No se pudo copiar. Selecciona el texto y cópialo manualmente.",
      });
    }
  };

  const actualizarCompetidor = (idMensaje, indice, cambios) =>
    setMensajes((actuales) =>
      actuales.map((mensaje) =>
        mensaje.id !== idMensaje
          ? mensaje
          : {
              ...mensaje,
              competidores: mensaje.competidores.map((competidor, i) =>
                i === indice ? { ...competidor, ...cambios } : competidor,
              ),
            },
      ),
    );

  const decidirCompetidor = async (idMensaje, indice, competidor, accion) => {
    const clave = `${idMensaje}-${indice}`;
    setAccionEnCurso(clave);
    actualizarCompetidor(idMensaje, indice, { errorAccion: null });

    try {
      await responderCompetidor(
        { nombre: competidor.nombre, url: competidor.url },
        accion,
      );
      actualizarCompetidor(idMensaje, indice, {
        estado: accion === "aprobar" ? "aprobado" : "descartado",
      });
    } catch (fallo) {
      actualizarCompetidor(idMensaje, indice, {
        errorAccion: mensajeDeError(fallo).texto,
      });
    } finally {
      setAccionEnCurso(null);
    }
  };

  const onSubmit = (evento) => {
    evento.preventDefault();
    enviar("general", entrada);
  };

  return (
    <section
      aria-labelledby="titulo-asistente"
      className="space-y-4 rounded-lg border border-border bg-card p-6"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Bot size={20} strokeWidth={1.7} className="text-dusty-rose" aria-hidden="true" />
          <h2 id="titulo-asistente" className="font-display text-lg font-semibold text-ink">
            Asistente de negocios
          </h2>
        </div>
        {cuota &&
          cuota.restantes != null &&
          Number.isFinite(Number(cuota.restantes)) &&
          (sinCuota ? (
            <button
              type="button"
              onClick={() => refrescarCuota()}
              className="text-[13px] text-muted underline underline-offset-2 transition-colors hover:text-ink"
            >
              Cuota agotada · comprobar de nuevo
            </button>
          ) : (
            <span className="text-[13px] text-muted">
              Consultas restantes hoy: {cuota.restantes}
              {cuota.limite ? ` de ${cuota.limite}` : ""}
            </span>
          ))}
      </header>

      <div className="flex flex-wrap gap-2">
        {ACCESOS.map((acceso) => (
          <button
            key={acceso.modo}
            type="button"
            disabled={enviando || sinCuota}
            onClick={() => enviar(acceso.modo, acceso.mensaje)}
            className="border border-border bg-page px-3.5 py-2 text-[13px] font-medium text-ink transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            {acceso.texto}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm font-medium ${
            error.tipo === "limite"
              ? "border-champagne bg-champagne/25 text-ink"
              : "border-error-borde bg-error-bg text-error"
          }`}
        >
          <AlertCircle size={18} strokeWidth={1.8} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span className="flex-1">{error.texto}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Cerrar aviso"
            className="text-muted hover:text-ink"
          >
            <X size={16} strokeWidth={1.8} />
          </button>
        </div>
      )}

      {sinCuota && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
          <span>
            Se agotó la cuota gratuita de hoy. Se renueva mañana y la página la
            comprueba sola, sin recargar.
          </span>
          <button
            type="button"
            onClick={() => refrescarCuota()}
            className="font-medium text-accent underline underline-offset-2 hover:text-wine"
          >
            Comprobar ahora
          </button>
        </p>
      )}

      <div
        aria-live="polite"
        className="max-h-[460px] space-y-4 overflow-y-auto pr-1"
      >
        {mensajes.length === 0 && !enviando && (
          <article className="space-y-3 border-l-2 border-dusty-rose pl-4 text-sm leading-relaxed text-ink">
            <p>
              Hola, soy el asistente de negocios de tu tienda. Puedes
              preguntarme con tus propias palabras, sin necesidad de saber de
              negocios. Por ejemplo, puedes preguntarme acerca de:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Qué conviene volver a pedir y qué productos no se están moviendo.</li>
              <li>Cómo van tus ventas y cuánto te queda de ganancia.</li>
              <li>Cómo está el mercado de lencería en Colombia y quiénes son tu competencia.</li>
              <li>Ideas para vender más: promociones, campañas y productos nuevos.</li>
              <li>Textos listos para tus redes sociales y para WhatsApp.</li>
            </ul>
            <p>Escribe tu pregunta abajo o elige una de las opciones de arriba. ¿Por dónde empezamos?</p>
          </article>
        )}

        {mensajes.map((mensaje) =>
          mensaje.rol === "usuario" ? (
            <div key={mensaje.id} className="flex justify-end">
              <p className="max-w-[85%] whitespace-pre-wrap bg-page px-4 py-2.5 text-sm text-ink">
                {mensaje.texto}
              </p>
            </div>
          ) : (
            <article key={mensaje.id} className="space-y-4 border-l-2 border-dusty-rose pl-4">
              <Formato texto={mensaje.texto} />

              {mensaje.competidores.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[13px] uppercase tracking-[0.14em] text-muted">
                    Competidores propuestos
                  </p>
                  <ul className="space-y-2">
                    {mensaje.competidores.map((competidor, indice) => {
                      const clave = `${mensaje.id}-${indice}`;
                      const ocupado = accionEnCurso === clave;

                      return (
                        <li
                          key={clave}
                          className="flex flex-wrap items-center justify-between gap-2 border border-border bg-page px-3 py-2.5"
                        >
                          <div className="min-w-0 text-sm">
                            <span className="text-ink">{competidor.nombre}</span>
                            {esEnlaceSeguro(competidor.url) && (
                              <a
                                href={competidor.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ml-2 inline-flex items-center gap-1 text-[13px] text-accent underline underline-offset-2"
                              >
                                Sitio <ExternalLink size={12} aria-hidden="true" />
                              </a>
                            )}
                            {competidor.errorAccion && (
                              <p className="mt-1 text-[13px] text-error">{competidor.errorAccion}</p>
                            )}
                          </div>

                          {competidor.estado === "pendiente" ? (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={ocupado}
                                onClick={() =>
                                  decidirCompetidor(mensaje.id, indice, competidor, "aprobar")
                                }
                                className="bg-solid px-3 py-1.5 text-[13px] text-silk disabled:opacity-50"
                              >
                                Aprobar
                              </button>
                              <button
                                type="button"
                                disabled={ocupado}
                                onClick={() =>
                                  decidirCompetidor(mensaje.id, indice, competidor, "descartar")
                                }
                                className="border border-border px-3 py-1.5 text-[13px] text-muted hover:text-ink disabled:opacity-50"
                              >
                                Descartar
                              </button>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-[13px] uppercase tracking-[0.12em] text-muted">
                              {competidor.estado === "aprobado" && (
                                <Check size={14} aria-hidden="true" />
                              )}
                              {competidor.estado}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {mensaje.fuentes.length > 0 && (
                <div className="space-y-1">
                  <p className="text-[13px] uppercase tracking-[0.14em] text-muted">Dónde lo encontré</p>
                  <ul className="space-y-1 text-[13px]">
                    {mensaje.fuentes.map((fuente, indice) => (
                      <li key={indice}>
                        {esEnlaceSeguro(fuente.url) ? (
                          <a
                            href={fuente.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="break-all text-accent underline underline-offset-2"
                          >
                            {fuente.titulo || fuente.url}
                          </a>
                        ) : (
                          <span className="text-muted">{fuente.titulo}</span>
                        )}
                        {formatearFechaCorta(fuente.fecha) && (
                          <span className="ml-2 text-muted">
                            · {formatearFechaCorta(fuente.fecha)}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <footer className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
                {mensaje.consultadoEn ? (
                  <span>Consultado el {formatearFecha(mensaje.consultadoEn)}</span>
                ) : (
                  <span aria-hidden="true" />
                )}
                <button
                  type="button"
                  onClick={() => copiar(mensaje.id, mensaje.texto)}
                  className="inline-flex items-center gap-1.5 hover:text-ink"
                >
                  {copiadoId === mensaje.id ? (
                    <>
                      <Check size={14} aria-hidden="true" /> Copiado
                    </>
                  ) : (
                    <>
                      <Copy size={14} aria-hidden="true" /> Copiar
                    </>
                  )}
                </button>
              </footer>
            </article>
          ),
        )}

        {borrador?.texto && (
          <article className="space-y-4 border-l-2 border-dusty-rose pl-4">
            <Formato texto={borrador.texto} />
            <p className="text-[13px] text-muted">Escribiendo…</p>
          </article>
        )}

        {enviando && !borrador?.texto && (
          <p className="animate-pulse text-sm text-muted">
            {borrador?.estado || "Consultando datos y redactando la respuesta…"}
          </p>
        )}
        <div ref={finRef} />
      </div>

      <form onSubmit={onSubmit} className="flex gap-2">
        <input
          type="text"
          value={entrada}
          onChange={(evento) => setEntrada(evento.target.value)}
          disabled={enviando || sinCuota}
          placeholder="Pregúntame lo que quieras sobre tu tienda…"
          aria-label="Pregunta para el asistente"
          maxLength={1000}
          className="h-11 min-w-0 flex-1 border border-border bg-page px-3 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-accent disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={enviando || sinCuota || !entrada.trim()}
          className="inline-flex h-11 items-center gap-2 bg-solid px-4 text-sm font-medium text-silk disabled:opacity-50"
        >
          <Send size={16} aria-hidden="true" />
          Enviar
        </button>
      </form>
    </section>
  );
}