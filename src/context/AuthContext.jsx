import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { borrarSesion, obtenerSesion } from "../lib/usuarios.js";
import { api, BACKEND_ACTIVO, guardarToken, guardarRefreshToken, tokenActual, adaptarUsuario } from "../lib/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [sesion, setSesion] = useState(() => BACKEND_ACTIVO ? (tokenActual() ? obtenerSesion() : null) : obtenerSesion());
  const [cargandoSesion, setCargandoSesion] = useState(BACKEND_ACTIVO && Boolean(tokenActual()));

  useEffect(() => {
    const expirada = () => { guardarToken(null); guardarRefreshToken(null); borrarSesion(); setSesion(null); setCargandoSesion(false); };
    window.addEventListener("wanderly:sesion-expirada", expirada);
    return () => window.removeEventListener("wanderly:sesion-expirada", expirada);
  }, []);

  useEffect(() => {
    if (!BACKEND_ACTIVO || !tokenActual()) return;
    api("/api/v1/auth/me").then((u) => {
      const actual = adaptarUsuario(u);
      localStorage.setItem("wanderly_sesion", JSON.stringify(actual));
      setSesion(actual);
    }).catch(() => { guardarToken(null); guardarRefreshToken(null); borrarSesion(); setSesion(null); })
      .finally(() => setCargandoSesion(false));
  }, []);

  const registrar = useCallback(async (datos) => {
    if (!BACKEND_ACTIVO) return { ok: false, mensaje: "Activa el backend Spring Boot para registrar usuarios." };
    try {
      const r = await api("/api/v1/auth/register", { method: "POST", body: JSON.stringify({ nombre: datos.nombre, email: datos.email, password: datos.clave }) });
      guardarToken(r.accessToken); guardarRefreshToken(r.refreshToken);
      const nueva = adaptarUsuario(r.usuario);
      localStorage.setItem("wanderly_sesion", JSON.stringify(nueva)); setSesion(nueva);
      return { ok: true, sesion: nueva };
    } catch (e) { return { ok: false, mensaje: e.message }; }
  }, []);

  const ingresar = useCallback(async (datos) => {
    if (!BACKEND_ACTIVO) return { ok: false, mensaje: "Activa el backend Spring Boot para iniciar sesión." };
    try {
      const r = await api("/api/v1/auth/login", { method: "POST", body: JSON.stringify({ email: datos.email, password: datos.clave }) });
      guardarToken(r.accessToken); guardarRefreshToken(r.refreshToken);
      const nueva = adaptarUsuario(r.usuario);
      localStorage.setItem("wanderly_sesion", JSON.stringify(nueva)); setSesion(nueva);
      return { ok: true, sesion: nueva };
    } catch (e) { return { ok: false, mensaje: e.message || "Correo o contraseña incorrectos." }; }
  }, []);

  const salir = useCallback(() => { guardarToken(null); guardarRefreshToken(null); borrarSesion(); setSesion(null); }, []);
  const valor = useMemo(() => ({ sesion, registrar, ingresar, salir, cargandoSesion }), [sesion, registrar, ingresar, salir, cargandoSesion]);
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
