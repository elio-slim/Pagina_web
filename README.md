# Wanderly — Tienda online de experiencias y destinos turísticos

Proyecto Fullstack (React + Spring Boot) para la **Evaluación Final Transversal (EFT)** de **DSY1104 – Desarrollo Fullstack II**.

## Stack

| Capa | Tecnología |
|------|------------|
| Frontend | React 18 + Vite + React Router |
| Backend | Spring Boot 3.3 + Spring Security + JWT |
| Base de datos | H2 (dev) / PostgreSQL (prod / Docker) |
| Documentación API | Swagger / OpenAPI (springdoc) |
| Contenedores | Docker + Docker Compose |

## Roles

- **ADMIN** — CRUD completo (productos, categorías, usuarios, órdenes)
- **VENDEDOR** — Solo lectura de productos y órdenes
- **CLIENTE** — Catálogo, carrito, crear y ver sus propias órdenes

Usuario admin por defecto (seed):

- Email: `admin@wanderly.cl`
- Password: `Admin1234!` (configurable con `WANDERLY_ADMIN_PASSWORD`)

---

## Opción 1 — Ejecutar con Docker (recomendado)

Requisitos: Docker Desktop o Docker Engine + Docker Compose v2.

```bash
# Desde la raíz del proyecto
docker compose up --build
```

Servicios:

| Servicio | URL |
|----------|-----|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:8080 |
| Swagger UI | http://localhost:8080/swagger-ui.html |
| PostgreSQL | localhost:5432 (user/pass/db: `wanderly`) |

Para detener:

```bash
docker compose down
# Con borrado de datos de BD:
docker compose down -v
```

### Variables útiles en `docker-compose.yml`

- `JWT_SECRET` — secreto JWT (≥ 32 caracteres)
- `WANDERLY_ADMIN_PASSWORD` — clave del admin inicial
- `CORS_ORIGINS` — orígenes permitidos
- `VITE_API_URL` — URL del backend que usa el frontend en build time

---

## Opción 2 — Desarrollo local (sin Docker)

### Backend

```bash
cd backend
# Perfil dev usa H2 en memoria
./mvnw spring-boot:run
# o con Maven instalado:
mvn spring-boot:run
```

Swagger: http://localhost:8080/swagger-ui.html  
H2 console: http://localhost:8080/h2-console

### Frontend

```bash
# En la raíz
cp .env.example .env   # VITE_API_URL=http://localhost:8080
npm ci
npm run dev            # http://localhost:5173
```

---

## Estructura del proyecto

```
├── backend/                 # Spring Boot
│   ├── src/main/java/cl/wanderly/
│   │   ├── controller/      # REST controllers
│   │   ├── service/         # Lógica de negocio
│   │   ├── model/           # Entidades JPA
│   │   ├── repository/
│   │   ├── security/        # JWT + SecurityConfig
│   │   ├── dto/
│   │   └── config/          # OpenAPI, DataInitializer
│   ├── Dockerfile
│   └── pom.xml
├── src/                     # Frontend React
│   ├── context/             # AuthContext, CartContext
│   ├── lib/api.js           # Cliente REST + refresh JWT
│   ├── admin/               # Panel administración
│   └── pages/
├── docs/entrega/            # Anexos de documentación
├── docker-compose.yml
├── Dockerfile               # Frontend (nginx)
└── nginx.conf
```

## API principal (`/api/v1`)

| Método | Ruta | Acceso |
|--------|------|--------|
| POST | `/auth/register` | Público |
| POST | `/auth/login` | Público |
| POST | `/auth/refresh` | Refresh token |
| GET | `/auth/me` | Autenticado |
| GET | `/productos` | Público |
| GET | `/productos/admin` | ADMIN, VENDEDOR |
| POST/PUT/DELETE | `/productos/**` | ADMIN |
| CRUD | `/categorias/**` | GET público / resto ADMIN |
| GET/POST | `/ordenes` | Autenticado (CLIENTE ve propias) |
| PUT/DELETE | `/ordenes/**` | ADMIN |
| CRUD | `/usuarios/**` | ADMIN |

## Documentación de la entrega

| Documento | Ubicación |
|-----------|-----------|
| ERS | `docs/entrega/Wanderly_ERS.docx` (versión Markdown: `docs/ERS.md`) |
| Manual de usuario | `docs/entrega/Wanderly_Manual_Usuario.docx` |
| Cobertura del testing | `docs/entrega/Wanderly_Cobertura_Testing.docx` (evidencias en `docs/evidencias/`) |
| Documentación de APIs | `docs/entrega/Wanderly_Documentacion_APIs.xlsx` |
| APIs e Integración | `docs/entrega/Wanderly_Documentacion_APIs_Integracion.docx` |
| Informe de integración backend–frontend | `docs/entrega/Wanderly_Informe_Integracion_Backend_Frontend.docx` |

## Seguridad

- JWT Access Token + Refresh Token con rotación de versión
- Contraseñas con BCrypt
- Autorización por roles en Spring Security y en el frontend
- CORS configurable
- `JWT_SECRET` y `DATABASE_PASSWORD` no tienen valor por defecto en el perfil `prod` (se exigen por variable de entorno); el perfil `dev` trae un secreto solo para desarrollo local
- Refresh token de un solo uso con rotación de versión: cada login o renovación invalida el refresh anterior del usuario (sesión única por usuario)
- Los tokens se guardan en `localStorage` para sobrevivir a recargas; es una decisión académica (en producción se preferiría cookie `HttpOnly`)

## Scripts útiles

```bash
# Frontend
npm run dev
npm run build
npm run test:jsdom      # 31 pruebas Karma + Jasmine
npm run test:coverage   # + informe de cobertura (coverage/index.html)

# Backend
cd backend && mvn test
cd backend && mvn package
```
