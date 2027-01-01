# spider, the crawler in Rust, through its own package for Python. It hands over HTML; how many requests go out at once cannot be told from here, so it only runs as it comes.
import json
import sys

from spider_rs import Website

url, pages, _, out = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4]
website = Website(url).with_budget({"*": pages}).with_depth(50).with_respect_robots_txt(True)
website.scrape()
with open(f"{out}/pages.jsonl", "w", encoding="utf-8") as book:
    for page in website.get_pages():
        book.write(json.dumps({"url": page.url, "html": page.content}) + "\n")
