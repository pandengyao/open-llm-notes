"""Follow rendered model cards into the actual section and verify the reverse association.

Pass a running /open-llm-notes/ URL. Playwright and Chromium are optional developer tools.
Every card is inspected; --walk-all also activates the non-specialized cards at each width.
"""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

SIZES = {1440: 960, 1280: 900, 1024: 880, 768: 900, 375: 844, 320: 720}
CASES = {
    'qsa': ('kv-cache/#qsa-cache', 'Qwen4-35B-A3B', 'modeling_qwen4_moe.py#L1181'),
    'csa2': ('sparse-compressed/#csa2', 'CSA2', 'inference/model.py#L562'),
    'block-sparse': ('sparse-compressed/#minimax-blocks', 'MiniMax-M3.1-Flash', 'modeling_minimax_m3_vl.py#L410'),
    'kpool': ('sparse-compressed/#glm-kpool', 'KPool', 'modeling_glm5_next.py#L1067'),
}

# Validate actual label positions, not only the outer SVG or the presence of its markup.
GEOMETRY = '''els => {
  const issues = [];
  const rect = e => e.getBoundingClientRect();
  for (const svg of els) {
    const r = rect(svg), id = svg.closest('[data-thumbnail],[data-plate]').dataset;
    if (!r.width || !r.height) issues.push(['invisible', id]);
    const labels = [...svg.querySelectorAll('text')];
    labels.forEach((e,i) => {
      const a = rect(e);
      if (Math.max(r.left-a.left, r.top-a.top, a.bottom-r.bottom, a.right-r.right)>1)
        issues.push(['clipped',id,e.textContent]);
      for (const f of labels.slice(i+1)) {
        const b = rect(f);
        if (Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1.5 && Math.min(a.right,b.right)-Math.max(a.left,b.left)>1.5)
          issues.push(['overlap',id,e.textContent,f.textContent]);
      }
    });
  }
  return issues;
}'''


def review(browser, base, width, scheme, folder, walk_all):
    page = browser.new_page(viewport={'width': width, 'height': SIZES[width]}, has_touch=width <= 1024,
                            color_scheme=scheme, reduced_motion='reduce')
    page.set_default_timeout(9000)
    errors, records = [], {}
    loc = page.locator
    page.on('pageerror', lambda e: errors.append(f'{page.url}: {e}'))
    page.on('console', lambda m: errors.append(f'{page.url}: {m.text}') if m.type == 'error' else None)
    page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)

    def settled():
        page.wait_for_load_state('load')
        page.evaluate('document.fonts.ready')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), page.url
        assert loc('html').get_attribute('data-theme') == scheme

    def shot(tag):
        if folder:
            page.mouse.move(0, 0)
            page.screenshot(path=folder / f'{slug}-{width}-{scheme}{tag}.png', animations='disabled')

    page.goto(base + 'models/')
    profiles = loc('.shortcuts a').evaluate_all('es => es.map(a => a.href)')
    count = 0
    for profile in profiles:
        slug = urlsplit(profile).path.split('/')[-2]
        page.goto(profile)
        settled()
        prompt = loc('main .explore')
        expect(prompt).to_have_count(1)
        assert page.evaluate('''() => {
            const boxes = ['.page-head', '.strip', '.legend', '.explore', '.spec', '.catalog']
              .map(s => document.querySelector(s).getBoundingClientRect());
            const strip = document.querySelector('.strip-wrap');
            return strip.scrollWidth <= strip.clientWidth &&
              boxes.every((r, i) => r.height && (!i || r.top >= boxes[i-1].bottom - 1));
        }'''), slug
        if slug == 'qwen4-35b-a3b':
            expect(prompt).to_be_in_viewport(ratio=.99)
            expect(loc('.legend')).to_be_in_viewport(ratio=.99)
            expect(loc('.facts')).to_contain_text('QSA 查询头')
            expect(loc('.facts')).to_contain_text('QSA KV 头')
        if slug == 'amazon-ergo':
            expect(loc('.strip')).to_have_attribute('aria-label', '64 层：滑动窗口 48 层，全局注意力 16 层')
            expect(loc('.legend a')).to_have_text(['滑动窗口', '全局注意力'])
            expect(loc('a.card[data-mechanism="gqa"]')).to_have_count(1)
        url = prompt.evaluate('a => a.href')
        anchor = urlsplit(url).fragment
        assert anchor and url.startswith(base), url
        if width <= 1024:
            prompt.tap()
        else:
            prompt.press('Enter')
        expect(page).to_have_url(url)
        settled()
        expect(loc(f'main :is(h2,h3)[id="{anchor}"]')).to_be_in_viewport(ratio=.97)
        shot('-question')
        page.go_back()
        expect(page).to_have_url(profile)
        settled()
        if folder and width == 1440 and scheme == 'light':
            # Capture from the top of the document so its sticky header never overlays a tall catalog.
            bounds = loc('.catalog').bounding_box()
            page.screenshot(full_page=True, clip=bounds, path=folder / f'{slug}-catalog.png')
        cards = loc('main a.card[data-mechanism]')
        assert cards.count() and cards.count() == loc('main a.card').count() == cards.locator('svg').count()
        issues = cards.locator('svg').evaluate_all(GEOMETRY)
        assert not issues, (slug, width, issues)
        rows = cards.evaluate_all('''es => es.map(e => ({
            key:e.dataset.mechanism, role:e.dataset.reading, id:e.id.slice(5), url:e.href,
            name:e.querySelector('strong').textContent, scope:e.querySelector('.scope').textContent,
            diagram:e.querySelector('[data-thumbnail]').dataset.thumbnail,
            note:e.querySelector('.note').textContent, link:e.querySelector('.go').textContent
        }))''')
        records[slug] = rows
        assert len({r['id'] for r in rows}) == len(rows)
        for r in rows:
            key, dest = r['key'], r['url']
            assert all(r.values()) and dest.startswith(base), (slug, r)
            if key in CASES:
                route, heading, source = CASES[key]
                assert dest == base + route and r['diagram'] == key and r['role'] == 'variant', r
                assert loc(f'#part-{key}').count() == loc(f'#part-{r["id"]}').count() == 1
                assert dest in loc('.legend a').evaluate_all('es => es.map(e => e.href)'), r
            elif not walk_all and r['role'] == 'principle':
                continue
            card = loc(f'main a.card[data-mechanism="{key}"]')
            card.evaluate('e => e.scrollIntoView({block:"center",behavior:"instant"})')
            if key in CASES:
                shot('')
            if width < 1200:
                card.locator('strong').tap()
            else:
                card.press('Enter')
            expect(page).to_have_url(dest)
            settled()
            anchor = urlsplit(dest).fragment
            start = loc(f'[id="{anchor}"]') if anchor else loc('main h1')
            expect(start).to_be_in_viewport(ratio=.97)
            assert start.bounding_box()['y'] >= (42 if width <= 1024 else 60), (dest, start.bounding_box())
            r['heading'] = start.inner_text().strip('#\n')
            r['generalExample'] = loc('#worked-example').inner_text().strip('#\n')
            if key in CASES:
                assert heading in r['heading'], r
                r['implementation'] = loc(f'main a[href*="{source}"]').first.get_attribute('href')
                assert r['implementation'].startswith('https://')
                assert not loc(f'[data-plate="{key}"] svg').evaluate_all(GEOMETRY)
                expect(loc(f'[data-plate="{key}"] svg')).to_be_visible()
                shot('-landing')
            reverse = loc(f'.used a[href="{urlsplit(profile).path}"]')
            if r['role'] == 'contrast':
                expect(reverse).to_have_count(0)
            else:
                expect(reverse).to_have_count(1)
                if r['role'] == 'variant':
                    expect(reverse).to_contain_text(r['name'])
            count += 1
            page.go_back()
            expect(page).to_have_url(profile)
            settled()
        print(f'{width} {scheme} {slug}: {len(rows)} cards inspected', flush=True)
    page.close()
    assert not errors, errors[:6]
    if folder:
        (folder / f'{width}-{scheme}.json').write_text(json.dumps(records, ensure_ascii=False, indent=1) + '\n')
    print(f'{width} {scheme}: {count} card activations; headings, examples, SVG bounds, reverse links and console passed', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base')
    parser.add_argument('--channel')
    parser.add_argument('--widths', nargs='+', type=int, default=[1440, 375, 320])
    parser.add_argument('--screenshots', type=Path)
    parser.add_argument('--walk-all', action='store_true')
    args = parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel)
        for w in args.widths:
            for theme in ('light', 'dark'):
                review(browser, args.base.rstrip('/') + '/', w, theme, args.screenshots, args.walk_all)
        browser.close()
