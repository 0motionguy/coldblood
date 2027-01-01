# Scrapy as its documentation shows it for one website: CrawlSpider with a LinkExtractor, run from a script. It hands over HTML by itself; with "markdown" html2text turns each page into text.
import json
import sys
from urllib.parse import urlparse

import html2text
from scrapy.crawler import AsyncCrawlerProcess
from scrapy.linkextractors import LinkExtractor
from scrapy.spiders import CrawlSpider, Rule

url, pages, at, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
text = html2text.HTML2Text(bodywidth=0) if len(sys.argv) > 5 else None
book = open(f"{out}/pages.jsonl", "w", encoding="utf-8")


class Docs(CrawlSpider):
    name = "docs"
    allowed_domains = [urlparse(url).hostname]
    start_urls = [url]
    rules = (Rule(LinkExtractor(), callback="keep", follow=True),)

    def parse_start_url(self, response):
        return self.keep(response)

    def keep(self, response):
        if hasattr(response, "text"):
            body = {"markdown": text.handle(response.text)} if text else {"html": response.text}
            book.write(json.dumps({"url": response.url, **body}) + "\n")


settings = {"ROBOTSTXT_OBEY": True, "CLOSESPIDER_PAGECOUNT": pages, "LOG_LEVEL": "ERROR", "TELNETCONSOLE_ENABLED": False}
# (as it comes: what Scrapy's own settings say, without the pause its project template adds)
settings |= {"DOWNLOAD_DELAY": 0} | ({"CONCURRENT_REQUESTS": at, "CONCURRENT_REQUESTS_PER_DOMAIN": at} if at else {})
process = AsyncCrawlerProcess(settings=settings)
process.crawl(Docs)
process.start()
book.close()
