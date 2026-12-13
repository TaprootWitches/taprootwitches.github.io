import json
import sys
from collections import Counter
from pathlib import Path

ORDER = ["Type", "Moon", "Special", "Background", "Hat", "Hatband", "Robe", "Hair", "Face", "Skin", "Wand"]

src = Path(sys.argv[1])
out = Path(__file__).resolve().parent.parent / "collection" / "data" / "witches.json"

witches = sorted(json.loads(src.read_text()), key=lambda w: w["i"])
assert len(witches) == 3333 and [w["i"] for w in witches] == list(range(1, 3334))

counts = {cat: Counter(w["t"][cat]["v"] for w in witches) for cat in ORDER}
values = {cat: [v for v, _ in counts[cat].most_common()] for cat in ORDER}
index = {cat: {v: i for i, v in enumerate(values[cat])} for cat in ORDER}

items = [
    [w["i"], w["ii"], w["r"], [index[cat][w["t"][cat]["v"]] for cat in ORDER]]
    for w in witches
]

thumbs = out.parent.parent / "thumbs"
have_thumbs = all((thumbs / f"{w['i']}.webp").exists() for w in witches)

data = {
    "thumbs": have_thumbs,
    "categories": ORDER,
    "values": values,
    "counts": {cat: [counts[cat][v] for v in values[cat]] for cat in ORDER},
    "items": items,
}

out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(data, separators=(",", ":")))
print(f"{len(items)} witches -> {out} ({out.stat().st_size // 1024} KB), self-hosted thumbs: {have_thumbs}")
