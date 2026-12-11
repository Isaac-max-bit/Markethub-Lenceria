import { useSyncExternalStore } from "react";

// ============================================================
// ESTADO COMPARTIDO DEL ASISTENTE
// El chat aparece en dos lugares del panel: el panel flotante y la
// página /admin/asistente. Como son componentes distintos, la
// conversación viviría dos veces. Este almacén externo guarda el
// hilo (y el estado de envío) para que ambos muestren lo mismo y no
// se pierda nada al pasar de uno a otro.
//
// El hilo pertenece al usuario que inició sesión: si entra otra
// cuenta en el mismo navegador, se descarta el anterior.
// ============================================================

const ESTADO_INICIAL = {
  dueno: null,
  mensajes: [],
  entrada: "",
  enviando: false,
  error: null,
  cuota: null,
  borrador: null,
};

let estado = ESTADO_INICIAL;
const oyentes = new Set();

const avisar = () => oyentes.forEach((oyente) => oyente());

const actualizar = (parcial) => {
  estado = {
    ...estado,
    ...(typeof parcial === "function" ? parcial(estado) : parcial),
  };
  avisar();
};

const resolver = (valor, actual) =>
  typeof valor === "function" ? valor(actual) : valor;

export const fijarMensajes = (valor) =>
  actualizar((actual) => ({ mensajes: resolver(valor, actual.mensajes) }));

export const fijarEntrada = (valor) =>
  actualizar((actual) => ({ entrada: resolver(valor, actual.entrada) }));

export const fijarEnviando = (valor) => actualizar({ enviando: valor });

export const fijarError = (valor) =>
  actualizar((actual) => ({ error: resolver(valor, actual.error) }));

export const fijarCuota = (valor) =>
  actualizar((actual) => ({ cuota: resolver(valor, actual.cuota) }));

export const fijarBorrador = (valor) =>
  actualizar((actual) => ({ borrador: resolver(valor, actual.borrador) }));

// Prepara el almacén para el usuario actual. Si es otra cuenta, lo vacía.
export const prepararChat = (dueno) => {
  if (estado.dueno === dueno) return;

  estado = { ...ESTADO_INICIAL, dueno };
  avisar();
};

const suscribir = (oyente) => {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
};

const leer = () => estado;

export const useChatCompartido = (dueno = null) => {
  const actual = useSyncExternalStore(suscribir, leer, leer);

  // Mientras el efecto de montaje prepara el almacén, se muestra vacío
  // para no enseñar la conversación de otra cuenta.
  return actual.dueno === dueno
    ? actual
    : { ...ESTADO_INICIAL, dueno };
};
