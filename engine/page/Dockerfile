# Builds wasm/page.wasm.br from source, in a box of its own, from the root of this repository:
#   docker build -f engine/page/Dockerfile -o wasm engine
FROM node:22-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl clang-16 lld-16 libc6-dev >/dev/null \
 && ln -s /usr/bin/clang-16 /usr/local/bin/clang && ln -s /usr/bin/wasm-ld-16 /usr/local/bin/wasm-ld
# Blood 0.0.25 (anomalyco/blood, MIT)
RUN curl -fsSL https://github.com/anomalyco/blood/releases/download/v0.0.25/blood-0.0.25-linux-x86_64.tar.gz -o /tmp/blood.tgz \
 && echo "0c5e90877eda2a174500dbe02f37b35b0c5e771a7e60919b3eb42cb517fd7e84  /tmp/blood.tgz" | sha256sum -c - && mkdir -p /opt/blood && tar -xzf /tmp/blood.tgz -C /opt/blood
ENV PATH=/opt/blood:/usr/local/bin:/usr/bin:/bin
COPY page/ /page/
COPY harden-wasm.mjs /
WORKDIR /page
RUN blood check && blood test && blood build pagetext --target wasm32-unknown-unknown --emit cdylib --opt 2 -o /plain.wasm \
 && node /harden-wasm.mjs /plain.wasm /page.wasm \
 && node -e 'const f = require("fs"); f.writeFileSync("/page.wasm.br", require("zlib").brotliCompressSync(f.readFileSync("/page.wasm")))'
FROM scratch
COPY --from=build /page.wasm.br /
