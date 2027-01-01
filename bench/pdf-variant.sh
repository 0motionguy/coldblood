#!/bin/bash
# Changes the sources of the first PDF reader for a try, and builds it.   pdf-variant.sh <name>
set -e
case $1 in
  as-it-is | v0.1.0) exit 0 ;;
  old-tables) sed -i 's/ocr_enabled: false,/ocr_enabled: false, old_tables: true,/' engine/paper/coldblood.blood ;;
  old-bloodparse) sed -i 's/1cbd64ea04b57181631032b16be496620920cdfb/5737cc9cd3d76a65ff956a6a585fd3b8e8e22045/' engine/paper/Dockerfile ;;
  no-slant)
    sed -i '/^-is_weight_switch$/d; /^-weight_pieces$/d' engine/paper/keep.txt
    sed -i 's/ slant.blood src/ src/' engine/paper/Dockerfile
    ;;
  *) echo "no such variant" && exit 1 ;;
esac
git diff --stat
docker build -q -f engine/paper/Dockerfile -o wasm engine
ls -la wasm/paper.wasm.br
