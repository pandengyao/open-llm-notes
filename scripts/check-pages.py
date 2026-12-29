"""Verify the static site using the local catalog; never request remote pages."""
import json
import re
import subprocess
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
BASE = '/open-llm-notes/'
HOST = 'https://pandengyao.github.io'


def catalog():
    code = """import { entries, redirects, sections } from './src/data/catalog.ts';
        import { models } from './src/data/models.ts';
        console.log(JSON.stringify({ entries, redirects, sections, models }));"""
    return json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e', code], cwd=ROOT, text=True))


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.links = []
        self.switches = []
        self.in_mast = False
        self.home_cards = []
        self.home_returns = []
        self.anchors = set()
        self.cards = []
        self.search = []
        self.tabs = []
        self.current = []
        self.sidebar = []
        self.selected = []
        self.neighbors = []
        self.jump = self.in_side = self.in_neighbors = False
        self.noindex = False
        self.redirect = None
        self.problems = []
        self.tab = self.matches = False
        self.body = re.findall(r'<article\b[^>]*>(.*?)</article>', text, re.S)
        self.feed(text)

    def handle_starttag(self, name, attributes):
        attrs = dict(attributes)
        classes = (attrs.get('class') or '').split()
        if name == 'header':
            self.in_mast = 'mast' in classes
        if name == 'nav':
            self.in_side = 'side' in classes
            self.in_neighbors = 'neighbors' in classes
            self.jump |= 'jump' in classes
        if name == 'nav' and 'tabbar' in classes:
            self.tab = True
        if name == 'div' and 'matches' in classes:
            self.matches = True
        if name == 'a':
            url = attrs.get('href')
            if not url:
                self.problems.append('link without destination')
            if 'lang' in classes:
                self.switches.append((url, attrs.get('hreflang')))
                if not self.in_mast or not attrs.get('aria-label'):
                    self.problems.append('language link outside masthead or missing label')
            if self.in_side:
                self.sidebar.append(url)
                if attrs.get('aria-current') == 'page':
                    self.selected.append(url)
            if self.in_neighbors:
                self.neighbors.append(url)
            if 'card' in classes:
                self.cards.append((url, attrs.get('data-state'), attrs.get('aria-label')))
                if attrs.get('id', '').startswith('home-'):
                    self.home_cards.append((url, attrs['id']))
            if 'data-home' in attrs:
                self.home_returns.append(attrs['data-home'])
                self.links.append(attrs['data-home'])
            if self.matches:
                self.search.append(url)
            if self.tab:
                self.tabs.append(url)
                if attrs.get('aria-current') == 'page':
                    self.current.append(url)
        if name == 'meta' and attrs.get('name') == 'robots':
            self.noindex = 'noindex' in attrs.get('content', '')
        if name == 'meta' and attrs.get('http-equiv') == 'refresh':
            self.redirect = attrs['content'].removeprefix('0;url=')
        if name == 'svg' and 'viewbox' not in attrs:
            self.problems.append('SVG without viewBox')
        if 'katex-error' in classes:
            self.problems.append('math rendering error')
        if 'id' in attrs:
            if attrs['id'] in self.anchors:
                self.problems.append('duplicate anchor #' + attrs['id'])
            self.anchors.add(attrs['id'])
        for key in ('href', 'src', 'poster'):
            if attrs.get(key):
                self.links.append(attrs[key])

    def handle_endtag(self, name):
        if name == 'header':
            self.in_mast = False
        if name == 'nav':
            self.tab = self.in_side = self.in_neighbors = False
        if name == 'div':
            self.matches = False


def verify():
    data = catalog()
    index = json.loads((DIST / 'knowledge.json').read_text())
    pages = {BASE + f.relative_to(DIST).as_posix().removesuffix('index.html'): Page(f.read_text())
             for f in DIST.rglob('index.html')}
    errors = []
    aliases = {BASE + r['from']: BASE + r['to'] for r in data['redirects']}
    live = {a['url']: a for a in index['articles']}
    # Eligibility is independent of a topic's presence in the directory.
    ranks = {m['id']: m['featured'] for m in data['models'] if 'featured' in m}
    def rank(entry):
        if entry['section'] == 'models' and BASE + entry['path'] in live:
            return ranks.get(entry['id'], float('inf'))
        return float('inf')
    topics = {BASE + e['path']: e for e in sorted(data['entries'], key=rank)}
    overview = BASE + 'models/'
    sections = [BASE + s['id'] + '/' for s in data['sections']]
    owners = {path: BASE + e['section'] + '/' for path, e in topics.items()}
    members = {section: [path for path, owner in owners.items() if owner == section]
               for section in sections}
    approved = json.loads((ROOT / 'src/data/reviews.json').read_text())
    if index['base'] != BASE or len(live) != len(index['articles']):
        errors.append('index: invalid base or duplicate entries')
    for url, record in live.items():
        key = record['lang'] + '/' + record['id']
        if key not in approved or record['verified'] != (approved[key].get('verified') is True):
            errors.append(f'{key}: index review state mismatch')
        if url not in pages or not record['sources'] or record['lang'] not in ('zh', 'en'):
            errors.append(f'{key}: invalid published entry')
            continue
        for heading in record['headings']:
            if heading['id'] not in pages[url].anchors:
                errors.append(f'{key}: missing heading {heading["id"]}')
    expected = set(topics) | set(aliases) | set(sections) | set(live)
    expected.update(BASE + name for name in ('', 'en/', 'compare/', 'contribute/'))
    for url in expected ^ pages.keys():
        errors.append(f'route missing or unexpected: {url}')
    home_cards = [(path, 'home-' + e['id']) for path, e in topics.items() if e['section'] != 'models']
    if BASE in pages and pages[BASE].home_cards != home_cards:
        errors.append('home card targets do not match the catalog')
    comparable = sum(BASE + 'models/' + m['id'] + '/' in live for m in data['models'])
    if overview in pages and pages[overview].links.count(BASE + 'compare/') != int(comparable >= 2):
        errors.append('comparison link does not match the available profiles')
    for url, page in pages.items():
        for problem in page.problems:
            errors.append(f'{url}: {problem}')
        if url in aliases:
            if not page.noindex or page.redirect != aliases[url] or page.body:
                errors.append(f'{url}: invalid redirect')
        elif url.startswith(BASE + 'en/'):
            if page.switches != [(BASE + url.removeprefix(BASE + 'en/'), 'zh-CN')]:
                errors.append(f'{url}: expected one link to the Chinese edition')
            if page.tabs or page.search:
                errors.append(f'{url}: Chinese navigation leaked into English')
        else:
            counterpart = BASE + 'en/' + url.removeprefix(BASE)
            if page.switches != [(counterpart if counterpart in live else BASE + 'en/', 'en')]:
                errors.append(f'{url}: expected one link to the English edition or its home page')
            if page.tabs != sections or page.search != list(topics):
                errors.append(f'{url}: inconsistent tabs or search routes')
        if url in sections and page.jump:
            errors.append(f'{url}: duplicate group navigation')
        section = overview if url == BASE + 'compare/' else owners.get(url, url)
        if section in members:
            peers = members[section]
            if page.sidebar != [section, *peers]:
                errors.append(f'{url}: wrong sidebar order or duplicate entries')
            if page.selected != ([] if url == BASE + 'compare/' else [url]):
                errors.append(f'{url}: wrong sidebar selection')
            if url in topics:
                i = peers.index(url)
                neighbors = [peers[j] for j in (i-1, i+1) if 0 <= j < len(peers)]
                if page.neighbors != neighbors:
                    errors.append(f'{url}: wrong topic neighbors')
        if url in sections and (page.noindex or page.current != [url]):
            errors.append(f'{url}: blocked or inactive section')
        if url in topics and topics[url]['section'] != 'models':
            if page.home_returns != [BASE + '#home-' + topics[url]['id']]:
                errors.append(f'{url}: incorrect alternate home target')
        if url in topics and page.current != [BASE + topics[url]['section'] + '/']:
            errors.append(f'{url}: wrong active section')
        if url in live:
            if page.noindex or len(page.body) != 1 or page.body[0].strip() in ('', 'ToDo'):
                errors.append(f'{url}: empty or blocked published article')
        elif url in topics:
            if not page.noindex or page.body != ['ToDo']:
                errors.append(f'{url}: expected noindex and exactly one plain ToDo')
        elif page.body:
            errors.append(f'{url}: unexpected article body')
        if url in sections or url == BASE:
            cards = [(path, 'published' if path in live else 'todo', e['title']) for path, e in topics.items()
                     if (e['section'] != 'models' if url == BASE else BASE + e['section'] + '/' == url)]
            if page.cards != cards:
                errors.append(f'{url}: wrong card destinations, order or publication state')
            if url in sections:
                for path, _, _ in cards:
                    entry = topics[path]
                    if entry.get('keepAliasAnchor') and entry['aliases'][0] not in page.anchors:
                        errors.append(f'{url}: missing previous card anchor for {path}')
        for link in page.links:
            target = urlsplit(urljoin(HOST + url, link))
            if target.netloc != urlsplit(HOST).netloc:
                continue
            dest = unquote(target.path)
            if not dest.startswith(BASE):
                errors.append(f'{url}: outside the project base: {link}')
            elif dest in pages:
                if target.fragment and unquote(target.fragment) not in pages[dest].anchors:
                    errors.append(f'{url}: missing fragment {link}')
            elif not (DIST / dest.removeprefix(BASE)).is_file():
                errors.append(f'{url}: missing page or asset {link}')
    print(f'{len(pages)} pages, {len(topics)} topics, {len(aliases)} aliases, '
          f'{len(live)} published, {len(set(errors))} issues')
    for error in sorted(set(errors)):
        print(error)
    return bool(errors)


if __name__ == '__main__':
    raise SystemExit(verify())
