# Markethub Lencería — Frontend

Tienda en línea y panel de administración de **Markethub Lencería**, construidos con **React 19**, **Vite** y **Tailwind CSS 4**.

La aplicación consume la API del repositorio [Base-datos-lenceria](../Base-datos-lenceria) y muestra el catálogo, el flujo de compra y las herramientas internas del negocio.

## Características

### Tienda

- Página de inicio con colecciones y productos destacados.
- Catálogo con búsqueda, filtros y orden.
- Detalle de producto con tallas, colores, stock e imágenes.
- Productos más vendidos y ofertas.
- Carrito de compras persistente.
- Registro, inicio de sesión y cuenta de cliente.
- Páginas de guía de tallas, envíos, devoluciones y preguntas frecuentes.
- Diseño responsive y accesible.

### Panel de administración

- Dashboard con ventas, inventario y métricas del negocio.
- Gestión de productos, categorías, imágenes y variantes.
- Gestión de usuarios, pedidos y descuentos.
- Configuración de la tienda y guía de tono de marca.
- **Asistente de negocios con IA** integrado en el dashboard.

### Asistente de negocios

El asistente permite preguntar en lenguaje natural sobre la tienda:

- Qué conviene reponer y qué no se está vendiendo.
- Cómo van las ventas y los márgenes.
- Cómo está el mercado de lencería en Colombia.
- Quiénes son los competidores y cómo se comparan.
- Ideas para vender más y diferenciarse.
- Textos para redes sociales y WhatsApp.

La respuesta se muestra **en streaming**, es decir, el texto aparece mientras el modelo lo escribe. También incluye fuentes consultadas, fecha de consulta, competidores propuestos y la cuota diaria disponible.

Todas las llamadas a la IA pasan por el backend. El frontend nunca recibe llaves de OpenRouter ni de Tavily.

## Tecnologías

- **React 19**
- **Vite 8**
- **React Router 7**
- **Tailwind CSS 4**
- **Lucide React** para iconos
- **Recharts** para gráficas del dashboard

## Requisitos

- [Node.js](https://nodejs.org/es/) 18 o superior.
- El backend de Markethub Lencería en ejecución.

## Instalación

```bash
git clone <url-del-repositorio>
cd Markethub-Lenceria
npm install
```

Copia `.env.example` a `.env` y define la URL del backend:

```env
VITE_API_URL=http://localhost:3000
```

> `VITE_API_URL` se lee al construir la aplicación. En producción debe apuntar a la URL pública del backend.

## Ejecución

```bash
# Desarrollo
npm run dev

# Compilar para producción
npm run build

# Previsualizar la compilación
npm run preview
```

La aplicación de desarrollo queda disponible en `http://localhost:5173`.

## Docker

El `Dockerfile` compila la aplicación y la sirve con nginx:

```bash
docker build --build-arg VITE_API_URL=https://api.tudominio.com -t markethub-frontend .
docker run --rm -p 8080:80 markethub-frontend
```

`VITE_API_URL` se incrusta en el build, así que debe apuntar a la URL pública del backend. nginx sirve `index.html` en cualquier ruta para que funcionen las rutas de React Router, y añade caché larga a los archivos con hash.

## Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo con recarga en caliente. |
| `npm run build` | Compila la aplicación para producción. |
| `npm run preview` | Sirve la compilación localmente. |
| `npm run lint` | Ejecuta ESLint. |

## Estructura del proyecto

```text
Markethub-Lenceria/
├── public/
├── src/
│   ├── admin/           # Dashboard, panel y componentes internos
│   │   ├── components/  # Chat del asistente, tablas y formularios
│   │   ├── layouts/     # Layout del panel
│   │   └── pages/       # Productos, pedidos, usuarios, configuración...
│   ├── api/             # Cliente HTTP y llamadas al backend
│   ├── components/      # Componentes de la tienda
│   ├── context/         # Carrito y estado compartido
│   ├── data/            # Datos de navegación y contenido
│   ├── hooks/           # Hooks reutilizables
│   ├── layouts/         # Layouts de la tienda
│   ├── pages/           # Páginas públicas
│   ├── router/          # Rutas y protección por rol
│   ├── App.jsx
│   └── main.jsx
├── .env.example
└── package.json
```

## Rutas principales

### Tienda

- `/home` — inicio.
- `/productos` — catálogo.
- `/productos/:id` — detalle de producto.
- `/buscar` — búsqueda.
- `/mas-vendidos` — productos más vendidos.
- `/carrito` — carrito.
- `/pago` — finalizar compra (requiere sesión).
- `/cuenta` — cuenta del cliente.
- `/login` y `/registro` — autenticación.

### Administración

- `/admin` — dashboard y asistente de negocios.
- `/admin/productos` — productos.
- `/admin/categorias` — categorías.
- `/admin/usuarios` — usuarios.
- `/admin/pedidos` — pedidos.
- `/admin/descuentos` — descuentos.
- `/admin/configuracion` — configuración y guía de tono.

El acceso al panel requiere sesión con rol `admin` o `vendedor`, según la ruta. Las restricciones del frontend son de experiencia de usuario; la seguridad real la valida el backend.

## Asistente en la interfaz

- Botones de acceso rápido por modo: mercado, competencia, estrategia, inventario y contenido.
- Texto en streaming con formato de negritas, listas y enlaces.
- Fuentes consultadas con enlace y fecha.
- Competidores propuestos con opción de **aprobar** o **descartar**.
- Botón para copiar la respuesta completa.
- Indicador de consultas restantes del día.
- Estado de cuota agotada: el chat se desactiva hasta el siguiente día.

## Despliegue

1. Define `VITE_API_URL` con la URL pública del backend antes de compilar.
2. Ejecuta `npm run build`.
3. Publica la carpeta `dist/` en el hosting estático.
4. Configura el hosting para servir `index.html` en las rutas de React Router (SPA fallback).
5. Asegúrate de que el backend permita el dominio del frontend en CORS.

También puedes publicar la imagen Docker descrita arriba, que ya incluye la compilación y el servidor nginx.

El streaming del asistente usa SSE. Si el hosting o proxy del backend almacena respuestas en búfer, el texto podría aparecer de golpe; el backend ya envía las cabeceras necesarias para evitarlo.

## Seguridad

- El frontend nunca guarda llaves de IA.
- Los enlaces externos se muestran solo si son `http(s)`.
- Las rutas administrativas validan el rol antes de renderizar.
- Las llamadas privadas envían el JWT en la cabecera `Authorization`.

## Estado del proyecto

Proyecto académico y de portafolio. No procesa pagos reales: la pantalla de pago es parte del flujo de demostración de la tienda.
