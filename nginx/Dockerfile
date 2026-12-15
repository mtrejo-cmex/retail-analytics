FROM nginxinc/nginx-unprivileged:1.27-alpine

USER root
RUN rm -rf /etc/nginx/conf.d/*

COPY --chown=101:101 nginx.conf /etc/nginx/nginx.conf
RUN chmod a-w /etc/nginx/nginx.conf

USER 101

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q --spider http://127.0.0.1:8080/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]