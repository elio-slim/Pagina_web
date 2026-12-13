/**
 * usuarios.js
 * Utilidades de sesión y roles del frontend.
 * La autenticación real (registro, login, JWT) la hace el backend Spring Boot desde
 * AuthContext + lib/api.js. Aquí solo se guarda la copia de la sesión para recargas de
 * página y se evalúan los roles para mostrar/ocultar funciones (el backend vuelve a validar).
 */
import { leerAlmacen, guardarAlmacen, borrarAlmacen } from "./almacen.js";
import { USUARIOS_MOCK } from "../data/mock.js";

export const CLAVE_USUARIOS = "wanderly_usuarios";
export const CLAVE_SESION = "wanderly_sesion";
export const CLAVE_USUARIOS_ADMIN = "wanderly_admin_usuarios";

/** Usuarios del panel (mock): se siembran desde data/mock.js la primera vez. */
export function usuariosAdmin() {
  const guardados = leerAlmacen(CLAVE_USUARIOS_ADMIN, null);
  if (guardados) return guardados;
  guardarAlmacen(CLAVE_USUARIOS_ADMIN, USUARIOS_MOCK);
  return USUARIOS_MOCK;
}

export const esAdmin = (sesion) => sesion?.rol === "admin";
export const esVendedor = (sesion) => sesion?.rol === "vendedor";
export const esCliente = (sesion) => ["cliente", "user"].includes(sesion?.rol);
export const puedeVerPanelVendedor = (sesion) => ["admin", "vendedor"].includes(sesion?.rol);

export function obtenerSesion() {
  return leerAlmacen(CLAVE_SESION, null);
}

export function borrarSesion() {
  borrarAlmacen(CLAVE_SESION);
}

/** Solo se permite volver a rutas del propio sitio (evita redirecciones a otros dominios). */
export function destinoSeguro(valor) {
  return valor && /^\/(?!\/)[a-z0-9\-/]*(\?[^\s]*)?$/i.test(valor) ? valor : "/";
}
