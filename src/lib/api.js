/** Cliente REST de Wanderly. Configurar VITE_API_URL si el backend no está en localhost:8080. */
export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");
export const BACKEND_ACTIVO = import.meta.env.VITE_USE_BACKEND !== "false";
export const TOKEN_KEY = "wanderly_access_token";
export const REFRESH_TOKEN_KEY = "wanderly_refresh_token";

export function tokenActual() { return localStorage.getItem(TOKEN_KEY); }
export function guardarToken(token) { if (token) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY); }
export function guardarRefreshToken(token) { if (token) localStorage.setItem(REFRESH_TOKEN_KEY, token); else localStorage.removeItem(REFRESH_TOKEN_KEY); }
let renovando = null;
async function renovarAccessToken() {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) return false;
  if (!renovando) renovando = fetch(`${API_URL}/api/v1/auth/refresh`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refreshToken }) })
    .then(async r => { if (!r.ok) throw new Error("Sesión expirada"); return r.json(); })
    .then(data => { guardarToken(data.accessToken); guardarRefreshToken(data.refreshToken); return true; })
    .catch(() => { guardarToken(null); guardarRefreshToken(null); return false; })
    .finally(() => { renovando = null; });
  return renovando;
}

export async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  const token = tokenActual();
  if (token) headers.Authorization = `Bearer ${token}`;
  let response = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (response.status === 401 && token && !path.includes("/auth/refresh")) {
    const renovado = await renovarAccessToken();
    if (renovado) response = await fetch(`${API_URL}${path}`, { ...options, headers: { ...headers, Authorization: `Bearer ${tokenActual()}` } });
    else window.dispatchEvent(new CustomEvent("wanderly:sesion-expirada"));
  }
  const raw = await response.text();
  let body = null;
  try { body = raw ? JSON.parse(raw) : null; } catch { body = raw; }
  if (!response.ok) throw new Error(body?.error || body?.message || `Error ${response.status}: ${response.statusText}`);
  return body;
}

export function adaptarUsuario(u) {
  return { nombre: u.nombre, email: u.email, rol: ({ ADMIN: "admin", VENDEDOR: "vendedor", CLIENTE: "cliente", USER: "cliente" })[u.rol] || "cliente", backendRol: u.rol, activo: u.activo };
}

export function adaptarProducto(p) {
  const codigo = p.codigo || String(p.id);
  return { id: codigo, backendId: p.id, codigo, tipo: p.tipo || "Destino", nombre: p.nombre, pais: p.pais || "Por definir", precio: Number(p.precio), stock: Number(p.stock || 0), stockCritico: 5, estado: p.activo === false ? "inactivo" : "activo", categoria: p.categoria?.slug || "", imagen: p.imagen || "", resumen: p.resumen || "Experiencia de viaje Wanderly", duracion: p.duracion || "Consultar disponibilidad" };
}

export async function sincronizarCatalogo() {
  if (!BACKEND_ACTIVO) return;
  const [productos, categorias] = await Promise.all([api("/api/v1/productos"), api("/api/v1/categorias")]);
  localStorage.setItem("wanderly_backend_productos", JSON.stringify(productos.map(adaptarProducto)));
  localStorage.setItem("wanderly_admin_categorias", JSON.stringify(categorias.map((c) => ({ backendId: c.id, slug: c.slug, nombre: c.nombre, descripcion: c.descripcion || "", ids: [] }))));
  window.dispatchEvent(new CustomEvent("wanderly:catalogo-actualizado"));
}
