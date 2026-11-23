# syntax=docker/dockerfile:1
# Backend image: compiles TypeScript, then runs the compiled server.
# Prisma's CLI stays in the image because the schema is applied on deploy (`prisma db push`).
FROM node:22-slim

# OpenSSL is required by Prisma's query engine; build tools by bcrypt's native module fallback.
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# prisma.config.ts reads DATABASE_URL even though generating the client never connects to it.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npm run build

ENV NODE_ENV=production
EXPOSE 5000
CMD ["npm", "start"]
