"""Build compact, language-specific spelling tables using only training splits.
Requires IndicLID v1.0 native_script_train_valid_data.zip in .language-data.
Run from language-demo with Python 3 and requests. Downloads missing Aksharantar archives.
"""
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
import gzip
import json
from pathlib import Path
import re
from unicodedata import normalize
from zipfile import ZipFile

DATA = Path(".language-data")
OUT = Path("public/dictionaries")
URL = "https://huggingface.co/datasets/ai4bharat/Aksharantar/resolve/e418c1fc928d9f5393af33268472cf20c1891be8/"
CODES = dict(zip("ml hi ta te kn bn mr gu pa or".split(),"mal hin tam tel kan ben mar guj pan ori".split()))
LABELS = dict(zip("Malayalam Hindi Tamil Telugu Kannada Bangla Marathi Gujarati Punjabi Oriya".split(), CODES))
BASES = dict(zip(CODES, [0xd00,0x900,0xb80,0xc00,0xc80,0x980,0x900,0xa80,0xa00,0xb00]))


def count_words():
    counts = {lang:Counter() for lang in CODES}
    with ZipFile(DATA / "native_script_train_valid_data.zip") as archive:
        with archive.open("Native_script_data/train_combine.txt") as rows:
            for line in rows:
                label, _, text = line.partition(b" ")
                lang = LABELS.get(label[9:].decode())
                if lang:
                    counts[lang].update(re.findall(r"[\u0900-\u0dff]+",normalize("NFC",text.decode())))
    for lang, freq in counts.items():
        base = BASES[lang]
        common = {w:n for w,n in freq.most_common(150000)
                  if len(w)>1 and all(base <= ord(c) < base+128 for c in w)}
        print(lang,len(common),"native spellings",flush=True)
        (DATA / (lang+".freq.json")).write_text(json.dumps(common,ensure_ascii=False),encoding="utf8")


def build(lang):
    code = CODES[lang]
    path = DATA / (code+".zip")
    if not path.exists():
        import requests
        r = requests.get(URL+path.name,timeout=180)
        r.raise_for_status()
        path.write_bytes(r.content)
    freq = json.loads((DATA / (lang+".freq.json")).read_text(encoding="utf8"))
    if not freq:
        raise ValueError("No native frequencies for "+lang)
    pairs = defaultdict(set)
    with ZipFile(path) as archive:
        with archive.open(code+"_train.json") as rows:
            for line in rows:
                entry = json.loads(line.decode())
                native = normalize("NFC",entry["native word"])
                if native not in freq:
                    continue
                word = entry["english word"].lower()
                if re.fullmatch("[a-z]{2,32}",word):
                    pairs[word].add(native)
    limit = 50000 if lang in ("hi","ml") else 25000
    keys = sorted(pairs,key=lambda w:(-max(freq[v] for v in pairs[w]),w))[:limit]
    # Keep native spellings even without Roman pairs, for scoring new inputs.
    spellings = list(freq)
    index = {w:i for i,w in enumerate(spellings)}
    lookup = {}
    for w in keys:
        choices = sorted(pairs[w],key=lambda v:(-freq[v],v))[:3]
        lookup[w] = [index[v] for v in choices]
    obj = dict(terms=spellings,counts=[freq[v] for v in spellings],pairs=lookup)
    raw = json.dumps(obj,ensure_ascii=False,separators=(",",":")).encode()
    dest = OUT / (lang+".json.gz")
    dest.write_bytes(gzip.compress(raw,compresslevel=7,mtime=0))
    print(lang,len(lookup),"keys",len(spellings),"terms",dest.stat().st_size,"bytes",flush=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True,exist_ok=True)
    if not all((DATA / (lang+".freq.json")).exists() for lang in CODES):
        count_words()
    with ProcessPoolExecutor(3) as pool:
        list(pool.map(build,CODES))
