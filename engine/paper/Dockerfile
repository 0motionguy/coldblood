# Builds wasm/paper.wasm.br from source, in a box of its own, from the root of this repository (three to five minutes, about 1 GB of memory):
#   docker build -f engine/paper/Dockerfile -o wasm engine
FROM node:22-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl clang-16 lld-16 libc6-dev >/dev/null \
 && ln -s /usr/bin/clang-16 /usr/local/bin/clang && ln -s /usr/bin/wasm-ld-16 /usr/local/bin/wasm-ld
# Blood 0.0.28 (anomalyco/blood, MIT)
RUN curl -fsSL https://github.com/anomalyco/blood/releases/download/v0.0.28/blood-0.0.28-linux-x86_64.tar.gz -o /tmp/blood.tgz \
 && echo "6722f48ec0407017595c0539682077132385607710f1657e3766884a6483365b  /tmp/blood.tgz" | sha256sum -c - && mkdir -p /opt/blood && tar -xzf /tmp/blood.tgz -C /opt/blood
ENV PATH=/opt/blood:/usr/local/bin:/usr/bin:/bin
# bloodparse 0.2.0 (doug-andrade/bloodparse, Apache-2.0) at one commit, and out of it the part that reads PDFs by itself
RUN mkdir /up && curl -fsSL https://github.com/doug-andrade/bloodparse/archive/5737cc9cd3d76a65ff956a6a585fd3b8e8e22045.tar.gz | tar -xz -C /up --strip-components=1
COPY paper/ /paper/
COPY harden-wasm.mjs /
WORKDIR /paper
RUN node lay.mjs /up/src src keep.txt && mv coldblood.blood heads.blood pipes.blood src/
# (its layout calls itself for what lies inside of each other: 4 MB for that instead of one)
RUN printf '#!/bin/sh\nexec wasm-ld "$@" -z stack-size=4194304\n' > /ld.sh && chmod +x /ld.sh
RUN BLOOD_WASM_LD=/ld.sh blood build bloodparse.paper_read --target wasm32-unknown-unknown --emit cdylib --opt 2 -o /plain.wasm \
 && node /harden-wasm.mjs /plain.wasm /paper.wasm \
 && node -e 'const f = require("fs"); f.writeFileSync("/paper.wasm.br", require("zlib").brotliCompressSync(f.readFileSync("/paper.wasm")))'
FROM scratch
COPY --from=build /paper.wasm.br /
