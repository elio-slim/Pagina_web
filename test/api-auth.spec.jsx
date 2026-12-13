import { act } from "react";
import { Routes, Route, MemoryRouter } from "react-router-dom";
import { api, adaptarUsuario, adaptarProducto, guardarToken, guardarRefreshToken, tokenActual } from "../src/lib/api.js";
import { AuthProvider, useAuth } from "../src/context/AuthContext.jsx";
import AdminLayout from "../src/admin/AdminLayout.jsx";
import VendedorPanel from "../src/pages/VendedorPanel.jsx";
import { esAdmin, esVendedor, esCliente, destinoSeguro } from "../src/lib/usuarios.js";
import { useCategoriasAdmin } from "../src/lib/adminStore.js";
import { montar, limpiar, clic } from "./helpers.jsx";

/** Respuesta mínima compatible con lo que lee lib/api.js (status, ok, text()). */
const respuesta = (status, cuerpo) => ({ ok: status >= 200 && status < 300, status, statusText: String(status), text: async () => (cuerpo === undefined ? "" : JSON.stringify(cuerpo)), json: async () => cuerpo });
const esperar = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

const USUARIO_API = (rol) => ({ id: 1, nombre: "Ana Pérez", email: "ana@correo.com", rol, activo: true });

describe("api.js — cliente REST con JWT", () => {
  let original;
  let llamadas;
  beforeEach(() => { original = globalThis.fetch; llamadas = []; });
  afterEach(() => { globalThis.fetch = original; limpiar(); });

  it("17. Envía el access token en la cabecera Authorization: Bearer", async () => {
    guardarToken("TOKEN-1");
    globalThis.fetch = async (url, opts) => { llamadas.push({ url, opts }); return respuesta(200, []); };
    await api("/api/v1/productos/admin");
    expect(llamadas[0].opts.headers.Authorization).toBe("Bearer TOKEN-1");
  });

  it("18. Ante un 401 renueva el token con el refresh token y reintenta la petición", async () => {
    guardarToken("VENCIDO"); guardarRefreshToken("REFRESH-1");
    globalThis.fetch = async (url, opts) => {
      llamadas.push({ url, opts });
      if (url.includes("/auth/refresh")) return respuesta(200, { accessToken: "NUEVO", refreshToken: "REFRESH-2" });
      return opts.headers.Authorization === "Bearer NUEVO" ? respuesta(200, [{ id: 1 }]) : respuesta(401, { error: "expirado" });
    };
    const datos = await api("/api/v1/ordenes");
    expect(datos).toEqual([{ id: 1 }]);
    expect(tokenActual()).toBe("NUEVO");
    expect(localStorage.getItem("wanderly_refresh_token")).toBe("REFRESH-2");
    expect(llamadas.length).toBe(3);
  });

  it("19. Si el refresh falla, borra los tokens y emite 'wanderly:sesion-expirada'", async () => {
    guardarToken("VENCIDO"); guardarRefreshToken("REVOCADO");
    let aviso = false;
    const oyente = () => { aviso = true; };
    window.addEventListener("wanderly:sesion-expirada", oyente);
    globalThis.fetch = async (url) => (url.includes("/auth/refresh") ? respuesta(401, { error: "revocado" }) : respuesta(401, { error: "expirado" }));
    let mensaje = "";
    try { await api("/api/v1/ordenes"); } catch (e) { mensaje = e.message; }
    window.removeEventListener("wanderly:sesion-expirada", oyente);
    expect(aviso).toBeTrue();
    expect(tokenActual()).toBeNull();
    expect(mensaje).toBe("expirado");
  });

  it("20. Un error del backend llega como Error con el mensaje del servidor", async () => {
    globalThis.fetch = async () => respuesta(409, { error: "Stock insuficiente" });
    let mensaje = "";
    try { await api("/api/v1/ordenes", { method: "POST", body: "{}" }); } catch (e) { mensaje = e.message; }
    expect(mensaje).toBe("Stock insuficiente");
  });

  it("21. Los adaptadores traducen roles del backend y productos al formato del frontend", () => {
    expect(adaptarUsuario({ nombre: "A", email: "a@a.cl", rol: "ADMIN", activo: true }).rol).toBe("admin");
    expect(adaptarUsuario({ nombre: "A", email: "a@a.cl", rol: "VENDEDOR", activo: true }).rol).toBe("vendedor");
    expect(adaptarUsuario({ nombre: "A", email: "a@a.cl", rol: "CLIENTE", activo: true }).rol).toBe("cliente");
    const p = adaptarProducto({ id: 7, codigo: "atacama", nombre: "Atacama", precio: "520000", stock: 3, activo: false, categoria: { slug: "desierto" } });
    expect(p.estado).toBe("inactivo");
    expect(p.precio).toBe(520000);
    expect(p.categoria).toBe("desierto");
    expect(p.backendId).toBe(7);
  });

  it("22. Helpers de rol y redirección segura (solo rutas internas)", () => {
    expect(esAdmin({ rol: "admin" })).toBeTrue();
    expect(esAdmin({ rol: "cliente" })).toBeFalse();
    expect(esVendedor({ rol: "vendedor" })).toBeTrue();
    expect(esCliente({ rol: "cliente" })).toBeTrue();
    expect(destinoSeguro("/admin")).toBe("/admin");
    expect(destinoSeguro("//sitio-malo.com")).toBe("/");
    expect(destinoSeguro("https://sitio-malo.com")).toBe("/");
  });
});

describe("AuthContext — sesión JWT", () => {
  let original;
  beforeEach(() => { original = globalThis.fetch; });
  afterEach(() => { globalThis.fetch = original; limpiar(); });

  function Sonda() {
    const { sesion, ingresar, salir } = useAuth();
    return (
      <div>
        <span id="rol">{sesion ? sesion.rol : "anonimo"}</span>
        <button id="entrar" onClick={() => ingresar({ email: "ana@correo.com", clave: "Clave1234" })}>entrar</button>
        <button id="salir" onClick={salir}>salir</button>
      </div>
    );
  }
  const montarSonda = () => montar(<MemoryRouter><AuthProvider><Sonda /></AuthProvider></MemoryRouter>);

  it("23. Login correcto guarda los tokens y la sesión; logout los elimina", async () => {
    globalThis.fetch = async () => respuesta(200, { accessToken: "A", refreshToken: "R", tokenType: "Bearer", usuario: USUARIO_API("CLIENTE") });
    const dom = montarSonda();
    expect(dom.querySelector("#rol").textContent).toBe("anonimo");
    clic(dom.querySelector("#entrar")); await esperar();
    expect(dom.querySelector("#rol").textContent).toBe("cliente");
    expect(tokenActual()).toBe("A");
    expect(localStorage.getItem("wanderly_refresh_token")).toBe("R");
    clic(dom.querySelector("#salir"));
    expect(dom.querySelector("#rol").textContent).toBe("anonimo");
    expect(tokenActual()).toBeNull();
  });

  it("24. Credenciales inválidas no crean sesión", async () => {
    globalThis.fetch = async () => respuesta(401, { error: "Correo o contraseña incorrectos" });
    const dom = montarSonda();
    clic(dom.querySelector("#entrar")); await esperar();
    expect(dom.querySelector("#rol").textContent).toBe("anonimo");
    expect(tokenActual()).toBeNull();
  });

  it("25. Al recargar la página con un token guardado, la sesión se restaura con /auth/me", async () => {
    guardarToken("A");
    globalThis.fetch = async (url) => (url.endsWith("/auth/me") ? respuesta(200, USUARIO_API("ADMIN")) : respuesta(404, {}));
    const dom = montarSonda();
    await esperar();
    expect(dom.querySelector("#rol").textContent).toBe("admin");
  });
});

describe("Restricciones de acceso por rol en el frontend", () => {
  let original;
  beforeEach(() => { original = globalThis.fetch; });
  afterEach(() => { globalThis.fetch = original; limpiar(); });

  const montarRuta = (ruta) => montar(
    <MemoryRouter initialEntries={[ruta]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<p id="pagina-login">Pantalla de login</p>} />
          <Route path="/" element={<p id="inicio">Inicio</p>} />
          <Route path="/admin" element={<AdminLayout />}><Route index element={<p id="panel">Panel admin</p>} /></Route>
          <Route path="/vendedor" element={<VendedorPanel />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
  const conSesionDeRol = (rol) => {
    guardarToken("TOKEN");
    localStorage.setItem("wanderly_sesion", JSON.stringify(adaptarUsuario(USUARIO_API(rol))));
    globalThis.fetch = async (url) => {
      if (url.endsWith("/auth/me")) return respuesta(200, USUARIO_API(rol));
      return respuesta(200, []);
    };
  };

  it("26. Sin sesión, /admin redirige al login", async () => {
    globalThis.fetch = async () => respuesta(401, {});
    const dom = montarRuta("/admin"); await esperar();
    expect(dom.querySelector("#pagina-login")).not.toBeNull();
    expect(dom.querySelector("#panel")).toBeNull();
  });

  it("27. Un CLIENTE autenticado ve 'Acceso restringido' en /admin", async () => {
    conSesionDeRol("CLIENTE");
    const dom = montarRuta("/admin"); await esperar();
    expect(dom.textContent).toContain("Acceso restringido");
    expect(dom.querySelector("#panel")).toBeNull();
  });

  it("28. Un ADMIN accede al panel de administración", async () => {
    conSesionDeRol("ADMIN");
    const dom = montarRuta("/admin"); await esperar();
    expect(dom.querySelector("#panel")).not.toBeNull();
  });

  it("29. El panel de vendedor redirige a un CLIENTE al inicio y permite al VENDEDOR", async () => {
    conSesionDeRol("CLIENTE");
    let dom = montarRuta("/vendedor"); await esperar();
    expect(dom.querySelector("#inicio")).not.toBeNull();
    limpiar();
    conSesionDeRol("VENDEDOR");
    dom = montarRuta("/vendedor"); await esperar();
    expect(dom.textContent).toContain("Panel de vendedor");
  });

  it("30. El error del backend en el admin se muestra al usuario (aviso con role=alert)", async () => {
    conSesionDeRol("ADMIN");
    const dom = montarRuta("/admin"); await esperar();
    act(() => { window.dispatchEvent(new CustomEvent("wanderly:error-api", { detail: "No se pudo eliminar: stock en órdenes" })); });
    const aviso = dom.querySelector('[role="alert"]');
    expect(aviso).not.toBeNull();
    expect(aviso.textContent).toContain("No se pudo eliminar");
  });
});

describe("adminStore — sincronización con el backend", () => {
  let original;
  beforeEach(() => { original = globalThis.fetch; });
  afterEach(() => { globalThis.fetch = original; limpiar(); });

  it("31. Si el backend rechaza un alta, se avisa al usuario y la lista vuelve al estado del servidor", async () => {
    guardarToken("TOKEN");
    let avisos = [];
    const oyente = (e) => avisos.push(e.detail);
    window.addEventListener("wanderly:error-api", oyente);
    globalThis.fetch = async (url, opts = {}) => {
      if (opts.method === "POST") return respuesta(409, { error: "Slug ya existe" });
      return respuesta(200, [{ id: 1, nombre: "Desierto", slug: "desierto", descripcion: "" }]);
    };
    function Lista() {
      const [cats, setCats] = useCategoriasAdmin();
      return (
        <div>
          <ul>{cats.map((c) => <li key={c.slug} className="cat">{c.nombre}</li>)}</ul>
          <button id="agregar" onClick={() => setCats([...cats, { slug: "nueva", nombre: "Nueva", descripcion: "" }])}>agregar</button>
        </div>
      );
    }
    const dom = montar(<Lista />);
    await esperar();
    expect(dom.querySelectorAll(".cat").length).toBe(1);
    clic(dom.querySelector("#agregar"));
    await esperar(); await esperar();
    window.removeEventListener("wanderly:error-api", oyente);
    expect(avisos.length).toBe(1);
    expect(avisos[0]).toContain("No se pudo guardar la categoría");
    expect(avisos[0]).toContain("Slug ya existe");
    expect(dom.querySelectorAll(".cat").length).toBe(1);
  });
});
