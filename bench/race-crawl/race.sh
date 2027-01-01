#!/bin/bash
# The crawl race: one website in a box, each crawler alone in a box of its own beside it, and no way to the internet for any of them.
#   npm run build && docker build -t race bench/race-crawl && bench/race-crawl/race.sh <folder of the documentation> <rounds> <file for the rows> [only these crawlers ...]
# The website has one processor for itself, the crawler the other three. Every round turns the order round, once as each of them comes and once with 16 requests at once.
# REPLY_MS defaults to 50. Use /race/headers.json for the 67 times to headers measured on 1 January 2027 (run 53120418865).
# /race/uneven.json stretches their ranks to 150–400 ms, with ten 2–4 s delays and one broken connection per 200 pages.
set -u
DOCS=$(realpath "$1") ROUNDS=$2 ROWS=$3
shift 3
HERE=$(realpath "$(dirname "$0")/../..")
ALL=("$@")
[ $# -gt 0 ] || ALL=(coldblood firecrawl-blood spider katana colly crawlee scrapy scrapy-html2text crawl4ai-http crawl4ai wget)
docker rm -f docs >/dev/null 2>&1
docker network inspect race >/dev/null 2>&1 || docker network create --internal race >/dev/null
docker run -d --rm --name docs --network race --network-alias docs.race.test --cpuset-cpus 0 -v "$DOCS:/docs:ro" race node /race/site.mjs /docs "${REPLY_MS:-50}" >/dev/null
for _ in $(seq 100); do docker logs docs 2>/dev/null | grep pages && break || sleep 0.2; done
for r in $(seq 0 $((ROUNDS - 1))); do
  for at in 0 16; do
    for i in "${!ALL[@]}"; do
      n=${ALL[$(((i + r) % ${#ALL[@]}))]}
      # (spider cannot be told from Python how many at once, and wget asks for one page after the other)
      [ "$at" = 16 ] && [[ $n = spider || $n = wget ]] && continue
      docker run --rm --network race --cpuset-cpus 1-3 --memory 6g --shm-size 1g --pids-limit 3000 --cap-drop ALL --security-opt no-new-privileges --tmpfs /tmp:size=3g,mode=1777,exec \
        -v "$HERE/dist:/coldblood/dist:ro" -v "$HERE/wasm:/coldblood/wasm:ro" -v "$HERE/package.json:/coldblood/package.json:ro" race \
        timeout 400 node /race/one.mjs "$n" http://docs.race.test/3/ 1000 "$at" 300 $([ "$r" = 0 ] && echo judge) >>"$ROWS" || echo "$n did not finish"
      tail -1 "$ROWS" | node -e 'let t="";process.stdin.on("data",d=>t+=d).on("end",()=>{try{const r=JSON.parse(t);console.log(`${r.name.padEnd(17)} ${r.at||"own"}  ${(r.took_ms/1000).toFixed(1)} s  ${new Set(r.log.filter(x=>x[3]===200&&x[2]).map(x=>x[1].replace(/index\.html$/,""))).size} pages  right ${r.right??"-"}  ended with ${r.code}${r.code?"  "+r.said.slice(-300):""}`)}catch{console.log(t.slice(0,300))}})'
    done
  done
  echo "round $((r + 1)) of $ROUNDS"
done
docker rm -f docs >/dev/null
