// Cliente HTTP centralizado para hablar con el backend de Express.
// La URL se configura en el archivo .env del front:
//   VITE_API_URL=http://localhost:3000
import { obtenerToken } from "./sesion";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:3000"
).replace(/\/+$/, "");

// Clase para manejar errores HTTP
export class APIError extends Error {
  constructor(mensaje, estado, datos) {
    super(mensaje);
    this.name = "APIError";
    this.estado = estado;
    this.datos = datos;
  }
}

// Convertir la respuesta a JSON (o texto si no es JSON).
const parsear = (texto) => {
  if (!texto) return null;

  try {
    return JSON.parse(texto);
  } catch {
    return texto;
  }
};

// Cliente HTTP principal
export async function api(
  ruta,
  { method = "GET", body, signal, headers = {}, auth = true } = {},
) {
  const token = auth ? obtenerToken() : null;

  const esFormData =
    typeof FormData !== "undefined" && body instanceof FormData;

  const cabeceras = { ...headers };

  if (body !== undefined && !esFormData) {
    cabeceras["Content-Type"] = "application/json";
  }

  // Enviar el JWT al backend en las rutas privadas.
  if (token) {
    cabeceras.Authorization = `Bearer ${token}`;
  }

  let respuesta;

  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      method,
      headers: cabeceras,
      body:
        body === undefined
          ? undefined
          : esFormData
            ? body
            : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw error;
    }

    throw new APIError(
      "No se pudo conectar con el servidor. Verifica que el backend esté encendido.",
      0,
      null,
    );
  }

  const datos = parsear(await respuesta.text());

  if (!respuesta.ok) {
    const mensaje =
      (datos &&
        typeof datos === "object" &&
        (datos.error || datos.mensaje)) ||
      `Error ${respuesta.status} al llamar a la API`;

    throw new APIError(mensaje, respuesta.status, datos);
  }

  return datos;
}

// Cliente para respuestas en streaming (SSE) con el mismo JWT.
// onEvento recibe (nombreDelEvento, datosYaParseados).
export async function apiStream(
  ruta,
  { method = "POST", body, signal, onEvento } = {},
) {
  const token = obtenerToken();
  const cabeceras = {};

  if (body !== undefined) cabeceras["Content-Type"] = "application/json";
  if (token) cabeceras.Authorization = `Bearer ${token}`;

  let respuesta;

  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      method,
      headers: cabeceras,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;

    throw new APIError(
      "No se pudo conectar con el servidor. Verifica que el backend esté encendido.",
      0,
      null,
    );
  }

  if (!respuesta.ok) {
    const datos = parsear(await respuesta.text());
    const mensaje =
      (datos &&
        typeof datos === "object" &&
        (datos.error || datos.mensaje)) ||
      `Error ${respuesta.status} al llamar a la API`;

    throw new APIError(mensaje, respuesta.status, datos);
  }

  if (!respuesta.body) {
    throw new APIError("El servidor no devolvió una respuesta en streaming.", 0, null);
  }

  const lector = respuesta.body.getReader();
  const decodificador = new TextDecoder();
  let buffer = "";

  const despachar = (bloque) => {
    let evento = "message";
    const datos = [];

    for (const linea of bloque.split("\n")) {
      if (linea.startsWith("event:")) evento = linea.slice(6).trim();
      else if (linea.startsWith("data:")) datos.push(linea.slice(5).trimStart());
    }

    if (datos.length === 0) return;

    let contenido = datos.join("\n");
    try {
      contenido = JSON.parse(contenido);
    } catch {
      // Si no es JSON, se entrega el texto tal cual.
    }

    onEvento?.(evento, contenido);
  };

  try {
    for (;;) {
      const { value, done } = await lector.read();
      if (done) break;

      buffer += decodificador.decode(value, { stream: true });
      buffer = buffer.replace(/\r\n/g, "\n");

      let corte;
      while ((corte = buffer.indexOf("\n\n")) !== -1) {
        const bloque = buffer.slice(0, corte);
        buffer = buffer.slice(corte + 2);
        if (bloque.trim()) despachar(bloque);
      }
    }

    buffer += decodificador.decode();
    buffer = buffer.replace(/\r\n/g, "\n");
    if (buffer.trim()) despachar(buffer);
  } finally {
    lector.releaseLock?.();
  }
}
