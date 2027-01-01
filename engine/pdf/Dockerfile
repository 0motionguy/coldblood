# Builds wasm/pdf.wasm.br from source, in a box of its own, from the root of this repository:
#   docker build -f engine/pdf/Dockerfile -o wasm engine
FROM node:22-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl clang-16 lld-16 libc6-dev >/dev/null \
 && ln -s /usr/bin/clang-16 /usr/local/bin/clang && ln -s /usr/bin/wasm-ld-16 /usr/local/bin/wasm-ld
# Blood 0.0.30 (anomalyco/blood, MIT)
RUN curl -fsSL https://github.com/anomalyco/blood/releases/download/v0.0.30/blood-0.0.30-linux-x86_64.tar.gz -o /tmp/blood.tgz \
 && echo "634709a5df3dcea0b6922ad6d48c426cfe92987f1457c4a13e678ab4915cf1ab  /tmp/blood.tgz" | sha256sum -c - && mkdir -p /opt/blood && tar -xzf /tmp/blood.tgz -C /opt/blood
ENV PATH=/opt/blood:/usr/local/bin:/usr/bin:/bin
# pdfsheaf (Hilani/pdfsheaf, BSD 3-Clause) at one commit: its engine, without its tests and the library they need
RUN mkdir /up /pdf && curl -fsSL https://github.com/Hilani/pdfsheaf/archive/78be2f0821a94e44540a1360ab309648bed55a3c.tar.gz | tar -xz -C /up --strip-components=1 \
 && cp -r /up/engine/core /up/engine/cabi /pdf/ && rm /pdf/core/*_tests.blood && sed -i '/test_deps/d' /pdf/core/package.blood
# pdfsheaf also writes PDFs, fills in forms and draws on pages. Of its ways in only a reader's stay, and with the others goes all that only they lead to
RUN sed -i -E '/^@export/{/"bpdf_(begin|feed|open|pages|text|words|waiting|read|forget)"/!d}' /pdf/cabi/abi.blood && [ "$(grep -c '^@export' /pdf/cabi/abi.blood)" = 9 ]
# Ours: a repair for older PDFs
COPY pdf/fonts.mjs /
RUN node /fonts.mjs /pdf/core
# and the package `paper`, which makes Markdown of a page's words, and the call for it. The table of letters is that of the website engine.
COPY pdf/paper/ /pdf/paper/
COPY pdf/call.blood /pdf/cabi/
COPY site/letters.blood paper/address.blood /pdf/paper/
COPY harden-wasm.mjs /
WORKDIR /pdf
RUN sed -i 's/^namespace site$/namespace paper/' paper/letters.blood && sed -i 's/^namespace bloodparse;$/namespace paper/' paper/address.blood && sed -i 's/Dep { name: "bpypdf", caps: \[\] }/&, Dep { name: "paper", caps: [] }/' cabi/package.blood \
 && echo 'Workspace { members: ["core", "paper", "cabi"] }' > workspace.blood
RUN blood check && blood test paper && blood build bpypdf.cabi --target wasm32-unknown-unknown --emit cdylib --lto thin --opt 2 -o /plain.wasm \
 && node /harden-wasm.mjs /plain.wasm /pdf.wasm \
 && node -e 'const f = require("fs"); f.writeFileSync("/pdf.wasm.br", require("zlib").brotliCompressSync(f.readFileSync("/pdf.wasm")))'
FROM scratch
COPY --from=build /pdf.wasm.br /
