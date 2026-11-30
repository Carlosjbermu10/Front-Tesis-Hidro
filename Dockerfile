# --- ETAPA 1: Compilación de React + Vite ---
FROM node:24-alpine AS builder

WORKDIR /app

# Copiamos los manifiestos e instalamos dependencias
COPY package*.json ./
RUN npm install

# Copiamos el código fuente del frontend
COPY . .

# Permitimos pasar la URL de la API al momento de construir (opcional)
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

# Generamos la carpeta /app/dist lista para producción
RUN npm run build

# --- ETAPA 2: Servidor web Nginx ultraligero ---
FROM nginx:alpine

# Copiamos solo la carpeta dist compilada en la Etapa 1
COPY --from=builder /app/dist /usr/share/nginx/html

# Reemplazamos la configuración por defecto de Nginx con la tuya
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Nginx escucha tráfico web en el puerto 80
EXPOSE 80

# Arrancamos Nginx en primer plano para mantener vivo el contenedor
CMD ["nginx", "-g", "daemon off;"]