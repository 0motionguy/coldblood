# Builds wasm/paper.wasm.br from source, in a box of its own, from the root of this repository (three to five minutes, about 1 GB of memory):
#   docker build -f engine/paper/Dockerfile -o wasm engine
FROM node:22-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl clang-16 lld-16 libc6-dev >/dev/null \
 && ln -s /usr/bin/clang-16 /usr/local/bin/clang && ln -s /usr/bin/wasm-ld-16 /usr/local/bin/wasm-ld
# Blood 0.0.30 (anomalyco/blood, MIT)
RUN curl -fsSL https://github.com/anomalyco/blood/releases/download/v0.0.30/blood-0.0.30-linux-x86_64.tar.gz -o /tmp/blood.tgz \
 && echo "634709a5df3dcea0b6922ad6d48c426cfe92987f1457c4a13e678ab4915cf1ab  /tmp/blood.tgz" | sha256sum -c - && mkdir -p /opt/blood && tar -xzf /tmp/blood.tgz -C /opt/blood
ENV PATH=/opt/blood:/usr/local/bin:/usr/bin:/bin
# The sources it builds on, each at one commit, and ours between them: engine/lay.mjs
COPY . /engine/
RUN node /engine/lay.mjs paper /paper
WORKDIR /paper
# (its layout calls itself for what lies inside of each other: 4 MB for that instead of one)
RUN printf '#!/bin/sh\nexec wasm-ld "$@" -z stack-size=4194304\n' > /ld.sh && chmod +x /ld.sh
RUN blood test && BLOOD_WASM_LD=/ld.sh blood build bloodparse.paper_read --target wasm32-unknown-unknown --emit cdylib --opt 2 -o /plain.wasm \
 && node /engine/harden-wasm.mjs /plain.wasm /paper.wasm \
 && node -e 'const f = require("fs"); f.writeFileSync("/paper.wasm.br", require("zlib").brotliCompressSync(f.readFileSync("/paper.wasm")))'
FROM scratch
COPY --from=build /paper.wasm.br /
