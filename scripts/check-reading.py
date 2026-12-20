"""Optional end-to-end reader checks. Requires Playwright Python and Chromium.

Supply the actual Pages root including the path prefix, not the repository URL.
Run against the local production build first, then against the deployed site.
"""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
RECORDS = json.loads((ROOT / 'public/observations/records.json').read_text())
SOURCES = json.loads((ROOT / 'public/observations/sources.json').read_text())
TOPICS = ROOT / 'src/content/topics/zh'
BOOKMARKS = {
    'chunked-prefill/#worked-example': 'prefill-example',
    'chunked-prefill/#工作原理': 'prefill-budget',
    'chunked-prefill/#要解决的问题': 'prefill-stalls',
    'continuous-batching/#worked-example': 'worked-example',
    'continuous-batching/#思考题': 'p-p1ees5o6',
    'continuous-batching/#part-chunked-prefill': 'chunked-prefill',
    'chunked-prefill/#part-continuous-batching': 'continuous-batching',
}
QUERIES = {
    'GRPO': 'grpo/', 'GQA': 'kv-sharing/#gqa', 'RLVR': 'rlvr-prm/', 'VLM': 'vlm/',
    'PPO': 'ppo-gae/', 'LoRA': 'sft/', 'vLLM': 'request-scheduling/', 'SGLang': 'request-scheduling/',
    'merges.txt': 'tokenizer/', 'model.safetensors.index.json': 'vlm/', 'added_tokens.json': 'omni/',
    'quantize_config.json': 'gptq/', 'processor_config.json': 'vit/', 'generation_config.json': 'sampling/',
    'DeepSeek': 'models/', 'GGUF': 'quantization/',
    'DeepStack': 'vlm/', 'indexer_budget': 'kv-cache/', 'nanstd': 'grpo/',
    '技术演进': 'paths/#visual-tokens',
}


def check_atlas(page, *, english=False):
    # SVG text is positioned in user units. Test rendered boxes, not an HTML
    # scrollWidth or the number of characters, especially for math subscripts.
    issues = page.evaluate('''english => {
        const all = (s, root = document) => [...root.querySelectorAll(s)];
        const box = el => el.getBoundingClientRect();
        const issues = [];
        const areas = all('[data-volume]');
        const subjects = english ? areas : all('.volume[data-domain]');
        const frames = all('[data-entry] [data-thumbnail]');
        if (subjects.length !== 3 || new Set(subjects.map(e => getComputedStyle(e).getPropertyValue('--accent'))).size !== 3)
            issues.push('missing domain plates or accent mapping');
        if (!english && (!frames.length || frames.length !== all('[data-entry]').length))
            issues.push('missing article preview');
        if (!english) {
            if (areas.length || all('.atlas .chapters, .atlas .folio').length) issues.push('duplicate navigation');
            for (const subject of subjects) {
                if (!all('.group', subject).length) issues.push('ungrouped atlas');
                for (const group of all('.group', subject)) {
                    const href = subject.querySelector('header a').href + '#' + group.id;
                    if (group.querySelector('h3 a').href !== href || !group.querySelector('[data-entry]'))
                        issues.push(`wrong family target: ${group.id}`);
                }
            }
            const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
            const minHit = matchMedia('(hover: none)').matches ? 44 : 32;
            const start = scrollY;
            const rows = [];
            for (const frame of frames) {
                const link = frame.closest('a.entry'), card = frame.closest('[data-entry]');
                const id = card.dataset.entry, rect = box(card), image = box(frame);
                const caption = box(link.querySelector('.subject'));
                const inset = Math.min(rem, Math.max(.75 * rem, rect.width / 2 - 7 * rem));
                if (Math.abs(image.left - rect.left) > 1 || Math.abs(image.right - rect.right) > 1 ||
                    Math.abs(image.top - rect.top) > 1) issues.push(`inset image: ${id}`);
                for (const label of link.querySelectorAll('.subject, .claim')) {
                    const r = box(label);
                    if (Math.abs(r.left - image.left - inset) > 1 || r.right > rect.right - inset + 1 ||
                        r.top < image.bottom || r.bottom > rect.bottom || label.scrollWidth > label.clientWidth + 1)
                        issues.push(`misaligned or clipped caption: ${id}`);
                }
                for (const sub of all('.sections a', card)) {
                    const s = box(sub);
                    if (s.height < minHit || s.left < rect.left + inset - 1 || s.right > rect.right - inset + 1 ||
                        s.top < box(link.querySelector('h4')).bottom || s.bottom > rect.bottom)
                        issues.push(`misplaced section link: ${sub.id}`);
                }
                const row = rows.find(r => Math.abs(r.top - rect.top) <= 1);
                if (!row) rows.push({ top: rect.top, bottom: rect.bottom, title: caption.top });
                else if (Math.abs(row.bottom - rect.bottom) > 1 || Math.abs(row.title - caption.top) > 1)
                    issues.push(`uneven card row: ${id}`);
            }
            // Test the actual hit stack, including spare space beside section links.
            for (const card of all('[data-entry]')) {
                card.scrollIntoView({block: 'center', behavior: 'instant'});
                const r = box(card), main = card.querySelector('a.entry');
                const hit = (x, y) => document.elementFromPoint(x, y)?.closest('a');
                if (hit(r.right - 10, r.bottom - 10) !== main) issues.push(`dead card padding: ${card.dataset.entry}`);
                for (const sub of all('.sections a', card)) {
                    const s = box(sub);
                    if (hit(s.left + s.width / 2, s.top + s.height / 2) !== sub ||
                        hit(r.left + 8, s.top + s.height / 2) !== main || sub.closest('a.entry'))
                        issues.push(`blocked section or gutter: ${sub.id}`);
                }
            }
            scrollTo({ top: start, behavior: 'instant' });
        }
        for (const area of areas) {
            const legend = area.querySelector('.legend');
            if (legend.scrollWidth > legend.clientWidth + 1) issues.push(`legend overflow: ${area.dataset.volume}`);
            for (const other of areas) {
                if (Math.abs(box(area.parentElement).top - box(other.parentElement).top) < 1 &&
                    Math.abs(box(area).bottom - box(other).bottom) > 1) issues.push('unaligned domain plates');
            }
        }
        for (const frame of [...areas, ...frames]) {
            const name = frame.dataset.thumbnail || frame.dataset.volume;
            const svg = frame.querySelector('svg');
            if (!svg || !box(svg).height) { issues.push(`missing SVG: ${name}`); continue; }
            const r = box(frame), s = box(svg);
            if (frame.dataset.thumbnail && (s.width < Math.min(240, innerWidth * .75) ||
                Math.abs(r.height - r.width * 5/8) > 1)) issues.push(`thumbnail size: ${name}`);
            const outside = (a,b) => Math.max(b.left-a.left, a.right-b.right, b.top-a.top, a.bottom-b.bottom) > 1;
            if (outside(s,r)) issues.push(`SVG exceeds frame: ${name}`);
            const texts = all('text', svg).filter(e => box(e).width);
            texts.forEach((text,i) => {
                const a = box(text);
                if (outside(a,s)) issues.push(`clipped label: ${name} / ${text.textContent}`);
                for (const other of texts.slice(i+1)) {
                    const b = box(other);
                    if (Math.min(a.bottom,b.bottom) - Math.max(a.top,b.top) > 1.5 &&
                        Math.min(a.right,b.right) - Math.max(a.left,b.left) > 1.5)
                        issues.push(`overlap: ${name} / ${text.textContent} / ${other.textContent}`);
                }
            });
        }
        return issues;
    }''', english)
    assert not issues, (page.url, page.viewport_size, issues)


def check_catalogs(page, visit):
    """Match both levels of the atlas to the section catalogs, including merges."""
    expected = page.locator('.volume[data-domain]').evaluate_all('''volumes => volumes.map(v => ({
      route: v.dataset.domain,
      groups: [...v.querySelectorAll('.atlas .group')].map(g => ({
        id: g.id, title: g.querySelector('h3 a').textContent,
        links: [...g.querySelectorAll('[data-entry]')].flatMap(entry => {
          const links = [...entry.querySelectorAll('.sections a')];
          return (links.length ? links : [entry.querySelector('.entry')]).map(e => e.href);
        })
      }))
    }))''')
    for subject in expected:
        visit(subject['route'] + '/')
        actual = page.locator('.catalog .fam').evaluate_all('''families => families.map(g => ({
          id: g.id, title: g.querySelector('h2').textContent,
          links: [...g.querySelectorAll('a.card')].map(e => e.href)
        }))''')
        assert actual == subject['groups'], subject['route']
        cards = page.locator('.catalog .card')
        assert cards.count() == cards.locator('[data-thumbnail] svg').count()
        issues = cards.evaluate_all('''els => {
          const rect = e => e.getBoundingClientRect();
          const frames = els.map(e => rect(e.querySelector('.plate')));
          const dx = frames[0].x, w = frames[0].width;
          const starts = [...new Set(frames.map(f => f.left).sort((a,b)=>a-b))];
          const pitch = (starts.find(x => x > dx + 1) ?? dx+w) - dx;
          const errors = [], titles = new Set();
          els.forEach((e,i) => {
            const f = frames[i], body = rect(e.querySelector('.body'));
            const col = Math.round((f.x-dx)/pitch);
            const caption = e.querySelector('.body').textContent.trim();
            if (!caption || titles.has(caption) || caption !== e.title) errors.push(`caption: ${e.id}`);
            titles.add(caption);
            if (Math.abs(f.width-w)>1 || Math.abs(f.height-w*5/8)>1 || Math.abs(f.x-dx-col*pitch)>1 ||
                Math.abs(body.left-f.x-(rect(els[0].querySelector('.body')).left-dx))>1)
              errors.push(`alignment: ${e.id}`);
          });
          return errors;
        }''')
        assert not issues, (page.url, issues)


def check_widget_labels(page):
    # The static gallery has tighter tracks than article pages. A number may
    # not wrap, but a model name in its own tick-note can sit underneath it.
    issues = page.evaluate('''() => {
        const issues = [];
        const rect = el => el.getBoundingClientRect();
        const name = el => el.closest('.gallery li.card').id;
        const tracks = document.querySelectorAll('.figure .slider .ticks, .calc .axis, .mb .axis');
        if (!tracks.length) issues.push('missing widget axes');
        for (const track of tracks) {
            const ticks = [...track.children].filter(el => rect(el).width)
                .sort((a,b) => rect(a).left - rect(b).left);
            ticks.forEach((tick, i) => {
                const r = rect(tick);
                const range = new Range();
                for (const node of tick.childNodes) {
                    if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) continue;
                    range.selectNodeContents(node);
                    if (new Set([...range.getClientRects()].map(x => Math.round(x.top))).size > 1)
                        issues.push(`${name(tick)}: wrapped tick ${node.textContent}`);
                }
                if (i && rect(ticks[i - 1]).right > r.left)
                    issues.push(`${name(tick)}: overlapping ticks at ${tick.textContent}`);
            });
        }
        for (const svg of document.querySelectorAll('.figure-body svg')) {
            const s = rect(svg);
            if (!s.width || getComputedStyle(svg).overflow === 'visible') continue;
            for (const text of svg.querySelectorAll('text')) {
                const t = rect(text);
                if (t.width && Math.max(s.left-t.left, t.right-s.right, s.top-t.top, t.bottom-s.bottom) > 1)
                    issues.push(`${name(text)}: clipped SVG text ${text.textContent}`);
            }
        }
        return issues;
    }''')
    assert not issues, (page.url, page.viewport_size, issues)


def check_completion(page, base, width):
    # Start at the real question. The server-rendered row, reset and the
    # independent, live free-input encoder must agree before and after hydration.
    lab = page.locator('#tokenizer-workbench')
    page.locator('.bridge a').click()
    expect(page).to_have_url(base + 'tokenizer/#tokenizer-workbench')
    expect(lab).to_be_in_viewport()
    field = lab.locator('textarea#tokenizer-input')
    expect(field).to_be_enabled()
    stem = '我昨天买了一本'
    original = ['35946', '104373', '99565', '99593', '21894']
    ids = lab.locator('.token-result code')
    expect(field).to_have_value(stem)
    expect(ids).to_have_text(original)
    for ending, expected in [('书', original[:-1] + ['101602']),
                             ('小说', original + ['104032']), ('漫画', original + ['107006'])]:
        button = lab.locator(f'[data-completion="{ending}"]')
        if width < 500:
            button.tap()
        else:
            button.focus()
            button.press('Space')
        expect(button).to_have_attribute('aria-pressed', 'true')
        expect(field).to_have_value(stem + ending)
        expect(lab.locator('.before-tokens code')).to_have_text(original)
        expect(ids).to_have_text(expected)
        expect(lab.locator('.changed code')).to_have_text(expected[-1])
        assert lab.locator('.map-scroll').evaluate('e => e.scrollWidth <= e.clientWidth + 1')
    lab.locator('.restart').click()
    expect(field).to_have_value(stem)
    expect(ids).to_have_text(original)
    expect(lab.locator('.before-tokens')).to_have_count(0)
    field.fill(stem + '书')
    page.evaluate("location.hash = 'takeaway'")
    page.evaluate("location.hash = 'tokenizer-workbench'")
    expect(field).to_have_value(stem + '书')
    field.press('Enter')
    expect(ids).to_have_text(original[:-1] + ['101602'], timeout=30000)
    expect(lab.locator('.map .original')).to_be_visible()


def check_reader(browser, base, width, mode, folder):
    ctx = browser.new_context(viewport={'width': width, 'height': 890}, color_scheme=mode,
                              has_touch=width < 500, reduced_motion='reduce')
    page = ctx.new_page()
    page.set_default_timeout(9000)
    errors = []
    bert_requests = []

    def block_bert(route):
        bert_requests.append(route.request.url)
        route.abort('failed')

    # A Qwen-only interaction must still work if another vocabulary is offline.
    ctx.route('**/tokenizer-data/mbert-*.gz', block_bert)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('response', lambda r: errors.append(f'{r.status}: {r.url}') if r.status >= 400 else None)

    def shot(name):
        if folder:
            page.screenshot(path=folder / f'{name}-{width}-{mode}.png', animations='disabled')

    def visit(route):
        response = page.goto(base + route, wait_until='load', timeout=45000)
        assert response.status == 200, (response.status, response.url)
        page.evaluate('document.fonts.ready')
        assert page.evaluate('document.documentElement.dataset.theme') == mode
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')

    visit('en/')
    check_atlas(page, english=True)
    visit('widgets/')
    check_widget_labels(page)
    visit('')
    check_atlas(page)
    shot('home')
    if width >= 1200:
        expect(page.locator('.pan-nav')).to_be_hidden()
        assert page.locator('#transformer-canvas').evaluate('e => e.scrollWidth <= e.clientWidth + 1')
        # The desktop measure includes the header and footer content, not
        # their padding. A narrower page must shrink the gutters between cards.
        assert page.evaluate('''() => {
            const box = e => e.getBoundingClientRect();
            const paper = box(document.querySelector('.map-paper'));
            const home = getComputedStyle(document.querySelector('main.home'));
            const width = document.documentElement.clientWidth;
            const measure = Math.min(1144, width - 2 * parseFloat(home.paddingLeft));
            if (Math.abs(paper.width - measure) > 1 || Math.abs(paper.left + paper.right - width) > 1)
                return false;
            for (const el of document.querySelectorAll('.topbar, .masthead, #contents .atlas, #question-atlas, .footer')) {
                const b = box(el), style = getComputedStyle(el);
                if (Math.abs(b.left + parseFloat(style.paddingLeft) - paper.left) > 1 ||
                    Math.abs(b.right - parseFloat(style.paddingRight) - paper.right) > 1) return false;
            }
            const groups = getComputedStyle(document.querySelector('.atlas .groups'));
            const gap = parseFloat(groups.columnGap);
            if (gap > 40.1 || Math.abs(gap * 3 + 4 * 256 - measure) > 1) return false;
            return [...document.querySelectorAll('.atlas [data-entry]')].every(e => Math.abs(box(e).width - 256) <= 1)
                && [...document.querySelectorAll('#transformer-canvas text')].every(e =>
                    parseFloat(getComputedStyle(e).fontSize) * e.getScreenCTM().a >= 12);
        }'''), 'Keep the centered home measure, four illustrated tracks and legible Transformer labels'
    if width == 768:
        page.locator('.pan-nav button').last.click()
        expect(page.locator('.fig .pbar.top').first).to_be_in_viewport(ratio=.99)
    check_completion(page, base, width)
    # Repeat with motion enabled: an obsolete scroll destination during font
    # loading can leave the input visible but the entire question off screen.
    page.emulate_media(reduced_motion='no-preference')
    visit('')
    page.locator('.bridge a').click()
    expect(page).to_have_url(base + 'tokenizer/#tokenizer-workbench')
    page.wait_for_load_state('load')
    page.evaluate('document.fonts.ready')
    expect(page.locator('#tokenizer-input')).to_be_enabled()
    expect(page.locator('#tokenizer-workbench .prompt')).to_be_in_viewport(ratio=.99)
    expect(page.locator('.token-result code').last).to_be_in_viewport(ratio=.99)
    assert page.evaluate('''async () => {
        const root = getComputedStyle(document.documentElement);
        if (root.scrollBehavior !== 'auto') return false;
        for (let i = 0; i < 12; i++) {
            await new Promise(resolve => requestAnimationFrame(resolve));
            const y = document.querySelector('#tokenizer-workbench').getBoundingClientRect().top;
            if (Math.abs(y - parseFloat(root.scrollPaddingTop)) > 1) return false;
        }
        return true;
    }'''), 'The deep link must keep the experiment below the fixed header'
    page.emulate_media(reduced_motion='reduce')
    visit('')
    check_catalogs(page, visit)
    visit('')
    # Immediately follow a directory link after removing the selected strip.
    picker = page.locator('astro-island:not([ssr]) .models .picker')
    for index in (1, 0):
        picker.locator('.more').click()
        picker.get_by_role('option').nth(index).click()
        expect(page.locator('.diagram .detail')).to_have_count(index)
    page.locator('.masthead a[href="#contents"]').click()
    expect(page.locator('#wall-structure-title')).to_be_in_viewport()
    page.locator('#fam-attention a').click()
    expect(page).to_have_url(base + 'structure/#attention')
    expect(page.locator('#fam-attention')).to_be_in_viewport()
    visit('#attention')
    expect(page.locator('[data-entry="attention"]')).to_be_in_viewport()
    page.locator('#header-return').click()
    expect(page.locator('h1')).to_be_in_viewport()
    links = page.locator('[data-entry] .entry').evaluate_all('els => els.map(e => [e.title, e.href])')
    assert len(links) == len(list(TOPICS.glob('*.mdx')))
    page.locator('astro-island:not([ssr]) .trigger').click()
    box = page.get_by_role('combobox', name='搜索关键词')
    first = page.locator('#search-opt-0 a')
    for title, target in links:
        box.fill(title)
        expect(first).to_have_attribute('href', urlsplit(target).path)
        assert first.locator('.tt').evaluate('e => e.firstChild.textContent') == title
    for key, route in QUERIES.items():
        box.fill(key)
        pattern = re.escape(urlsplit(base).path + route)
        expect(first).to_have_attribute('href', re.compile('^' + pattern + ('' if route == 'models/' else '$')))
    for key, target in [('模型仓库', ''), ('README.md', '#readme'), ('generation_config.json', '#generation'),
                        ('tokenizer_config.json', '#chat'), ('config.json', '#config'), ('merges.txt', '#vocabulary'),
                        ('model.safetensors', '#weights'), ('model.safetensors.index.json', '#shards')]:
        box.fill(key)
        guide = page.locator(f'#search-list a[href="{urlsplit(base).path}models/files/{target}"]')
        expect(guide).to_contain_text('TODO')
    box.fill('')
    expect(page.locator('#search-list a[href*="/models/files/"]')).to_have_count(0)
    page.keyboard.press('Escape')
    expect(box).not_to_be_visible()
    page.goto(base + '#wall-post-training')
    expect(page).to_have_url(base + '#wall-post-training')
    expect(page.locator('#wall-post-training-title')).to_be_in_viewport()
    shot('atlas')
    page.locator('#header-return').click()
    expect(page.locator('h1')).to_be_in_viewport()
    page.goto(base + '#wall-post-training')
    expect(page).to_have_url(base + '#wall-post-training')
    expect(page.locator('#wall-post-training-title')).to_be_in_viewport()
    page.locator('[data-entry="ppo-gae"] .entry').click()
    expect(page.locator('h1')).to_contain_text('PPO 与 GAE')
    page.locator('.reading-tools a[href="#python-example"]').click()
    expect(page.locator('#python-example')).to_be_in_viewport()
    assert page.locator('.katex').count() > 0
    assert not page.locator('.katex-error').count()
    shot('ppo')

    visit('paths/')
    expect(page.locator('[data-lens]')).to_have_count(4 * len(page.locator('#investigations article').all()))
    page.locator('#kv-selection [data-lens="verify"]').click()
    calculator = page.locator('#kv-calc[data-ready]')
    expect(calculator).to_be_in_viewport()
    expect(calculator).to_contain_text('压缩条目按长期平均算')
    expect(calculator.locator('.readout')).to_contain_text('20.6')
    shot('qsa')

    captures, runs = set(), set()
    for slug in ('tokenizer', 'mha', 'vlm', 'omni', 'kv-sharing', 'gptq', 'moe', 'awq', 'vit', 'sampling',
                 'request-scheduling', 'grpo', 'kv-cache', 'sft', 'models/files'):
        visit(slug + '/')
        if slug == 'models/files':
            expect(page.locator('meta[name=robots]')).to_have_attribute('content', 'noindex')
            expect(page.locator('.side [aria-current=page]')).to_contain_text('TODO')
            assert sorted(page.locator('.filenames a').all_text_contents()) == sorted(SOURCES['sources']['text']['members'])
            expect(page.locator('#tokens + p')).to_contain_text('Raw pointer file')
            expect(page.locator('#shards + p')).to_contain_text('Raw')
            expect(page.locator('#readme + p')).to_contain_text('Training Stage')
            expect(page.locator('#chat + p')).to_contain_text('add_generation_prompt=True')
            expect(page.locator('.suffix code')).to_have_text(r'<think>\n\n</think>\n\n')
            # On small screens the fragment link must share a line with the heading.
            orphaned = page.locator('article :is(h2, h3)[id]').evaluate_all('''headings => headings.filter(h => {
                const link = h.querySelector('.heading-link');
                if (!link) return true;
                const range = document.createRange();
                range.selectNodeContents(h);
                range.setEndBefore(link);
                const box = link.getBoundingClientRect();
                const middle = box.top + box.height / 2;
                return !Array.from(range.getClientRects()).some(r => r.width && r.top <= middle && middle <= r.bottom);
            }).map(h => h.id)''')
            assert not orphaned, (width, mode, orphaned)
            expect(page.locator('.trials tbody tr')).to_have_count(3)
            trials = page.locator('.trials tbody tr').evaluate_all(
                'rows => rows.map(row => Array.from(row.cells, c => c.textContent).slice(1).join(" "))')
            assert trials == [' '.join(line.split()[:3]) for line in RECORDS['examples']['thinking']['stdout'].splitlines()]
            for name in ('storage', 'shards'):
                expect(page.locator(f'details[data-run="{name}"]')).to_have_js_property('open', False)
            expect(page.locator('#run-single_file .pairs span')).to_have_text(['我喜欢 109366', '吃 99405', '苹果 104167'])
            page.locator('astro-island:not([ssr]) .trigger').click()
            box.fill('model.safetensors')
            page.locator('#search-list a[href$="/models/files/#weights"]').click()
            expect(box).not_to_be_visible()
            expect(page.locator('#weights')).to_be_in_viewport()
            expect(page.locator('#weights + p a[href*="/tokenizer/"]')).to_have_attribute(
                'href', urlsplit(base).path + 'tokenizer/#token-id-与嵌入矩阵')
            expect(page.locator('#weights + p a[href*="/tokenizer/"]')).to_contain_text('前 16 个分量（绝对值）')
        if slug == 'vlm':
            grid = page.locator('#vision-grid')
            for h, expected in [(224, [128, 128, 98, 98]), (448, [256, 256, 196, 196])]:
                grid.locator(f'input[value="{h}"]').check()
                visible = grid.locator('.reading:visible')
                assert visible.evaluate_all('es => es.map(e => +e.dataset.count)') == expected
                assert all(e.locator('svg').bounding_box()['width'] > 70 for e in visible.all())
            grid.evaluate('e => e.scrollIntoView({block:"start",behavior:"instant"})')
            shot('vision')
        if slug == 'grpo':
            lab = page.locator('#experiment-grpo-missing')
            page.locator('.reading-tools a[href="#experiment-grpo-missing"]').click()
            options = lab.get_by_role('radio')
            reset = lab.locator('[data-experiment-reset]')
            expect(reset).to_be_visible()
            for i, results in [(0, ['−0.5477', '−0.5477']), (1, ['0.0000', '0.0000']), (2, ['0.0000', '−0.2182'])]:
                if i == 1:
                    options.first.press('ArrowRight')
                else:
                    options.nth(i).click()
                expect(options.nth(i)).to_have_attribute('aria-checked', 'true')
                expect(lab.locator('.focus .num')).to_have_text(results)
            shot('missing')
            reset.click()
            expect(options.first).to_have_attribute('aria-checked', 'true')
            options.last.click()
            expect(reset).to_have_text('恢复默认')
            expect(lab.locator('.focus .num')).to_have_text(['0.0000', '−0.2182'])
            page.locator('.reading-tools a[href="#evidence"]').click()
            item = page.locator('#evidence li:has(a[href*="grpo_trainer.py"])').last
            expect(item).to_be_visible()
            item.locator('.type').click()
            params = parse_qs(urlsplit(item.locator('.correction').get_attribute('href')).query)
            assert params['quote'] == [item.locator('p').first.text_content()]
            assert urlsplit(params['page_url'][0]).fragment == item.get_attribute('id') == urlsplit(page.url).fragment
            page.reload()
            expect(item).to_be_in_viewport()
            expect(item).to_be_visible()
            shot('evidence')
        if slug == 'tokenizer':
            pairs = page.locator('main .prose li').filter(has_text=re.compile('109,111|115,589'))
            expect(pairs).to_have_count(2)
            for line in pairs.all():
                assert '**' not in line.inner_text()
                expect(line.locator('strong').last).to_have_text('喜欢')
            tokens = page.locator('[data-token-run]')
            ids = tokens.locator('[data-token-id]').evaluate_all('els => els.map(e => +e.dataset.tokenId)')
            assert ids == RECORDS['tokenizer']['ids']
            assert tokens.locator('[data-role="content"][data-token-id]').count() == 4
            assert tokens.locator('[data-special="true"]').count() == 3
            assert tokens.locator('[data-role="thinking"][data-special="false"]').count() == 2
            tokens.locator('.template summary').click()
            assert tokens.locator('.template p').text_content() == RECORDS['tokenizer']['prompt']
            tokens.locator('.pieces summary').click()
            expect(tokens.locator('.pieces p')).to_have_text(' · '.join(RECORDS['tokenizer']['pieces']))
            assert page.locator('.steps:not(.toy) li').evaluate_all(
                'els => els.map(e => +e.dataset.merges)') == [0, 4, 8, 11]
            assert page.locator('main a[href$="/embedding/"]').count() == 1
            assert page.locator('#evidence li[id]').count() == len(page.locator('#evidence .works a').all())
            for citation in page.locator('#evidence li[id]').all():
                key = citation.get_attribute('id')
                page.goto(base + 'tokenizer/#' + key)
                expect(citation).to_be_in_viewport()
                query = parse_qs(urlsplit(citation.locator('.correction').get_attribute('href')).query)
                assert urlsplit(query['page_url'][0]).fragment == key
                assert query['quote'] == [citation.locator('p').first.text_content()]
            page.locator('#evidence summary').click()
            expect(page.locator('#evidence details')).not_to_have_attribute('open', '')
            assert page.evaluate('''() => document.querySelector('.footer').getBoundingClientRect().top
                - document.querySelector('#tokenizer-workbench').getBoundingClientRect().bottom''') < 844
            # Exercise the actual Web Worker, not a pre-computed preset.
            workbench = page.locator('#tokenizer-workbench')
            workbench.scroll_into_view_if_needed()
            field = workbench.locator('textarea#tokenizer-input')
            if workbench.locator('.presets').evaluate('e => e.scrollWidth > e.clientWidth + 1'):
                expect(workbench.locator('.help .scroll-hint')).to_be_visible()
            for phrase in ('喜欢吃苹果', '我喜欢吃苹果'):
                expect(workbench.locator(f'[data-phrase="{phrase}"]')).to_be_visible()
            results = workbench.locator('.token-result code')
            prompt = tokens.locator('.template p').text_content()
            assert prompt.endswith('\n\n') and len(prompt.encode()) == 90
            for value, reference in [
                ('a\nb', [64, 198, 65]),
                ('a\nb\n\n', [64, 198, 65, 271]),
                (prompt, RECORDS['tokenizer']['ids']),
                ('喜欢吃苹果', [115844, 104167]),
                ('我喜欢吃苹果', [109366, 99405, 104167]),
            ]:
                field.fill(value)
                field.press('Enter')
                expect(results).to_have_text([str(n) for n in reference], timeout=30000)
                expect(field).to_have_value(value)
            workbench.locator('[data-template]').click()
            expect(field).to_have_value(prompt)
            expect(results).to_have_text([str(n) for n in RECORDS['tokenizer']['ids']])
            assert not bert_requests, bert_requests
            field.fill('我喜欢吃苹果。Tokenization is unbelievably useful.')
            field.press('Enter')
            expected = [str(n) for n in RECORDS['tokenizer']['example']]
            expect(results).to_have_text(expected, timeout=30000)
            workbench.locator('.token-result button').last.click()
            expect(workbench.locator('.byte-ruler')).to_be_visible()
            assert workbench.locator('.byte.active').inner_text() == '2E'
            assert workbench.locator('.byte').evaluate_all('''bytes => bytes.every(b => {
              const r = new Range();
              r.selectNodeContents(b);
              return r.getClientRects().length === 1;
            })'''), 'A hexadecimal byte wraps across lines'
            for region in workbench.locator('.map-scroll,.byte-ruler').all():
                if region.evaluate('e => e.scrollWidth > e.clientWidth + 1'):
                    expect(region).to_have_attribute('tabindex', '0')
            shot('worker')
            for text, token in [('is', '285'), (' is', '374')]:
                field.fill(text)
                field.press('Enter')
                expect(results).to_have_text([token])
            field.fill('我喜欢吃苹果。Tokenization is unbelievably useful.')
            field.press('Enter')
            expect(results).to_have_text(expected)
            field.fill('长' * 43)
            field.press('Enter')
            expect(workbench.locator('.feedback')).to_contain_text('128')
            expect(results).to_have_text(expected)
            field.fill('')
            field.press('Enter')
            expect(workbench.locator('.readout')).to_contain_text('输入为空')
            workbench.locator('.presets button').first.click()
            expect(results.first).to_be_visible()
        for fig in page.locator('[data-capture]').all():
            key = fig.get_attribute('data-capture')
            captures.add(key)
            meta = SOURCES['screenshots'][key]
            img = fig.locator('img')
            img.scroll_into_view_if_needed()
            img.evaluate('e => e.decode()')
            assert img.evaluate('e => [e.naturalWidth,e.naturalHeight]') == [meta['width'], meta['height']]
            original = urlsplit(base).path + 'observations/' + key + '.webp'
            assert fig.locator('.scan a').get_attribute('href') == original
            assert fig.locator('..').locator('.scan-tools a').get_attribute('href') == original
            scan = fig.locator('.scan')
            if scan.evaluate('e => e.scrollWidth > e.clientWidth + 1'):
                expect(fig.locator('.scan-tools span')).to_be_visible()
                assert scan.evaluate('e => {e.scrollLeft=e.scrollWidth;return e.scrollLeft>0}')
            details = fig.locator('..').locator('details')
            details.locator('summary').click()
            expect(details).to_contain_text(SOURCES['sources'][meta['model']]['sha'])
        for run in page.locator('[data-run]').all():
            key = run.get_attribute('data-run')
            runs.add(key)
            assert run.locator('samp').text_content() == RECORDS['examples'][key]['stdout']
            run.locator('summary').click()
            expect(run.locator('samp')).to_be_visible()
            expect(run.locator('.code-bar span').first).to_have_text('Python')
            expected = (ROOT / f'scripts/observations/{key}.py').read_text().rstrip()
            assert run.locator('pre code').text_content().rstrip() == expected
            if key == 'heads':
                run.locator('.code-bar button').click()
                expect(run.locator('.code-result')).to_have_text('已复制')
                shot('source')
        for sample in page.locator('[data-config]').all():
            model, name = [sample.get_attribute('data-' + key) for key in ['config', 'file']]
            subset = json.loads(sample.locator('pre').text_content())
            original = json.loads((ROOT / 'public/snapshots' / model / name).read_text())

            def matches(a, b):
                return all(matches(v, b[k]) for k, v in a.items()) if isinstance(a, dict) else a == b

            assert matches(subset, original), (model, name)
            sample.locator('summary').click()
            expect(sample.locator('details')).to_contain_text(SOURCES['sources'][model]['sha'])
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), slug
    assert captures == set(SOURCES['screenshots']) and runs == set(RECORDS['examples'])
    # Old direct links must still expose the recorded output after folding it.
    for name in ('chat_ids', 'generation', 'storage', 'shards'):
        # Reload the document, not just its fragment with the previous details still open.
        page.goto('about:blank')
        visit('models/files/#run-' + name)
        example = page.locator(f'details[data-run="{name}"]')
        expect(example).to_have_js_property('open', True)
        expect(example.locator('samp')).to_be_in_viewport()
        expect(example.locator('samp')).to_have_text(RECORDS['examples'][name]['stdout'])
    for route, anchor in BOOKMARKS.items():
        page.goto(base + route.replace('#', '?via=bookmark#'), wait_until='commit', timeout=35000)
        page.wait_for_url(base + 'request-scheduling/?via=bookmark#' + anchor, timeout=35000)
        page.wait_for_load_state('load')
        page.evaluate('document.fonts.ready')
        assert unquote(urlsplit(page.url).fragment) == anchor
        dest = page.locator(f'[id="{anchor}"]')
        expect(dest).to_be_in_viewport()
        page.wait_for_function('id => document.getElementById(id).getBoundingClientRect().top >= 32', arg=anchor)
    ctx.close()
    assert not errors, errors[:5]
    print(f'{width} {mode}: {len(links)} titles, {len(QUERIES)} queries, {len(captures)} screenshots, '
          f'{len(runs)} Python runs, {len(BOOKMARKS)} bookmarks, no console or HTTP errors', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base')
    parser.add_argument('--channel', help='Use e.g. chrome instead of bundled Chromium')
    parser.add_argument('--screenshots', type=Path)
    parser.add_argument('--widths', nargs='+', type=int, default=[390, 1024, 1440])
    args = parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel)
        for width in args.widths:
            for mode in ['light', 'dark']:
                check_reader(browser, args.base.rstrip('/') + '/', width, mode, args.screenshots)
        browser.close()
