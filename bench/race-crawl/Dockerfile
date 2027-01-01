# Everybody who runs, in one image: the same system stands under each of them, and only this step has the internet.
FROM golang:1.25-trixie AS colly
WORKDIR /colly
COPY with_colly.go main.go
RUN go mod init race >/dev/null 2>&1 && go get github.com/gocolly/colly/v2@v2.3.0 >/dev/null 2>&1 && go mod tidy >/dev/null 2>&1 && CGO_ENABLED=0 go build -o /with_colly .

FROM node:22-trixie-slim
ENV PLAYWRIGHT_BROWSERS_PATH=/browsers CRAWL4_AI_BASE_DIRECTORY=/tmp
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends python3-venv ca-certificates curl wget libatomic1 procps >/dev/null 2>&1
RUN python3 -m venv /py && /py/bin/pip install -q --no-cache-dir --find-links https://github.com/spider-rs/spider/releases/expanded_assets/v2.55.2 scrapy==2.20.0 html2text==2025.4.15 crawl4ai==0.9.7 spider_rs==2.55.2
# (Crawl4AI opens its pages with patchright or with playwright, each has its own browser)
RUN /py/bin/pip list 2>/dev/null | grep -iE "playwright|patchright" && for p in playwright patchright; do [ ! -x /py/bin/$p ] || /py/bin/$p install --with-deps chromium >/tmp/$p.log 2>&1 || { tail -25 /tmp/$p.log; exit 1; }; done
RUN mkdir /crawlee && cd /crawlee && npm init -y >/dev/null && npm install --silent --no-audit --no-fund --ignore-scripts @crawlee/cheerio@4.0.2
RUN curl -fsSL -o /usr/local/bin/fcb https://github.com/firecrawl/firecrawl-blood/releases/download/v0.6.0/fcb-linux-x86_64 \
 && echo "7b2d6ae937367aa9c533ebf787353dd3ceb74aa8651978db4c5eccce11101062  /usr/local/bin/fcb" | sha256sum -c - && chmod +x /usr/local/bin/fcb
RUN curl -fsSL -o /tmp/katana.zip https://github.com/projectdiscovery/katana/releases/download/v1.9.0/katana_1.9.0_linux_amd64.zip \
 && echo "143281b738bfc745469447930529c085ac84122cf5c94ed25ed54542f1a8f59f  /tmp/katana.zip" | sha256sum -c - \
 && python3 -m zipfile -e /tmp/katana.zip /tmp/katana && install -m 755 /tmp/katana/katana /usr/local/bin/katana && rm -r /tmp/katana /tmp/katana.zip
COPY --from=colly /with_colly /usr/local/bin/with_colly
COPY . /race
