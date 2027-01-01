FROM node:22-bookworm-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e AS node
WORKDIR /app

FROM node AS build
COPY package.json package-lock.json tsconfig.json tsconfig.build.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY src/ src/
RUN npm run build

FROM node
COPY package.json LICENSE NOTICES.md ./
COPY engine/licenses/ engine/licenses/
COPY --from=build /app/dist/engine.js /app/dist/engines.js /app/dist/seen.js /app/dist/page.js /app/dist/foot.js /app/dist/look.js /app/dist/judge.js dist/
COPY wasm/page.wasm.br wasm/site.wasm.br wasm/judge.wasm.br wasm/
COPY worker/client.mjs worker/reader.mjs worker/
RUN mkdir /jobs && chown node:node /jobs
USER node
CMD ["node", "worker/reader.mjs"]
