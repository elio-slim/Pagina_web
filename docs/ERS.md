# ERS — Especificación de Requisitos de Software

**Sistema:** Wanderly — tienda online de destinos, experiencias y paquetes turísticos
**Asignatura:** DSY1104 Desarrollo Fullstack II — Evaluación Final Transversal
**Arquitectura:** frontend React 18 (Vite, React Router, Bootstrap 5) + backend Spring Boot 3.3 (Java 17) con base de datos PostgreSQL (H2 en desarrollo), API REST documentada con Swagger y autenticación JWT.

## 1. Propósito y alcance

Wanderly permite explorar un catálogo de destinos y paquetes, buscarlos y filtrarlos, armar un carrito y generar una orden de compra. El sistema distingue tres roles (CLIENTE, VENDEDOR y ADMIN) y expone un panel administrativo para mantener productos, categorías, usuarios y órdenes.

Los datos (usuarios, productos, categorías y órdenes) se guardan en la base de datos del backend y se acceden solo mediante la API REST `/api/v1`. El pago es **simulado**: no hay pasarela de pago ni envío real de correos. El frontend puede ejecutarse además en un modo de demostración sin backend (`VITE_USE_BACKEND=false`) que solo permite navegar el catálogo con datos de ejemplo; en ese modo no hay registro ni inicio de sesión.

## 2. Perfiles de usuario

| Rol | Descripción | Permisos principales |
|-----|-------------|----------------------|
| Visitante | Usuario sin sesión | Consultar catálogo, destinos, experiencias, blogs y ofertas; registrarse; iniciar sesión |
| CLIENTE | Usuario registrado (rol por defecto del registro público) | Carrito, checkout, crear órdenes y consultar solo las propias |
| VENDEDOR | Personal de operaciones (lo asigna un ADMIN) | Lectura de todos los productos (incluidos inactivos) y de todas las órdenes; sin edición |
| ADMIN | Administrador | CRUD completo de productos, categorías y usuarios; cambiar estado y eliminar órdenes |

## 3. Requisitos funcionales

| Código | Requisito | Implementación |
|--------|-----------|----------------|
| RF-01 | Listar destinos y paquetes activos con nombre, tipo, país, precio e información descriptiva | `GET /productos` (público); páginas Destinos, Paquetes, Productos |
| RF-02 | Buscar por texto y filtrar/ordenar el catálogo por tipo y precio | Página Buscar y filtros del frontend |
| RF-03 | Mostrar el detalle de un producto y permitir agregarlo al carrito | `GET /productos/{id}`; páginas de detalle |
| RF-04 | Registrar cuentas (rol CLIENTE), iniciar y cerrar sesión | `POST /auth/register`, `POST /auth/login`; la sesión se restaura tras recargar con `GET /auth/me` |
| RF-05 | Mantener la sesión con tokens JWT: access token de corta duración y refresh token con rotación | `POST /auth/refresh`; el cliente reintenta automáticamente ante un 401 |
| RF-06 | Gestionar el carrito: agregar, cambiar cantidades (1 a 12 personas por línea), eliminar, vaciar y calcular el total | `CartContext` |
| RF-07 | Checkout: exigir sesión y validar nombre, teléfono, dirección, comuna y región antes de confirmar | Formulario Checkout con validaciones en JS |
| RF-08 | Crear una orden: validar existencia y estado de cada producto, comprobar stock, calcular subtotales y total, descontar stock y generar número de orden | `POST /ordenes` (transaccional) |
| RF-09 | Pago simulado con resultado aprobado o rechazado; un pago rechazado no crea orden y conserva el carrito | Páginas Pago correcto / Pago error |
| RF-10 | Consultar órdenes: el CLIENTE solo las propias; ADMIN y VENDEDOR todas | `GET /ordenes`, `GET /ordenes/{id}` |
| RF-11 | Cambiar el estado de una orden (PENDIENTE, CONFIRMADA, EN_PREPARACION, COMPLETADA, CANCELADA) y eliminarla; al cancelar o eliminar se repone el stock | `PUT` y `DELETE /ordenes/{id}` (ADMIN) |
| RF-12 | Administrar productos: crear, consultar, editar y eliminar; precio, stock, estado y categoría | `/productos/**` (ADMIN); `GET /productos/admin` (ADMIN y VENDEDOR) |
| RF-13 | Administrar categorías con nombre y slug único | `/categorias/**` (GET público, resto ADMIN) |
| RF-14 | Administrar usuarios: crear, editar, activar/desactivar, cambiar rol y eliminar | `/usuarios/**` (ADMIN) |
| RF-15 | Restringir en el frontend las rutas `/admin` (solo ADMIN) y `/vendedor` (solo VENDEDOR) | `AdminLayout`, `VendedorPanel` |
| RF-16 | Informar al usuario cuando el servidor rechaza una operación del panel y recargar los datos reales | Aviso con `role="alert"` en el panel y recarga desde la API |
| RF-17 | Documentar la API en Swagger UI con autorización Bearer | `/swagger-ui.html` |

## 4. Requisitos no funcionales

| Código | Requisito |
|--------|-----------|
| RNF-01 Usabilidad | Interfaz responsiva (Bootstrap 5) para escritorio y móvil; formularios con etiquetas asociadas, `autocomplete`, sugerencias y mensajes de error específicos junto al campo |
| RNF-02 Compatibilidad | React 18, Vite, React Router, Spring Boot 3.3, Java 17, PostgreSQL 16 |
| RNF-03 Mantenibilidad | Frontend separado en páginas, componentes, contexto, hooks y utilidades; backend en capas controlador, servicio, repositorio y DTO, con manejo global de errores |
| RNF-04 Seguridad — autenticación | Contraseñas con BCrypt; JWT firmado (HMAC) con access token de 1 h y refresh token de 7 días; el refresh token es de un solo uso (rotación por versión), por lo que cada login o renovación invalida el refresh anterior del usuario (sesión única) |
| RNF-05 Seguridad — autorización | Reglas por rol en Spring Security y `@PreAuthorize`; CORS configurable; el secreto JWT y la clave de la base de datos se entregan por variables de entorno en producción |
| RNF-06 Seguridad — limitaciones conocidas | Los tokens se guardan en `localStorage` (decisión académica; en producción se recomienda cookie `HttpOnly`); no hay pasarela de pago real |
| RNF-07 Despliegue | Docker Compose con tres servicios (PostgreSQL, backend y frontend con nginx) |
| RNF-08 Pruebas | 31 pruebas unitarias del frontend con Karma + Jasmine y cobertura medida con Istanbul; 3 pruebas unitarias JUnit del componente JWT del backend |

## 5. Reglas de negocio

1. Solo los productos activos aparecen en el catálogo público; ADMIN y VENDEDOR ven también los inactivos.
2. El precio debe ser mayor o igual a 0,01 y el stock un entero no negativo.
3. La cantidad por línea de orden es de al menos 1 (backend) y de 1 a 12 personas en el carrito (frontend).
4. Una orden solo se crea con sesión activa, productos activos y stock suficiente; si no hay stock el servidor responde 409 y no se guarda nada.
5. Al crear una orden se descuenta el stock; al cancelarla o eliminarla se repone. Una orden cancelada no puede reactivarse.
6. Un CLIENTE solo puede consultar sus propias órdenes.
7. El correo de usuario y el código de producto son únicos; el slug de categoría es único.
8. No se pueden eliminar registros relacionados con otros datos (por ejemplo, un producto con órdenes): el servidor responde 409.
9. El registro público siempre crea cuentas con rol CLIENTE; los roles ADMIN y VENDEDOR solo los asigna un ADMIN.
10. Un ADMIN no puede eliminarse, desactivarse ni quitarse su propio rol.
11. La contraseña tiene entre 8 y 72 caracteres.

## 6. Modelo de datos

| Entidad | Campos principales | Relaciones |
|---------|--------------------|------------|
| Usuario | nombre, email (único), password (BCrypt), rol, activo, versión del refresh token | 1 a N con Orden |
| Categoría | nombre, slug (único), descripción | 1 a N con Producto |
| Producto | código (único), nombre, tipo, país, precio, imagen, resumen, duración, stock, activo | N a 1 con Categoría |
| Orden | número (WDL-…), fecha, estado, total, dirección, comuna, región | N a 1 con Usuario; 1 a N con DetalleOrden |
| DetalleOrden | cantidad, precio unitario, subtotal | N a 1 con Orden y con Producto |

## 7. Restricciones y supuestos

- El backend debe estar en ejecución para registrarse, iniciar sesión, comprar o administrar datos.
- El pago y el envío del resumen por correo son simulados.
- Se requiere Node.js 22.22.2 o superior y Java 17 para ejecución local, o Docker con Compose v2.

## 8. Criterios de aceptación

- `docker compose up --build` levanta base de datos, backend y frontend sin errores.
- `npm run build` finaliza sin errores y `npm run test:jsdom` termina con las 31 pruebas en SUCCESS.
- Un cliente puede registrarse, iniciar sesión, comprar y ver su orden; no puede abrir `/admin` ni consultar órdenes ajenas.
- Un ADMIN puede crear, editar y eliminar productos, categorías y usuarios; si el servidor rechaza una operación, el panel muestra el error y recupera los datos reales.
- Una compra sin stock suficiente responde 409 y no descuenta stock; cancelar una orden lo repone.
- Los endpoints están disponibles y se pueden probar en Swagger con el botón Authorize.
- Tras recargar la página con una sesión activa, el usuario sigue autenticado; si el refresh token falla, la sesión se cierra.
