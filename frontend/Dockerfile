FROM node:20-alpine AS builder

WORKDIR /build

COPY package*.json ./
RUN npm ci --ignore-scripts

COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

USER root
RUN rm -rf /usr/share/nginx/html/* /etc/nginx/conf.d/*

COPY --chown=101:101 nginx-spa.conf /etc/nginx/nginx.conf
# Copiamos el dist directamente a la subruta /retail-analytics
COPY --from=builder --chown=101:101 /build/dist /usr/share/nginx/html/retail-analytics

RUN chmod -R a-w /usr/share/nginx/html /etc/nginx/nginx.conf

USER 101

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q --spider http://127.0.0.1:8080/retail-analytics/ || exit 1

CMD ["nginx", "-g", "daemon off;"]