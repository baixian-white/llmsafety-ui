ARG NGINX_IMAGE=nginx@sha256:970364228b1e4f932abc22d321932816782cca8a20b85a77552a7cfe9acfb3b5
FROM ${NGINX_IMAGE}
ARG SOURCE_REVISION=unknown
ARG SOURCE_SNAPSHOT=unknown
LABEL org.opencontainers.image.title="LLM Safety Teaching Platform" \
      org.opencontainers.image.revision="${SOURCE_REVISION}" \
      io.llmsafety.source-snapshot="${SOURCE_SNAPSHOT}"
COPY deploy/nginx.conf /etc/nginx/nginx.conf
COPY index/ /usr/share/nginx/html/
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
