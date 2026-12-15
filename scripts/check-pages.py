"""Check the built GitHub Pages site using only the Python standard library."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[1] / "dist"
SITE = "https://pandengyao.github.io"
BASE = "/open-llm-notes/"


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.duplicates = set()
        self.links = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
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


pages = {}
for file in ROOT.rglob("index.html"):
    page = Page()
    page.feed(file.read_text(encoding="utf-8"))
    pages[BASE + file.relative_to(ROOT).as_posix().removesuffix("index.html")] = page

errors = set()
for path, page in pages.items():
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
print(f"{len(pages)} pages, {len(errors)} broken references")
for error in sorted(errors):
    print(error)
raise SystemExit(bool(errors))
