"""Sample the published test partitions only. Uses Python 3 and requests."""
import io, json, random, re, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import requests

revision = 'e418c1fc928d9f5393af33268472cf20c1891be8'
url = 'https://huggingface.co/datasets/ai4bharat/Aksharantar/'
codes = dict(zip('ml hi ta te kn bn mr gu pa or'.split(), 'mal hin tam tel kan ben mar guj pan ori'.split()))
sizes = {f['path']: f['size'] for f in requests.get(
    'https://huggingface.co/api/datasets/ai4bharat/Aksharantar/tree/'+revision, timeout=30).json()}

def fetch(lang):
    file = codes[lang]+'.zip'
    size = sizes[file]
    def part(start, end):
        r = requests.get(url+'resolve/'+revision+'/'+file,
                         headers={'Range':f'bytes={start}-{end}'}, timeout=50)
        r.raise_for_status()
        return r.content if r.status_code == 206 else r.content[start:end+1]
    # Only download the ZIP directory and the compressed test member.
    tail = size-16384
    z = zipfile.ZipFile(io.BytesIO(part(tail, size-1)))
    info = next(x for x in z.infolist() if x.filename.endswith('_test.json'))
    start = tail + info.header_offset
    z.fp = io.BytesIO(part(start, min(size-1,start+info.compress_size+512)))
    info.header_offset = 0
    info._end_offset = None
    rows = [json.loads(line) for line in z.read(info).decode('utf8').splitlines() if line.strip()]
    eligible = {}
    for row in rows:
        word = row['english word'].lower()
        if re.fullmatch('[a-z]{1,48}', word):
            eligible.setdefault(word, set()).add(row['native word'])
    sample = random.Random(27).sample(sorted(eligible), 100)
    return lang, [[word,sorted(eligible[word])] for word in sample]

with ThreadPoolExecutor(4) as pool:
    sample = dict(pool.map(fetch, codes))
Path('.language-data').mkdir(exist_ok=True)
Path('.language-data/xlit.json').write_text(json.dumps(sample,ensure_ascii=False),encoding='utf8')
print({lang:len(rows) for lang,rows in sample.items()})
