# Builds wasm/eyes.wasm.br from source, in a box of its own, from the root of this repository:
#   docker build -f engine/eyes/Dockerfile -o wasm engine
FROM node:22-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl clang-16 lld-16 libc6-dev >/dev/null \
 && ln -s /usr/bin/clang-16 /usr/local/bin/clang && ln -s /usr/bin/wasm-ld-16 /usr/local/bin/wasm-ld
# Blood 0.0.30 (anomalyco/blood, MIT)
RUN curl -fsSL https://github.com/anomalyco/blood/releases/download/v0.0.30/blood-0.0.30-linux-x86_64.tar.gz -o /tmp/blood.tgz \
 && echo "634709a5df3dcea0b6922ad6d48c426cfe92987f1457c4a13e678ab4915cf1ab  /tmp/blood.tgz" | sha256sum -c - && mkdir -p /opt/blood && tar -xzf /tmp/blood.tgz -C /opt/blood
ENV PATH=/opt/blood:/usr/local/bin:/usr/bin:/bin
# What opens a PDF: pdfsheaf (Hilani/pdfsheaf, BSD 3-Clause) at one commit, as in engine/pdf
RUN mkdir /up /eyes && curl -fsSL https://github.com/Hilani/pdfsheaf/archive/78be2f0821a94e44540a1360ab309648bed55a3c.tar.gz | tar -xz -C /up --strip-components=1 \
 && cp -r /up/engine/core /eyes/core && rm /eyes/core/*_tests.blood && sed -i '/test_deps/d' /eyes/core/package.blood
# Blood's own package for pictures at the version above (MIT), without its tests: JPEG, PNG, GIF, WebP, BMP, TIFF, and how to make them smaller
RUN mkdir /lang && curl -fsSL https://github.com/anomalyco/blood/archive/refs/tags/v0.0.30.tar.gz | tar -xz -C /lang --strip-components=1 blood-0.0.30/pkg/image \
 && cp -r /lang/pkg/image /eyes/image && find /eyes/image -name '*_tests.blood' -delete && rm -rf /eyes/image/fixtures /eyes/image/cabi && sed -i '/test_caps/d; /test_deps/d' /eyes/image/package.blood
# The two networks: sumoOCR-tiny (docsumo, Apache 2.0, made of PP-OCRv6 tiny by PaddlePaddle, Apache 2.0) at one commit
RUN S=09471fb1612668491f9904a14e0407e76d7aaae8/sumoocr/models && cd / && curl -fsSL "https://media.githubusercontent.com/media/docsumo/sumoOCR-tiny/$S/{det,rec}.onnx" -o '/#1.onnx' \
 && curl -fsSL https://raw.githubusercontent.com/docsumo/sumoOCR-tiny/$S/rec.classes.json -o /rec.classes.json \
 && echo "78bed24595282cb897e1cd51e09fb620b85a0f8a7551d81cd640c49e933bf86e  /det.onnx" | sha256sum -c - && echo "8db35a6113fab67651cda4f146899ca8fc4a0475d95f324b03964ec6519d2d2d  /rec.onnx" | sha256sum -c -
# Ours: how a page is painted (sheet/), how the networks reckon (nets/), the package that makes Markdown of a page's words (that of engine/pdf), the judge of running heads (that of engine/paper), and the ways in
COPY pdf/paper/ /eyes/paper/
COPY site/letters.blood paper/address.blood /eyes/paper/
COPY eyes/nets/ /eyes/nets/
COPY eyes/sheet/ /eyes/sheet/
COPY paper/band.blood /eyes/sheet/
COPY eyes/main.blood eyes/package.blood /eyes/doors/
COPY harden-wasm.mjs eyes/pack.mjs eyes/onnx.mjs /
WORKDIR /eyes
RUN sed -i 's/^namespace site$/namespace paper/' paper/letters.blood && sed -i 's/^namespace bloodparse;$/namespace paper/' paper/address.blood && sed -i 's/^namespace bloodparse;$/namespace sheet/' sheet/band.blood && echo 'Workspace { members: ["core", "paper", "image", "nets", "sheet", "doors"] }' > workspace.blood
RUN blood check && blood test paper eyes sheet && blood build doors --target wasm32-unknown-unknown --emit cdylib --lto thin --opt 3 -o /plain.wasm \
 && node /harden-wasm.mjs /plain.wasm /sealed.wasm && node /pack.mjs /det.onnx /rec.onnx /rec.classes.json /sealed.wasm /eyes.wasm \
 && node -e 'const f = require("fs"); f.writeFileSync("/eyes.wasm.br", require("zlib").brotliCompressSync(f.readFileSync("/eyes.wasm")))'
FROM scratch
COPY --from=build /eyes.wasm.br /
