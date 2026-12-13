import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../lib/api.js";
import { formatoPrecio } from "../lib/formato.js";

export default function VendedorPanel() {
  const { sesion, salir, cargandoSesion } = useAuth();
  const [productos, setProductos] = useState([]);
  const [ordenes, setOrdenes] = useState([]);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  useEffect(() => {
    if (sesion?.rol !== "vendedor") return;
    Promise.all([api("/api/v1/productos/admin"), api("/api/v1/ordenes")])
      .then(([p, o]) => { setProductos(p); setOrdenes(o); })
      .catch((e) => setError(e.message))
      .finally(() => setCargando(false));
  }, [sesion]);
  if (cargandoSesion) return <main className="container py-5 text-center">Verificando sesión…</main>;
  if (!sesion) return <Navigate to="/login" replace />;
  if (sesion.rol !== "vendedor") return <Navigate to={sesion.rol === "admin" ? "/admin" : "/"} replace />;
  return <main className="container py-4">
    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
      <div><p className="text-uppercase text-muted small mb-1">Wanderly · Operaciones</p><h1 className="h2 mb-0">Panel de vendedor</h1><p className="text-muted mb-0">Consulta de productos y órdenes, sin permisos de edición.</p></div>
      <button className="btn btn-outline-secondary" onClick={() => { salir(); window.location.assign("/"); }}>Cerrar sesión</button>
    </div>
    {error && <div className="alert alert-danger" role="alert">{error}</div>}
    {cargando ? <p>Cargando información…</p> : <>
      <section className="mb-5"><h2 className="h4">Productos ({productos.length})</h2><div className="table-responsive"><table className="table table-striped align-middle"><thead><tr><th>Producto</th><th>Código</th><th>Precio</th><th>Stock</th><th>Estado</th></tr></thead><tbody>{productos.map(p => <tr key={p.id}><td>{p.nombre}</td><td>{p.codigo}</td><td>{formatoPrecio(Number(p.precio))}</td><td>{p.stock}</td><td>{p.activo ? "Activo" : "Inactivo"}</td></tr>)}</tbody></table></div></section>
      <section><h2 className="h4">Órdenes ({ordenes.length})</h2><div className="table-responsive"><table className="table table-striped align-middle"><thead><tr><th>Número</th><th>Fecha</th><th>Cliente</th><th>Total</th><th>Estado</th><th>Detalle</th></tr></thead><tbody>{ordenes.map(o => <tr key={o.id}><td>{o.numero}</td><td>{o.fecha}</td><td>{o.email}</td><td>{formatoPrecio(Number(o.total))}</td><td>{o.estado}</td><td><details><summary>Ver artículos</summary><ul className="mb-0">{(o.detalles || []).map((d,i)=><li key={i}>{d.producto} × {d.cantidad}</li>)}</ul></details></td></tr>)}</tbody></table></div></section>
    </>}
    <Link to="/" className="btn btn-link px-0 mt-3">Volver a la tienda</Link>
  </main>;
}
