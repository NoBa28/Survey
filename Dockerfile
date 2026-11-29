# ---------- Build ----------
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Placeholders for the build analysis only; the real values are checked at runtime.
RUN ORIGIN=http://localhost BETTER_AUTH_SECRET=build-only-placeholder-not-used-at-runtime \
    OWNER_EMAIL=build@placeholder.invalid \
    npm run build && npm prune --omit=dev

# ---------- Runtime ----------
FROM node:24-slim
WORKDIR /app
# BODY_SIZE_LIMIT matches the API limit (large surveys in the editor)
ENV NODE_ENV=production PORT=3000 DATABASE_URL=/data/survey.db BODY_SIZE_LIMIT=1M
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY --from=build /app/drizzle ./drizzle
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://localhost:3000/login').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "build"]
