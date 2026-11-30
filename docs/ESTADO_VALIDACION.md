# Estado de validación técnica — Wanderly

Fecha: 30 de noviembre de 2026

## Qué está verificado y qué no

| Indicador | Implementado | Verificado ejecutando |
|-----------|--------------|-----------------------|
| IE3.1.1 Backend + BD + lógica de negocio | Sí (JPA, PostgreSQL/H2, control de stock, seed) | Pendiente: levantar con Docker |
| IE3.2.1 API REST + Swagger | Sí (CRUD productos, categorías, usuarios, órdenes) | Pendiente: probar en Swagger |
| IE3.2.2 Integración front ↔ back | Sí (`src/lib/api.js`, `adminStore.js`, `CartContext`) | Pendiente: probar en navegador |
| IE3.3.1 JWT + roles (backend) | Sí (access + refresh con rotación, 401/403 diferenciados) | Solo `JwtUtilTest` escrito; no ejecutado |
| IE3.3.2 Sesiones en frontend | Sí (token en localStorage, revalidación con `/auth/me`, renovación automática ante 401) | Pendiente: probar recarga de página |
| IE3.3.3 Restricciones de acceso frontend | Sí (guards en `AdminLayout` y `VendedorPanel`, esperan verificación de sesión) | Pendiente: probar por rol |
| Frontend: build y pruebas | Sí | **Sí**: `npm run build` OK y 10/10 pruebas Jasmine/Karma |
| Docker | Sí (compose + Dockerfiles + PostgreSQL) | Pendiente: `docker compose up --build` |

## Correcciones de esta versión

- Sin token o con token vencido el backend responde **401** (antes 403), por lo que la renovación automática del frontend ahora se activa.
- Credenciales incorrectas responden 401 con mensaje claro.
- Borrar un registro con relaciones (usuario/producto/categoría con órdenes) responde 409 en vez de 500.
- Un administrador no puede eliminarse, desactivarse ni quitarse el rol a sí mismo.
- Las rutas `/admin` y `/vendedor` esperan la verificación de sesión antes de decidir.

## Cómo levantar el stack completo

```bash
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend + Swagger: http://localhost:8080/swagger-ui.html
- Admin: `admin@wanderly.cl` / `Admin1234!`

## Pendiente antes de entregar

1. Ejecutar el stack y probar: login, renovación de token, crear orden como CLIENTE, acciones de ADMIN y denegación a CLIENTE/VENDEDOR.
2. Tomar capturas **reales** para el Manual de Usuario (Anexo 4) y quitar la marca de borrador.
3. Ejecutar `mvn test` y `npm run test:jsdom` y guardar la evidencia.
4. Publicar dos repositorios GitHub públicos (frontend y backend) y entregar ambos comprimidos.

Una revisión estática no sustituye las pruebas de ejecución: no presentes como aprobado lo que no hayas corrido.
