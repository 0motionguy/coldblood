# Builds wasm/mcp.wasm.br from source, in a box of its own, from the root of this repository:
#   docker build -f engine/mcp/Dockerfile -o wasm engine
FROM node:22-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl clang-16 lld-16 libc6-dev >/dev/null \
 && ln -s /usr/bin/clang-16 /usr/local/bin/clang && ln -s /usr/bin/wasm-ld-16 /usr/local/bin/wasm-ld
# Blood 0.0.30 (anomalyco/blood, MIT)
RUN curl -fsSL https://github.com/anomalyco/blood/releases/download/v0.0.30/blood-0.0.30-linux-x86_64.tar.gz -o /tmp/blood.tgz \
 && echo "634709a5df3dcea0b6922ad6d48c426cfe92987f1457c4a13e678ab4915cf1ab  /tmp/blood.tgz" | sha256sum -c - && mkdir -p /opt/blood && tar -xzf /tmp/blood.tgz -C /opt/blood
ENV PATH=/opt/blood:/usr/local/bin:/usr/bin:/bin
# Blood's own core for this protocol, two packages of its repository at the commit of that release, without their tests, their client and what needs a network
RUN cd / && for f in mcp/catalog mcp/error mcp/frame mcp/input mcp/package mcp/schema mcp/session mcp/subscriptions mcp/types mcp/version jsonrpc/client jsonrpc/encode jsonrpc/package jsonrpc/parse jsonrpc/server jsonrpc/types; do \
   curl -fsSL --create-dirs -o /w/$f.blood https://raw.githubusercontent.com/anomalyco/blood/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/pkg/$f.blood || exit 1; done
WORKDIR /w
COPY mcp/workspace.blood ./
COPY mcp/package.blood mcp/door.blood mcp/arguments.blood door/
COPY harden-wasm.mjs /
RUN cd door && blood check && blood test && blood build door --target wasm32-unknown-unknown --emit cdylib --opt 2 -o /plain.wasm \
 && node /harden-wasm.mjs /plain.wasm /mcp.wasm \
 && node -e 'const f = require("fs"); f.writeFileSync("/mcp.wasm.br", require("zlib").brotliCompressSync(f.readFileSync("/mcp.wasm")))'
FROM scratch
COPY --from=build /mcp.wasm.br /
