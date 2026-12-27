"""Prepare a compact classifier and independent evaluation rows.

From language-demo, run python scripts/language-data.py (numpy and scikit-learn).
Put the three IndicLID v1.0 archives in .language-data/ first.
https://github.com/AI4Bharat/IndicLID/releases/tag/v1.0
"""
import base64
from collections import Counter
import json
from pathlib import Path
import re
from unicodedata import normalize
from zipfile import ZipFile

import numpy as np
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.linear_model import SGDClassifier
from sklearn.preprocessing import normalize as normalize_rows

data = Path(".language-data")
codes = dict(zip("English Malayalam Hindi Marathi Kannada Telugu Tamil Bangla Punjabi Gujarati Oriya".split(),
                 "en ml hi mr kn te ta bn pa gu or".split()))


def rows(script, part):
    with ZipFile(data / f"{script}_script_train_valid_data.zip") as archive:
        with archive.open(f"{script.capitalize()}_script_data/{part}_combine.txt") as stream:
            for line in stream:
                label, _, text = line.decode("utf8").strip().partition(" ")
                lang = codes.get(label.removeprefix("__label__"))
                if lang and text:
                    yield lang, text


def words(text, script):
    text = normalize("NFC", text.lower())
    if script == "roman":
        return re.findall("[a-z]+", re.sub(r"([a-z])\1{2,}", r"\1\1", text))
    return re.findall("[\u0900-\u0963\u0970-\u097f]+", text)


def features(text):
    for token in set(text.split()):
        padded = "^" + token + "$"
        yield padded
        for n in (2, 3, 4):
            for i in range(len(padded) - n + 1):
                yield padded[i:i+n]


def train(script, labels, size, limit):
    counts = Counter()
    examples, targets, seen = [], [], set()
    for lang, text in rows(script, "train"):
        if lang not in labels or counts[lang] >= size:
            continue
        row = " ".join(words(text, script)[:32])
        if len(row) < 8 or row in seen:
            continue
        counts[lang] += 1
        seen.add(row)
        examples.append(row)
        targets.append(lang)
        # Published transliterations often spell long vowels differently from casual typing.
        if script == "roman" and lang != "en":
            casual = re.sub(r"([aeiou])\1+", r"\1", row)
            if lang in ("hi", "pa"):
                casual = re.sub(r"\b(key|sey|mey|hey|ney|pey)\b", lambda m: m[0][:-1], casual)
                casual = re.sub(r"\bnahe[nm]?\b", "nahi", casual)
            if casual != row and casual not in seen:
                seen.add(casual)
                examples.append(casual)
                targets.append(lang)
        if sum(counts.values()) == size * len(labels):
            break

    print(script, counts, flush=True)
    vectorizer = CountVectorizer(analyzer=features, binary=True, max_features=limit, dtype=np.float32)
    x = normalize_rows(vectorizer.fit_transform(examples), copy=False)
    model = SGDClassifier(loss="log_loss", alpha=0.000012, max_iter=35, tol=0.0002, random_state=42)
    model.fit(x, targets)
    weights = model.coef_.T
    scale = float(np.abs(weights).max()) / 127
    quantized = np.rint(weights / scale).astype(np.int8)
    return dict(labels=list(model.classes_), keys=vectorizer.get_feature_names_out().tolist(),
                scale=scale, bias=model.intercept_.tolist(),
                weights=base64.b64encode(quantized.tobytes()).decode()), seen


roman, latin_train = train("roman", set(codes.values()), 12000, 15500)
native, deva_train = train("native", {"hi", "mr"}, 12000, 4000)
Path("lib/language/profiles.json").write_text(json.dumps(
    dict(roman=roman, native=native), ensure_ascii=False, separators=(",", ":")), encoding="utf8")

# No benchmark examples are used to fit or select the weights.
with ZipFile(data / "bhasha-abhijnaanam_test_set.zip") as z:
    benchmark = json.loads(z.read("bhasha-abhijnaanam.json"))["data"]
seen_test = set()
with (data / "evaluation.jsonl").open("w", encoding="utf8") as out:
    def emit(group, lang, text, script):
        if not text or not text.strip():
            return
        norm = " ".join(words(text, script)[:32])
        if norm in (latin_train if script == "roman" else deva_train):
            return
        key = group, text.strip()
        if key in seen_test:
            return
        seen_test.add(key)
        print(json.dumps([group, lang, text], ensure_ascii=False), file=out)

    for row in benchmark:
        lang = row["unique_identifier"].split("_")[0]
        if lang in codes.values():
            emit("native", lang, row["native sentence"], "native")
            emit("roman", lang, row["romanized sentence"], "roman")
    for lang, text in rows("roman", "valid"):
        emit("english" if lang == "en" else "validation", lang, text, "roman")
    for lang, text in rows("native", "valid"):
        if lang in ("hi", "mr"):
            emit("deva-validation", lang, text, "native")
print("Independent examples", len(seen_test))
