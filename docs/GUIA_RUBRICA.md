# Guía para la presentación (EP3 DSY1104) — dónde está cada indicador

## IE3.1 Backend + base de datos + lógica de negocio
- Modelos JPA: `backend/.../model/` (Usuario, Producto, Categoria, Orden, DetalleOrden, Rol).
- BD: PostgreSQL en Docker (perfil `prod`), H2 en memoria en desarrollo (perfil `dev`).
- Lógica de negocio: `OrdenService` valida producto activo y stock, descuenta stock al crear la orden, calcula subtotales y total, repone stock al cancelar o eliminar, y bloquea reactivar órdenes canceladas.

## IE3.2.1 API REST + Swagger
- Controladores en `controller/`, rutas bajo `/api/v1`. CRUD de productos, categorías, usuarios y órdenes.
- Swagger UI: `/swagger-ui.html` (springdoc).
- DTOs con validación (`ApiDtos`) y errores uniformes (`GlobalExceptionHandler`: 400, 401, 404, 409).

## IE3.2.2 Integración front ↔ back
- `src/lib/api.js`: cliente `fetch` único; agrega `Authorization: Bearer`, renueva el token ante 401 y reintenta la petición.
- Flujo: React → `api()` → Spring (`JwtAuthFilter` → controlador → servicio → repositorio → BD) → JSON → estado de React.
- Catálogo: `sincronizarCatalogo()` carga productos y categorías al iniciar. Compra: `CartContext.confirmarCompra` → `POST /api/v1/ordenes`.
- CORS configurado por variable `CORS_ORIGINS`.

## IE3.3.1 / IE3.3.4 Autenticación JWT con roles (backend)
- `JwtUtil`: firma HMAC con secreto ≥ 32 bytes (si no, la app no arranca). Access token de 1 h y refresh de 7 días, con claim `tipo` para que uno no sirva como el otro.
- Refresh con rotación: cada login/renovación incrementa `refreshTokenVersion` del usuario; un refresh antiguo deja de ser válido.
- `SecurityConfig`: sin sesión (stateless), BCrypt, rutas por rol (ADMIN, VENDEDOR, CLIENTE). Sin token → 401; rol insuficiente → 403.
- Roles: CLIENTE compra y ve sus órdenes; VENDEDOR solo consulta productos y órdenes; ADMIN administra todo.
- Limitación a mencionar con honestidad: el login en otro dispositivo invalida el refresh token anterior.

## IE3.3.2 / IE3.3.5 Gestión de sesiones (frontend)
- `AuthContext`: guarda access y refresh token en `localStorage`, así la sesión sobrevive a recargas.
- Al cargar, `/api/v1/auth/me` revalida el token y refresca el rol real desde el servidor.
- Si la renovación falla se emite `wanderly:sesion-expirada` y se limpia la sesión.
- Limitación a mencionar: `localStorage` es accesible por JavaScript (riesgo XSS); la alternativa más segura es una cookie HttpOnly.

## IE3.3.3 / IE3.3.6 Restricciones de acceso (frontend)
- `AdminLayout`: solo ADMIN; `VendedorPanel`: solo VENDEDOR. Ambos esperan `cargandoSesion` y redirigen o muestran "Acceso restringido".
- Helpers de rol en `src/lib/usuarios.js`. Ejemplos de interfaces restringidas: `/admin/*`, `/admin/usuarios`, `/vendedor`.
- Idea clave: el frontend solo oculta interfaces; la seguridad real la impone el backend (403/401), aunque alguien edite `localStorage`.
