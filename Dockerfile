FROM node:22-slim AS build
WORKDIR /srv
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-slim
ARG APP_VERSION=dev
ARG GIT_SHA=
LABEL org.opencontainers.image.title="NapfNotiz" \
      org.opencontainers.image.description="Merken, welches Futter welches Tier mag, mit Erinnerungen an Impfungen und Vorsorge. Self-Hosting." \
      org.opencontainers.image.source="https://github.com/teitech/NapfNotiz" \
      org.opencontainers.image.licenses="AGPL-3.0-only" \
      org.opencontainers.image.version="${APP_VERSION}" \
      org.opencontainers.image.revision="${GIT_SHA}"
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 APP_VERSION=${APP_VERSION} GIT_SHA=${GIT_SHA}
WORKDIR /srv
COPY --from=build /srv/.next/standalone ./
COPY --from=build /srv/.next/static ./.next/static
COPY --from=build /srv/public ./public
COPY --from=build /srv/drizzle ./drizzle
COPY --from=build /srv/LICENSE ./LICENSE
USER 10001
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "server.js"]
