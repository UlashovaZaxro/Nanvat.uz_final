FROM node:20-alpine

WORKDIR /app

# Prisma needs OpenSSL + glibc compat on Alpine to load its query engine
RUN apk add --no-cache openssl libc6-compat

# Install deps (cached layer)
COPY package*.json ./
RUN npm install

# Prisma schema needed before generate
COPY prisma ./prisma
RUN npx prisma generate

# App source
COPY . .

EXPOSE 4000

# On boot: sync the schema to the DB, seed, then start.
# We use `db push` (not `migrate deploy`) because this scaffold ships no
# migration files — `migrate deploy` would be a silent no-op and leave the
# database empty. `db push` always reconciles the schema, creating tables.
CMD ["sh", "-c", "npx prisma db push --accept-data-loss --skip-generate; node src/seed.js || true; node src/index.js"]
