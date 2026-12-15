"""Check the built GitHub Pages site using only the Python standard library."""
import json
import math
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[1] / "dist"
SITE = "https://pandengyao.github.io"
BASE = "/open-llm-notes/"
TOPICS = ROOT.parent / "src/content/topics/zh"
ROUTES = {p.stem for p in TOPICS.glob("*.mdx")}
OBSERVATIONS = ROOT.parent / "public/observations"
SHOTS = json.loads((OBSERVATIONS / "sources.json").read_text())["screenshots"]
EXAMPLES = json.loads((OBSERVATIONS / "records.json").read_text())["examples"]


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.duplicates = set()
        self.links = []
        self.issues = []
        self.svgs = 0
        self.entry = None
        self.entries = {}
        self.captures = set()
        self.outputs = {}
        self.run = None
        self.recording = False
        self.languages = []
        self.traces = set()
        self.prose = False
        self.literal = 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "article" and "prose" in attrs.get("class", "").split():
            self.prose = True
        if tag in ("code", "pre", "script", "style", "math", "samp"):
            self.literal += 1
        if "data-entry" in attrs:
            self.entry = attrs["data-entry"]
            if self.entry in self.entries:
                self.issues.append(f"duplicate atlas entry: {self.entry}")
            self.entries[self.entry] = 0
        if tag == "a" and self.entry and "entry" in attrs.get("class", "").split():
            if attrs.get("href") != BASE + self.entry + "/":
                self.issues.append(f"wrong atlas target: {self.entry}")
        if tag == "svg":
            self.svgs += 1
            if self.entry:
                self.entries[self.entry] += 1
            try:
                x, y, w, h = map(float, re.split(r"[\s,]+", attrs.get("viewbox", "").strip()))
                if not all(map(math.isfinite, (x, y, w, h))) or w <= 0 or h <= 0:
                    raise ValueError
            except ValueError:
                self.issues.append(f"invalid SVG viewBox: {attrs.get('viewbox')}")
        if "data-trace" in attrs:
            self.traces.add(attrs["data-trace"])
        if tag == "pre" and "data-language" in attrs:
            self.languages.append(attrs["data-language"])
        if "data-run" in attrs:
            self.run = attrs["data-run"]
        if tag == "samp" and self.run:
            self.recording = True
            self.outputs[self.run] = ""
        if tag == "img" and attrs.get("src", "").startswith(BASE + "observations/"):
            key = Path(attrs["src"]).stem
            capture = SHOTS.get(key)
            self.captures.add(key)
            if (not capture or not attrs.get("alt") or
                    any(attrs.get(k) != str(capture[k]) for k in ("width", "height"))):
                self.issues.append(f"invalid source capture: {key}")
        if "id" in attrs:
            if attrs["id"] in self.ids:
                self.duplicates.add(attrs["id"])
            self.ids.add(attrs["id"])
        for key in ("href", "src", "component-url", "renderer-url"):
            if attrs.get(key):
                self.links.append(attrs[key])
        # Old URLs of components merged into one article redirect with a meta refresh; check its target too
        if tag == "meta" and (attrs.get("http-equiv") or "").lower() == "refresh":
            _, _, url = (attrs.get("content") or "").partition("url=")
            if url:
                self.links.append(url.strip())

    def handle_data(self, data):
        if self.recording:
            self.outputs[self.run] += data
        if self.prose and not self.literal and re.search(r"\*\*[^*\n]+\*\*|\$\$", data):
            self.issues.append(f"unrendered Markdown: {data[:60]}")

    def handle_endtag(self, tag):
        if tag == "article":
            self.prose = False
        if tag in ("code", "pre", "script", "style", "math", "samp"):
            self.literal -= 1
        if tag == "li":
            self.entry = None
        if tag == "samp":
            self.run = None
            self.recording = False


pages = {}
for file in ROOT.rglob("index.html"):
    page = Page()
    page.feed(file.read_text(encoding="utf-8"))
    pages[BASE + file.relative_to(ROOT).as_posix().removesuffix("index.html")] = page

errors = set()
for path, page in pages.items():
    for issue in page.issues:
        errors.add(f"{path}: {issue}")
    for key, actual in page.outputs.items():
        if actual != EXAMPLES.get(key, {}).get("stdout"):
            errors.add(f"{path}: displayed Python output differs from the recorded run: {key}")
    for fragment in page.duplicates:
        errors.add(f"{path} → #{fragment} (duplicate id)")
    for link in page.links:
        target = urlsplit(urljoin(SITE + path, link))
        if target.scheme not in ("https", "http") or target.netloc != urlsplit(SITE).netloc:
            continue
        dest = unquote(target.path)
        if not dest.startswith(BASE):
            errors.add(f"{path} → {link} (outside Pages base)")
        elif dest in pages:
            if target.fragment and unquote(target.fragment) not in pages[dest].ids:
                errors.add(f"{path} → {link} (missing anchor)")
        elif not (ROOT / dest.removeprefix(BASE)).is_file():
            errors.add(f"{path} → {link} (missing page or asset)")

if BASE not in pages:
    errors.add("Missing built homepage. Run npm run build first.")
else:
    home = pages[BASE]
    for slug in ROUTES ^ set(home.entries):
        errors.add(f"Homepage atlas and article routes disagree: {slug}")
    for slug, n in home.entries.items():
        if not n:
            errors.add(f"Missing thumbnail: {slug}")
for slug in ROUTES:
    page = pages.get(BASE + slug + "/")
    if not page or not {"worked-example", "python-example"} <= page.ids or not page.traces:
        errors.add(f"Missing article, shortcuts or calculation diagram: {slug}")
    elif "python" not in page.languages or set(page.languages) - {"python", "json"}:
        errors.add(f"Expected Python examples and optional JSON data: {slug} ({page.languages})")
for key in set(SHOTS) ^ {key for page in pages.values() for key in page.captures}:
    errors.add(f"Capture manifest and rendered screenshots disagree: {key}")
for key in set(EXAMPLES) ^ {key for page in pages.values() for key in page.outputs}:
    errors.add(f"Run manifest and rendered Python outputs disagree: {key}")
print(f"{len(ROUTES)} article routes, {sum(p.svgs for p in pages.values())} inline SVGs, "
      f"{len(SHOTS)} source captures, {len(EXAMPLES)} recorded outputs")
print(f"{len(pages)} pages, {len(errors)} broken references")
for error in sorted(errors):
    print(error)
raise SystemExit(bool(errors))
