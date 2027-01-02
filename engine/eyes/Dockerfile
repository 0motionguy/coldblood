# Builds wasm/eyes.wasm.br from source, in a box of its own, from the root of this repository:
#   docker build -f engine/eyes/Dockerfile -o wasm engine
FROM node:22-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl clang-16 lld-16 libc6-dev >/dev/null \
 && ln -s /usr/bin/clang-16 /usr/local/bin/clang && ln -s /usr/bin/wasm-ld-16 /usr/local/bin/wasm-ld
# Blood 0.0.30 (anomalyco/blood, MIT)
RUN curl -fsSL https://github.com/anomalyco/blood/releases/download/v0.0.30/blood-0.0.30-linux-x86_64.tar.gz -o /tmp/blood.tgz \
 && echo "634709a5df3dcea0b6922ad6d48c426cfe92987f1457c4a13e678ab4915cf1ab  /tmp/blood.tgz" | sha256sum -c - && mkdir -p /opt/blood && tar -xzf /tmp/blood.tgz -C /opt/blood
ENV PATH=/opt/blood:/usr/local/bin:/usr/bin:/bin
# The two networks: sumoOCR-tiny (docsumo, Apache 2.0, made of PP-OCRv6 tiny by PaddlePaddle, Apache 2.0) at one commit
RUN S=09471fb1612668491f9904a14e0407e76d7aaae8/sumoocr/models && cd / && curl -fsSL "https://media.githubusercontent.com/media/docsumo/sumoOCR-tiny/$S/{det,rec}.onnx" -o '/#1.onnx' \
 && curl -fsSL https://raw.githubusercontent.com/docsumo/sumoOCR-tiny/$S/rec.classes.json -o /rec.classes.json \
 && echo "78bed24595282cb897e1cd51e09fb620b85a0f8a7551d81cd640c49e933bf86e  /det.onnx" | sha256sum -c - && echo "8db35a6113fab67651cda4f146899ca8fc4a0475d95f324b03964ec6519d2d2d  /rec.onnx" | sha256sum -c -
# The sources it builds on, each at one commit, and ours between them: engine/lay.mjs
COPY . /engine/
RUN node /engine/lay.mjs eyes /eyes
WORKDIR /eyes
RUN blood check && blood test paper eyes sheet && blood build doors --target wasm32-unknown-unknown --emit cdylib --lto thin --opt 3 -o /plain.wasm \
 && node /engine/harden-wasm.mjs /plain.wasm /sealed.wasm && node /engine/eyes/pack.mjs /det.onnx /rec.onnx /rec.classes.json /sealed.wasm /eyes.wasm \
 && node -e 'const f = require("fs"); f.writeFileSync("/eyes.wasm.br", require("zlib").brotliCompressSync(f.readFileSync("/eyes.wasm")))'
FROM scratch
COPY --from=build /eyes.wasm.br /
