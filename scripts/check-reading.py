"""Optional end-to-end reader checks. Requires Playwright Python and Chromium.

Supply the actual Pages root including the path prefix, not the repository URL.
Run against the local production build first, then against the deployed site.
"""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import unquote, urlsplit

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
}


def check_reader(browser, base, width, mode, folder):
    ctx = browser.new_context(viewport={'width': width, 'height': 890}, color_scheme=mode,
                              has_touch=width < 500, reduced_motion='reduce')
    page = ctx.new_page()
    page.set_default_timeout(9000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('response', lambda r: errors.append(f'{r.status}: {r.url}') if r.status >= 400 else None)

    def shot(name):
        if folder:
            page.screenshot(path=folder / f'{name}-{width}-{mode}.png')

    def visit(route):
        response = page.goto(base + route, wait_until='load', timeout=45000)
        assert response.status == 200, (response.status, response.url)
        page.evaluate('document.fonts.ready')
        assert page.evaluate('document.documentElement.dataset.theme') == mode
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')

    visit('')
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
    page.keyboard.press('Escape')
    expect(box).not_to_be_visible()
    page.locator('.plates a[href="#wall-post-training"]').click()
    expect(page.locator('#wall-post-training-title')).to_be_in_viewport()
    page.locator('[data-entry="ppo-gae"] .entry').click()
    expect(page.locator('h1')).to_contain_text('PPO 与 GAE')
    page.locator('.reading-tools a[href="#python-example"]').click()
    expect(page.locator('#python-example')).to_be_in_viewport()
    assert page.locator('.katex').count() > 0
    assert not page.locator('.katex-error').count()
    shot('ppo')

    captures, runs = set(), set()
    for slug in ('tokenizer', 'mha', 'vlm', 'omni', 'kv-sharing', 'gptq', 'moe', 'awq', 'vit', 'sampling', 'request-scheduling'):
        visit(slug + '/')
        if slug == 'tokenizer':
            tokens = page.locator('[data-token-run]')
            ids = tokens.locator('[data-token-id]').evaluate_all('els => els.map(e => +e.dataset.tokenId)')
            assert ids == RECORDS['tokenizer']['ids']
            assert tokens.locator('> p').text_content() == RECORDS['tokenizer']['prompt'].replace('\n', '\\n')
            tokens.locator('summary').click()
            expect(tokens.locator('details p')).to_have_text(' · '.join(RECORDS['tokenizer']['pieces']))
            # Exercise the actual Web Worker, not a pre-computed preset.
            workbench = page.locator('#tokenizer-workbench')
            workbench.scroll_into_view_if_needed()
            field = workbench.locator('input')
            field.fill('我喜欢吃苹果。Tokenization is unbelievably useful.')
            field.press('Enter')
            expected = [str(n) for n in RECORDS['tokenizer']['example']]
            results = workbench.locator('.token-result code')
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
            assert fig.locator('.scan-tools a').get_attribute('href') == urlsplit(base).path + 'observations/' + key + '.webp'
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
