# Crawl4AI as its documentation shows it for one website: BFSDeepCrawlStrategy, streamed. As it comes it opens every page in its browser; with "http" it asks without one
# (AsyncHTTPCrawlerStrategy), which is its quicker way where a page needs no scripts.
import asyncio
import json
import sys

from crawl4ai import AsyncWebCrawler, BrowserConfig, CacheMode, CrawlerRunConfig
from crawl4ai.async_crawler_strategy import AsyncHTTPCrawlerStrategy
from crawl4ai.content_scraping_strategy import LXMLWebScrapingStrategy
from crawl4ai.deep_crawling import BFSDeepCrawlStrategy

url, pages, at, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
plain = len(sys.argv) > 5


async def main():
    config = CrawlerRunConfig(
        deep_crawl_strategy=BFSDeepCrawlStrategy(max_depth=50, max_pages=pages, include_external=False),
        scraping_strategy=LXMLWebScrapingStrategy(),
        cache_mode=CacheMode.BYPASS,
        stream=True,
        verbose=False,
        check_robots_txt=True,
        **({"semaphore_count": at} if at else {}),
    )
    how = {"crawler_strategy": AsyncHTTPCrawlerStrategy()} if plain else {"config": BrowserConfig(headless=True, verbose=False)}
    with open(f"{out}/pages.jsonl", "w", encoding="utf-8") as book:
        async with AsyncWebCrawler(**how) as crawler:
            async for r in await crawler.arun(url, config=config):
                book.write(json.dumps({"url": r.url, "ok": r.success, "markdown": str(r.markdown or "")}) + "\n")


asyncio.run(main())
