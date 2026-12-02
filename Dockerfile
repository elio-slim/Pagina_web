# ===== Build frontend =====
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
ARG VITE_API_URL=http://localhost:8080
ARG VITE_USE_BACKEND=true
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_USE_BACKEND=$VITE_USE_BACKEND
RUN npm run build

# ===== Serve with nginx =====
FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost/ >/dev/null 2>&1 || exit 1
CMD ["nginx", "-g", "daemon off;"]
