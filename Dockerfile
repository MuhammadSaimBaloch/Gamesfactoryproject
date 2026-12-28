FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS nodebase
FROM nodebase AS build
WORKDIR /app
RUN npm install --global --ignore-scripts pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN echo node-linker=hoisted > .npmrc && pnpm install --frozen-lockfile --ignore-scripts
COPY tsconfig.json vite.config.ts react-router.config.ts ./
COPY app/ ./app/
COPY scripts/build-aws.mjs scripts/optimize-images.mjs ./scripts/
COPY aws/ ./aws/
COPY db/schema/ ./db/schema/
COPY db/migrations/*.sql ./db/migrations/
COPY db/initial-catalogue.sql db/showcase-catalogue.sql db/category-transparent-images.sql db/platform-catalogue.sql ./db/
COPY db/inventory-image-sources.json ./db/
COPY public/ ./public/
RUN pnpm run build:aws

FROM nodebase AS check
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/build-aws/client ./build-aws/client
COPY --from=build /app/build-aws/server ./build-aws/server
COPY --from=build /app/build-aws/catalogue.sqlite ./build-aws/catalogue.sqlite
COPY aws/server.mjs aws/catalogue.mjs aws/preview.test.mjs ./aws/
USER node
RUN node --test aws/preview.test.mjs

FROM nodebase AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=8080 BIND_ADDRESS=0.0.0.0
COPY --from=check /app/build-aws ./build-aws
COPY --from=check /app/aws/server.mjs /app/aws/catalogue.mjs ./aws/
USER node
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=4s --start-period=10s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:8080/health',{signal:AbortSignal.timeout(2500),redirect:'error'}).then(async r=>process.exit(r.status===200 && (await r.text()).trim()==='ok'?0:1)).catch(()=>process.exit(1))"]
CMD ["node","aws/server.mjs"]
