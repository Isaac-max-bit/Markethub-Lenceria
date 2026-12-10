import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import { crearVendedor } from "../../api/admin";
import { cerrarSesion } from "../../api/sesion";
import Ventana from "./Ventana";

const campoBase =
  "h-11 w-full border border-border bg-page px-3 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-accent disabled:cursor-not-allowed disabled:opacity-60";

const etiqueta =
  "mb-1.5 block text-[13px] font-medium uppercase tracking-[0.14em] text-muted";

// Ventana para que un administrador cree una cuenta con rol vendedor.
export default function FormularioVendedor({ onCerrar, onCreado }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    nombre: "",
    email: "",
    password: "",
    telefono: "",
  });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const cambiar = (campo) => (evento) => {
    setForm((actual) => ({ ...actual, [campo]: evento.target.value }));
  };

  const enviar = async (evento) => {
    evento.preventDefault();
    setError("");

    const nombre = form.nombre.trim();
    const email = form.email.trim().toLowerCase();

    if (nombre.length < 2) {
      setError("Escribe el nombre del vendedor (mínimo 2 caracteres).");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Escribe un correo electrónico válido.");
      return;
    }

    if (form.password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }

    const datos = { nombre, email, password: form.password };
    const telefono = form.telefono.trim();
    if (telefono) datos.telefono = telefono;

    setGuardando(true);

    try {
      const respuesta = await crearVendedor(datos);
      const vendedor = respuesta?.usuario ?? respuesta;
      onCreado?.(vendedor);
    } catch (fallo) {
      if (fallo?.estado === 401) {
        cerrarSesion();
        navigate("/login", { replace: true });
        return;
      }

      setError(fallo?.message || "No se pudo crear el vendedor.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Ventana
      titulo="Nuevo vendedor"
      descripcion="La cuenta podrá iniciar sesión en el panel para gestionar productos y pedidos."
      onCerrar={onCerrar}
      ancho="max-w-lg"
    >
      <form onSubmit={enviar}>
        <div className="space-y-4 px-6 py-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-error-borde bg-error-bg px-4 py-3 text-sm font-medium text-error"
            >
              <AlertCircle size={17} strokeWidth={1.8} className="mt-0.5" />
              {error}
            </div>
          )}

          <div>
            <label htmlFor="vendedor-nombre" className={etiqueta}>
              Nombre
            </label>
            <input
              id="vendedor-nombre"
              type="text"
              value={form.nombre}
              onChange={cambiar("nombre")}
              placeholder="Nombre completo"
              autoComplete="name"
              required
              disabled={guardando}
              className={campoBase}
            />
          </div>

          <div>
            <label htmlFor="vendedor-email" className={etiqueta}>
              Correo
            </label>
            <input
              id="vendedor-email"
              type="email"
              value={form.email}
              onChange={cambiar("email")}
              placeholder="correo@ejemplo.com"
              autoComplete="email"
              required
              disabled={guardando}
              className={campoBase}
            />
          </div>

          <div>
            <label htmlFor="vendedor-password" className={etiqueta}>
              Contraseña
            </label>
            <input
              id="vendedor-password"
              type="password"
              value={form.password}
              onChange={cambiar("password")}
              placeholder="Mínimo 8 caracteres"
              autoComplete="new-password"
              minLength={8}
              required
              disabled={guardando}
              className={campoBase}
            />
          </div>

          <div>
            <label htmlFor="vendedor-telefono" className={etiqueta}>
              Teléfono (opcional)
            </label>
            <input
              id="vendedor-telefono"
              type="tel"
              value={form.telefono}
              onChange={cambiar("telefono")}
              placeholder="Número de contacto"
              autoComplete="tel"
              disabled={guardando}
              className={campoBase}
            />
          </div>
        </div>

        <footer className="flex flex-wrap justify-end gap-2 border-t border-border px-6 py-4">
          <button
            type="button"
            onClick={onCerrar}
            disabled={guardando}
            className="h-11 border border-border px-5 text-sm text-ink transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando}
            className="h-11 bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-wine disabled:cursor-not-allowed disabled:opacity-60"
          >
            {guardando ? "Creando…" : "Crear vendedor"}
          </button>
        </footer>
      </form>
    </Ventana>
  );
}
