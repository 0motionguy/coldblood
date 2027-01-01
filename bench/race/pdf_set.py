"""The pages of olmOCR-bench that nobody of this project had looked at (unseen-pdfs.txt), with the questions about them and nothing else.
   pip install huggingface_hub && python bench/race/pdf_set.py <folder>      -> <folder>/bench_data: pdfs/ and four files of questions"""

import json
import os
import sys

from huggingface_hub import snapshot_download

PARTS = ("headers_footers", "long_tiny_text", "multi_column", "table_tests")  # (the parts whose pages are not scans for the most part)
folder = sys.argv[1]
names = open(os.path.join(os.path.dirname(__file__), "unseen-pdfs.txt"), encoding="utf-8").read().split()
snapshot_download(
    "allenai/olmOCR-bench",
    repo_type="dataset",
    local_dir=folder,
    allow_patterns=[f"bench_data/{p}.jsonl" for p in PARTS] + [f"bench_data/pdfs/{n}" for n in names],
    max_workers=4,
)
asked = 0
for p in PARTS:
    f = f"{folder}/bench_data/{p}.jsonl"
    lines = [x for x in open(f, encoding="utf-8").read().split("\n") if x and json.loads(x)["pdf"] in set(names)]
    open(f, "w", encoding="utf-8").write("\n".join(lines) + "\n")
    asked += len(lines)
there = sum(os.path.exists(f"{folder}/bench_data/pdfs/{n}") for n in names)
print(f"{there} of {len(names)} pages, {asked} questions")
sys.exit(there != len(names))
