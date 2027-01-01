# Builds wasm/judge.wasm.br from source, in a box of its own, from the root of this repository:
#   docker build -f engine/judge/Dockerfile -o wasm engine
FROM node:22-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl clang-16 lld-16 libc6-dev >/dev/null \
 && ln -s /usr/bin/clang-16 /usr/local/bin/clang && ln -s /usr/bin/wasm-ld-16 /usr/local/bin/wasm-ld
# Blood 0.0.26 (anomalyco/blood), MIT
RUN curl -fsSL https://github.com/anomalyco/blood/releases/download/v0.0.26/blood-0.0.26-linux-x86_64.tar.gz -o /tmp/blood.tgz \
 && echo "48d8559540831112ae35d5699db990eec5176566eee8e3ac29505fd34e62c1e6  /tmp/blood.tgz" | sha256sum -c - && mkdir -p /opt/blood && tar -xzf /tmp/blood.tgz -C /opt/blood
ENV PATH=/opt/blood:/usr/local/bin:/usr/bin:/bin
WORKDIR /w
COPY judge/package.blood judge/main.blood judge/trees.blood ./
COPY harden-wasm.mjs /
RUN blood check && blood test && blood build judge --target wasm32-unknown-unknown --emit cdylib --lto thin --opt 2 -o /plain.wasm \
 && node /harden-wasm.mjs /plain.wasm /judge.wasm \
 && node -e 'const f = require("fs"); f.writeFileSync("/judge.wasm.br", require("zlib").brotliCompressSync(f.readFileSync("/judge.wasm")))'
FROM scratch
COPY --from=build /judge.wasm.br /
