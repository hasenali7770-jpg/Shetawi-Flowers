#!/bin/sh
# Migrations run as a release step (section 16); in docker-compose the API container runs them on boot.
set -e
if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
  ./node_modules/.bin/prisma migrate deploy
fi
if [ "${RUN_SEED:-false}" = "true" ]; then
  if [ "$APP_ENV" = "production" ]; then echo "refusing to seed demo data in production"; else SEED_PATH=/seed/seed.json node dist/prisma/seed.js; fi
fi
exec node dist/src/main.js
