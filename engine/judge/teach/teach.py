# Teaches the judge.   python engine/judge/teach/teach.py <folder with the rows> try|write [trees,leaves,rate]
# "try": judged on development pages that the model has not seen; choose sizes and rules by this alone. "write": taught on all development pages, judged once on
# the test pages, written out as engine/judge/trees.blood. Needs numpy and scikit-learn.
import collections, json, os, sys, numpy as np
from sklearn.ensemble import HistGradientBoostingRegressor as Boost

folder, what = sys.argv[1], sys.argv[2]; t, l, r = (sys.argv[3] if len(sys.argv) > 3 else "80,24,0.12").split(",")

def load(split):
    pages = json.load(open(f"{folder}/{split}.json", encoding="utf-8")); x = np.fromfile(f"{folder}/{split}.f32", dtype=np.float32).reshape(-1, 73); y, w, page = [], [], []
    for k, p in enumerate(pages): y += p["label"]; w += p["words"]; page += [k] * p["n"]
    return pages, x[:, :70], np.array(y, np.float32), np.array(w, np.float32), np.array(page)
def choose(p, w):  # the choice with the highest expected F1: a block stays when it is more likely content than half of what the page can reach
    good = float((p * w).sum()) / 0.97; f = 1.0
    for _ in range(12):
        s = p > f / 2; g = 2 * float((p[s] * w[s]).sum()) / max(1.0, float(w[s].sum()) + good)
        if abs(g - f) < 1e-4: break
        f = g
    return s if s.any() else p >= p.max()
def f1(page, keep):
    t = collections.Counter(page["t"]); a = both = 0
    for ws, k in zip(page["w"], keep):
        if not k: continue
        for x in ws:
            a += 1
            if t.get(x, 0) > 0: both += 1; t[x] -= 1
    n = len(page["t"]); pr = both / a if a else 0; re = both / n if n else 0
    if n == 0: return (1.0, 1.0, 1.0) if a == 0 else (0.0, 0.0, 0.0)
    return (2 * pr * re / (pr + re) if pr + re else 0.0, pr, re)
def judge(pages, said, page, w, name):
    start = np.searchsorted(page, np.arange(len(pages) + 1)); out = []
    for k, p in enumerate(pages):
        a, b = start[k], start[k + 1]
        out.append(f1(p, [] if a == b else np.ones(b - a, bool) if said is None else choose(said[a:b], w[a:b])))
    o = np.array(out); print(f"{name:34s} F1 {o[:,0].mean():.4f}  precision {o[:,1].mean():.3f}  words kept {o[:,2].mean():.3f}  pages at 0.8: {(o[:,0] >= 0.8).sum()} of {len(o)}", flush=True)
make = lambda: Boost(max_iter=int(t), max_leaf_nodes=int(l), learning_rate=float(r), min_samples_leaf=40, l2_regularization=1.0, max_bins=128, random_state=7)
pages, x, y, w, page = load("dev"); weight = np.sqrt(np.maximum(w, 1))
if what == "try":
    fold = np.random.RandomState(7).permutation(len(pages)) % 5; said = np.zeros(len(y), np.float32)
    for k in range(5): tr = fold[page] != k; said[~tr] = np.clip(make().fit(x[tr], y[tr], weight[tr]).predict(x[~tr]), 0, 1)
    judge(pages, None, page, w, "development: the reader"); judge(pages, said, page, w, "development, unseen: and the judge")
else:
    m = make().fit(x, y, weight); tp, tx, _, tw, tpage = load("test"); judge(tp, None, tpage, tw, "test: the reader"); judge(tp, np.clip(m.predict(tx), 0, 1), tpage, tw, "test: and the judge")
    trait, nxt, value, root = [], [], [], []
    def lay(nodes, i):
        n = nodes[i]; at = len(trait)
        if n["is_leaf"]: trait.append(255); nxt.append(0); value.append(np.float32(n["value"])); return
        v = np.float32(n["num_threshold"]); v = v if float(v) <= n["num_threshold"] else np.nextafter(v, np.float32(-np.inf))
        trait.append(int(n["feature_idx"])); nxt.append(0); value.append(v); lay(nodes, n["left"]); nxt[at] = len(trait); lay(nodes, n["right"])
    for ps in m._predictors:
        for q in ps: root.append(len(trait)); lay(q.nodes, 0)
    n = len(trait); assert n < 65536
    fix = lambda v: np.format_float_positional(np.float32(v), unique=True, trim="0")
    rows = lambda l, k: ",\n".join("    " + ", ".join(l[i:i + k]) for i in range(0, len(l), k))
    out = f"""/// The model, made by engine/judge/teach (see README.md there): {len(root)} trees of at most {l} leaves, one after the other. A place asks for one trait: up to its value the
/// next place answers, above it the one in NEXT. LEAF is an answer.
namespace judge

const LEAF: u8 = 255
const BASE: f32 = {fix(m._baseline_prediction.ravel()[0])}
const ROOT: [u16; {len(root)}] = [
{rows([str(a) for a in root], 32)}
]
const TRAIT: [u8; {n}] = [
{rows([str(a) for a in trait], 40)}
]
const NEXT: [u16; {n}] = [
{rows([str(a) for a in nxt], 32)}
]
const VALUE: [f32; {n}] = [
{rows([fix(v) for v in value], 16)}
]
"""
    open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "trees.blood"), "w", encoding="utf-8", newline="\n").write(out); print(f"   {len(root)} trees, {n} places, {len(out)//1024} KB of source")
