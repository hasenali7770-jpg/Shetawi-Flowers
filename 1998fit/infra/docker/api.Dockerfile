# syntax=docker/dockerfile:1.7
FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc turbo.json tsconfig.base.json ./
COPY packages/core/package.json packages/core/
COPY packages/i18n/package.json packages/i18n/
COPY packages/brand/package.json packages/brand/
COPY apps/api/package.json apps/api/
# Optional extra CA for TLS-intercepting proxies: docker build --secret id=extra_ca,src=/path/ca.pem
RUN --mount=type=secret,id=extra_ca,required=false if [ -f /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca; fi; pnpm install --frozen-lockfile --filter @1998fit/api...
COPY packages/core packages/core
COPY packages/i18n packages/i18n
COPY apps/api apps/api
COPY seed seed
RUN --mount=type=secret,id=extra_ca,required=false if [ -f /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca; fi; \
    pnpm --filter @1998fit/core build && pnpm --filter @1998fit/api build \
 && pnpm --filter @1998fit/api deploy --prod --legacy /out \
 && cp -r apps/api/dist apps/api/prisma /out/ && cp -r seed /seed \
 && cd /out && ./node_modules/.bin/prisma generate

FROM base AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /out /app
COPY --from=build --chown=node:node /seed /seed
COPY infra/docker/api-entrypoint.sh /entrypoint.sh
USER node
EXPOSE 3000
ENTRYPOINT ["/entrypoint.sh"]
