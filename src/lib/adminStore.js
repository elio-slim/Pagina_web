/**
 * adminStore.js — "Base de datos" simulada del panel (localStorage + datos de mock.js).
 * La primera vez que se lee una colección se siembra con los datos mock.
 */
import React, { useCallback, useEffect, useState } from "react";
import { leerAlmacen, guardarAlmacen } from "./almacen.js";
import { CATEGORIAS_SEED, PEDIDOS_SEED, PRODUCTOS_ADMIN_SEED } from "../data/mock.js";
import { usuariosAdmin, CLAVE_USUARIOS } from "./usuarios.js";
import { api, BACKEND_ACTIVO, adaptarProducto } from "./api.js";

export const CLAVES = {
  productos: "wanderly_admin_productos",
  categorias: "wanderly_admin_categorias",
  usuarios: "wanderly_admin_usuarios",
  pedidos: "wanderly_pedidos",
};

export function cargar(clave, seed) {
  const v = leerAlmacen(clave, null);
  if (v) return v;
  guardarAlmacen(clave, seed);
  return seed;
}

/** Hook: lista persistente. En modo backend sincroniza altas, cambios y bajas con Spring Boot. */
export function useColeccion(clave, seed) {
  const [lista, setLista] = useState(() => cargar(clave, seed));
  const [remotaLista, setRemotaLista] = useState(!BACKEND_ACTIVO || (clave !== CLAVES.productos && clave !== CLAVES.categorias));
  const anterior = React.useRef(null);

  useEffect(() => {
    let vivo = true;
    if (!BACKEND_ACTIVO || (clave !== CLAVES.productos && clave !== CLAVES.categorias)) return;
    const ruta = clave === CLAVES.productos ? "/api/v1/productos/admin" : "/api/v1/categorias";
    api(ruta).then((datos) => {
      if (!vivo) return;
      const adaptados = clave === CLAVES.productos
        ? datos.map(adaptarProducto).map((p) => ({ ...p, id: p.codigo }))
        : datos.map((c) => ({ backendId: c.id, slug: c.slug, nombre: c.nombre, descripcion: c.descripcion || "", ids: [] }));
      anterior.current = adaptados;
      setLista(adaptados);
      setRemotaLista(true);
    }).catch((e) => { console.error("No se pudo cargar colección del backend:", e.message); setRemotaLista(true); });
    return () => { vivo = false; };
  }, [clave]);

  useEffect(() => {
    guardarAlmacen(clave, lista);
    if (clave === CLAVES.productos || clave === CLAVES.categorias) window.dispatchEvent(new CustomEvent("wanderly:catalogo-actualizado"));
    if (!BACKEND_ACTIVO || !remotaLista || (clave !== CLAVES.productos && clave !== CLAVES.categorias)) return;
    const antes = anterior.current || [];
    anterior.current = lista;
    const endpoint = clave === CLAVES.productos ? "/api/v1/productos" : "/api/v1/categorias";
    const tareas = [];
    for (const viejo of antes) if (!lista.some((x) => clave === CLAVES.productos ? x.id === viejo.id : (viejo.backendId ? x.backendId === viejo.backendId : x.slug === viejo.slug))) {
      if (viejo.backendId) tareas.push(api(`${endpoint}/${viejo.backendId}`, { method: "DELETE" }).catch((e) => console.error(e.message)));
    }
    for (const actual of lista) {
      const previo = antes.find((x) => (clave === CLAVES.productos ? x.id === actual.id : (actual.backendId ? x.backendId === actual.backendId : x.slug === actual.slug)));
      const igual = previo && JSON.stringify({ ...previo, backendId: undefined }) === JSON.stringify({ ...actual, backendId: undefined });
      if (igual) continue;
      if (clave === CLAVES.productos) {
        const categorias = leerAlmacen(CLAVES.categorias, []);
        const cat = categorias.find((c) => c.slug === actual.categoria);
        const body = { codigo: actual.codigo || actual.id, nombre: actual.nombre, tipo: actual.tipo || "Destino", pais: actual.pais || "", precio: Number(actual.precio), imagen: actual.imagen || "", resumen: actual.resumen || "", duracion: actual.duracion || "Consultar disponibilidad", stock: Number(actual.stock || 0), categoriaId: cat?.backendId || null, activo: actual.estado !== "inactivo" };
        const req = actual.backendId
          ? api(`${endpoint}/${actual.backendId}`, { method: "PUT", body: JSON.stringify(body) })
          : api(endpoint, { method: "POST", body: JSON.stringify(body) });
        tareas.push(req.then((r) => { if (!actual.backendId) setLista((l) => l.map((x) => x.id === actual.id ? { ...x, backendId: r.id } : x)); }).catch((e) => console.error("No se pudo guardar producto:", e.message)));
      } else {
        const body = { nombre: actual.nombre, slug: actual.slug, descripcion: actual.descripcion || "" };
        const req = actual.backendId
          ? api(`${endpoint}/${actual.backendId}`, { method: "PUT", body: JSON.stringify(body) })
          : api(endpoint, { method: "POST", body: JSON.stringify(body) });
        tareas.push(req.then((r) => { if (!actual.backendId) setLista((l) => l.map((x) => x.slug === actual.slug ? { ...x, backendId: r.id } : x)); }).catch((e) => console.error("No se pudo guardar categoría:", e.message)));
      }
    }
    Promise.all(tareas);
  }, [clave, lista, remotaLista]);
  return [lista, setLista];
}

export const useProductosAdmin = () => useColeccion(CLAVES.productos, PRODUCTOS_ADMIN_SEED);
export const useCategoriasAdmin = () => useColeccion(CLAVES.categorias, CATEGORIAS_SEED);

/** Categorías vigentes (las usa también la tienda). */
export const obtenerCategorias = () => cargar(CLAVES.categorias, CATEGORIAS_SEED);

/** Órdenes = ejemplos mock + compras reales hechas en el checkout, más recientes primero. */
export function obtenerPedidos() {
  const remoto = leerAlmacen("wanderly_backend_pedidos", null);
  if (Array.isArray(remoto)) return remoto.sort((a, b) => b.fecha.localeCompare(a.fecha));
  const reales = leerAlmacen(CLAVES.pedidos, []);
  return [...PEDIDOS_SEED, ...reales].sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export async function sincronizarPedidos() {
  if (!BACKEND_ACTIVO) return;
  const datos = await api("/api/v1/ordenes");
  const pedidos = datos.map((o) => ({ id: o.id, numero: o.numero, fecha: o.fecha, email: o.email, nombre: o.email, estado: o.estado, total: Number(o.total), items: (o.detalles || []).map((d) => ({ id: d.productoId, nombre: d.producto, cantidad: d.cantidad, precio: Number(d.precioUnitario) })) }));
  guardarAlmacen("wanderly_backend_pedidos", pedidos);
  return pedidos;
}

/** Usuarios del panel + cuentas creadas desde el formulario público de registro. */
export async function sincronizarUsuarios() {
  if (!BACKEND_ACTIVO) return;
  const datos = await api("/api/v1/usuarios");
  const usuarios = datos.map((u) => ({ backendId: u.id, nombre: u.nombre, email: u.email, rol: ({ ADMIN: "admin", VENDEDOR: "vendedor", CLIENTE: "cliente", USER: "cliente" })[u.rol] || "cliente", estado: u.activo ? "activo" : "inactivo" }));
  guardarAlmacen("wanderly_backend_usuarios", usuarios);
  return usuarios;
}

export function obtenerUsuarios() {
  const remoto = leerAlmacen("wanderly_backend_usuarios", null);
  if (Array.isArray(remoto)) return remoto;
  const internos = usuariosAdmin();
  const registrados = leerAlmacen(CLAVE_USUARIOS, [])
    .filter((r) => !internos.some((u) => u.email === r.email))
    .map((r) => ({ nombre: r.nombre, email: r.email, rol: "cliente", estado: "activo", origen: "registro" }));
  return [...internos, ...registrados];
}

export const guardarUsuarios = (lista) => guardarAlmacen(CLAVES.usuarios, lista);

export const totalPedido = (p) => Number.isFinite(Number(p.total)) ? Number(p.total) : (p.items || []).reduce((s, i) => s + i.precio * i.cantidad, 0);
export const hoyISO = () => new Date().toISOString().slice(0, 10);
