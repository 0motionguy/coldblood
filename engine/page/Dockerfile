# Builds wasm/page.wasm.br from source, in a box of its own, from the root of this repository:
#   docker build -f engine/page/Dockerfile -o wasm engine
FROM node:22-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl clang-16 lld-16 libc6-dev binaryen=108-1 >/dev/null \
 && ln -s /usr/bin/clang-16 /usr/local/bin/clang && ln -s /usr/bin/wasm-ld-16 /usr/local/bin/wasm-ld
# Blood 0.0.30 (anomalyco/blood, MIT)
RUN curl -fsSL https://github.com/anomalyco/blood/releases/download/v0.0.30/blood-0.0.30-linux-x86_64.tar.gz -o /tmp/blood.tgz \
 && echo "634709a5df3dcea0b6922ad6d48c426cfe92987f1457c4a13e678ab4915cf1ab  /tmp/blood.tgz" | sha256sum -c - && mkdir -p /opt/blood && tar -xzf /tmp/blood.tgz -C /opt/blood
ENV PATH=/opt/blood:/usr/local/bin:/usr/bin:/bin
COPY page/ /page/
COPY harden-wasm.mjs /
WORKDIR /page
RUN blood check && blood test && blood build pagetext --target wasm32-unknown-unknown --emit cdylib --opt 3 -o /plain.wasm \
 && wasm-opt -O4 --enable-simd --enable-bulk-memory --enable-sign-ext --enable-nontrapping-float-to-int --enable-mutable-globals /plain.wasm -o /optimized.wasm \
 && node /harden-wasm.mjs /optimized.wasm /page.wasm \
 && node -e 'const f = require("fs"); f.writeFileSync("/page.wasm.br", require("zlib").brotliCompressSync(f.readFileSync("/page.wasm")))'
FROM scratch
COPY --from=build /page.wasm.br /
