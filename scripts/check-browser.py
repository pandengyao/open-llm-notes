"""Exercise the local directory and reader shell in a real browser (optional Playwright)."""
import argparse
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


VIEWPORTS = (1440, 1280, 1024, 768, 375, 320)
LAYOUT = """() => {
    const failures = [];
    const all = (s) => [...document.querySelectorAll(s)];
    if (document.documentElement.scrollWidth > innerWidth) failures.push('horizontal overflow');
    const language = document.querySelector('.actions > a.lang');
    const english = document.documentElement.lang === 'en';
    if (all('.lang').length !== 1 || language?.nextElementSibling?.id !== 'theme' ||
        !language.previousElementSibling?.matches('.github') ||
        language.innerText.trim() !== (english ? '中文' : 'EN') || !language.offsetWidth)
        failures.push('expected a single visible language link before the theme control');
    const wordmark = document.createRange();
    wordmark.selectNodeContents(document.querySelector('.logo'));
    if (wordmark.getBoundingClientRect().right > document.querySelector('.actions').getBoundingClientRect().left)
        failures.push('wordmark overlaps header controls');
    const header = all('.logo,.tabbar a,.actions > button,.actions > a');
    for (const item of header.filter(e => e.offsetWidth)) {
        const r = item.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        if (!item.contains(hit) || r.right > innerWidth || r.left < 0 || r.height < 43.9 ||
            (item.parentElement.matches('.actions') && r.width < 44))
            failures.push('header target: ' + item.outerHTML.slice(0, 60));
    }
    if (document.querySelector('.strip')) failures.push('redundant directory strip');
    const menu = document.querySelector('#menu');
    if (menu && Boolean(menu.offsetHeight) !== matchMedia('(max-width:64rem)').matches)
        failures.push('unreachable directory menu');
    for (const a of header.filter(e => e.offsetWidth)) {
        const x = a.getBoundingClientRect();
        for (const b of header.filter(e => e !== a && e.offsetWidth)) {
            const y = b.getBoundingClientRect();
            if(x.left < y.right && x.right > y.left && x.top < y.bottom && x.bottom > y.top)
                failures.push('header overlap');
        }
    }
    for (const card of all('.card')) {
        const svg = card.querySelector('svg');
        const r = svg.getBBox(), box = svg.viewBox.baseVal;
        if (!r.width || !r.height || r.x < 0 || r.y < 0 || r.x+r.width > box.width ||
            r.y+r.height > box.height || card.scrollWidth > card.clientWidth + 1)
            failures.push('cover: ' + card.dataset.id);
        const caption = card.querySelector('.caption');
        if (card.closest('[data-domain]').dataset.domain !== 'models' &&
            caption.textContent.trim() !== card.getAttribute('aria-label'))
            failures.push('caption does not preserve the title: ' + card.dataset.id);
    }
    return failures;
}"""
FRAMES = """async () => {
    const nodes = [...document.querySelectorAll('.mast,.logo,.lang,.family:first-child .card,#menu,.section-heading')];
    const frames = new Set();
    for (let i=0; i<36; i++) {
        await new Promise(requestAnimationFrame);
        frames.add(JSON.stringify(nodes.map(n=>n.getBoundingClientRect().toJSON())));
    }
    return frames.size;
}"""


def exercise(browser, base, width, theme, shots):
    touch = width <= 1024
    page = browser.new_page(viewport={'width': width, 'height': 844 if touch else 940},
                            has_touch=touch, is_mobile=touch, color_scheme=theme,
                            reduced_motion='reduce' if theme == 'dark' else 'no-preference')
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    locate = page.locator

    def ready():
        page.wait_for_load_state('load')
        page.evaluate('document.fonts.ready')
        failures = page.evaluate(LAYOUT)
        assert not failures, (page.url, width, theme, failures)

    def click(selector):
        el = locate(selector)
        if touch:
            el.tap()
        else:
            el.click()

    def capture(name):
        if shots:
            page.screenshot(path=shots / f'{width}-{theme}-{name}.png')

    page.goto(base, wait_until='networkidle')
    ready()
    capture('home')
    expect(locate('.tabbar a')).to_have_count(5)
    headings = locate('.volume h2 a')
    expect(headings).to_have_count(4)
    expect(locate('.volume h2 a .mark')).to_have_count(4)
    assert all('→' not in value and '总览' not in value for value in headings.all_text_contents())
    home_card = locate('#home-vlm')
    home_card.evaluate('el=>el.scrollIntoView({block:"center"})')
    before_home = page.evaluate('scrollY')
    click('#home-vlm')
    expect(page).to_have_url(base + 'vlm/')
    click('.crumb a:first-child')
    expect(page).to_have_url(base + '#home-vlm')
    expect(home_card).to_be_in_viewport()
    assert abs(page.evaluate('scrollY') - before_home) < 2
    click('.logo')
    expect(page).to_have_url(base)
    assert locate('html').get_attribute('data-theme') == theme
    click('#theme')
    assert locate('html').get_attribute('data-theme') != theme
    page.reload()
    assert locate('html').get_attribute('data-theme') != theme
    click('#theme')
    for key in ['models', 'structure', 'systems', 'post-training', 'agent']:
        click(f'.tabbar a[data-domain="{key}"]')
        expect(page).to_have_url(base + key + '/')
        ready()
        active = locate('.tabbar [aria-current]')
        expect(active).to_have_count(1)
        assert active.get_attribute('data-domain') == key
        underline = active.evaluate("el=>getComputedStyle(el,'::after').content")
        assert underline == 'none'
        expect(locate('main .crumb')).to_have_count(0)
        expect(locate('main h1')).to_have_text(active.inner_text().strip())
        expect(locate('.side .overview[aria-current]')).to_have_attribute('href', urlsplit(page.url).path)
        expect(locate('main .jump, main nav[aria-label=栏目分组]')).to_have_count(0)
        capture(key)
        if key == 'models':
            expect(locate('.side details, main .family h2')).to_have_count(0)
            assert locate('main h1').evaluate(
                'h=>h.clientHeight < 1.5 * parseFloat(getComputedStyle(h).lineHeight)')
            links = 'links => links.map(a => a.href)'
            urls = locate('main .card').evaluate_all(links)
            assert urls and len(urls) == len(set(urls))
            assert urls == locate('.side a:not(.overview)').evaluate_all(links)
            assert urls == locate('.matches a[data-domain=models]').evaluate_all(links)
            if width == 1440:
                assert locate('main .grid').evaluate(
                    "el=>getComputedStyle(el).gridTemplateColumns.split(' ').length") == 4
            if touch:
                assert page.evaluate(FRAMES) == 1, ('unstable model cards', width, theme)
                click('#menu')
                expect(locate('.side a[aria-current]')).to_be_visible()
                capture('model-drawer')
                click('.close-drawer')
                expect(locate('#menu')).to_be_focused()
            compare = locate('main .section-heading a[href$="/compare/"]')
            assert compare.count() <= 1
            linked = compare.count() == 1
            if linked:
                click('main .section-heading a')
            else:
                page.goto(base + 'compare/')
            expect(page).to_have_url(base + 'compare/')
            ready()
            expect(locate('main .pair select')).to_have_count(2 if linked else 0)
            click('.crumb a')
            expect(page).to_have_url(base + 'models/')
            for idx, url in enumerate(urls):
                selector = f'.card[href="{urlsplit(url).path}"]'
                title = locate(selector).get_attribute('aria-label')
                state = locate(selector).get_attribute('data-state')
                click(selector)
                expect(page).to_have_url(url)
                ready()
                expect(locate('main h1')).to_have_text(title)
                expect(locate('.side [aria-current]')).to_have_attribute('href', urlsplit(url).path)
                assert locate('.neighbors a').evaluate_all(links) == [
                    urls[j] for j in (idx - 1, idx + 1) if 0 <= j < len(urls)]
                if state == 'todo':
                    assert locate('article').inner_html() == 'ToDo'
                    expect(locate('meta[name=robots]')).to_have_attribute('content', 'noindex')
                click('.crumb a:first-child')
                expect(locate(selector + ':target')).to_be_in_viewport()
        if touch and key in ('structure', 'agent'):
            assert page.evaluate(FRAMES) == 1, ('unstable frames', width, theme, key)
    if touch:
        click('#menu')
        page.go_back()
        expect(page).to_have_url(base + 'agent/')
        expect(locate('#menu')).to_be_focused()
        expect(locate('#sidebar')).to_be_hidden()
    else:
        sidebar = locate('#sidebar')
        sidebar.evaluate('el=>el.scrollTop=el.scrollHeight')
        offset = sidebar.evaluate('el=>el.scrollTop')
        click('.side a[href$="/project-instructions/"]')
        expect(page).to_have_url(base + 'agent/project-instructions/')
        ready()
        assert sidebar.evaluate('el=>el.scrollTop') == offset
        click('.side .overview')
        expect(page).to_have_url(base + 'agent/')
    click('.card[data-id="deepseek-harness"]')
    expect(page).to_have_url(base + 'agent/deepseek-harness/')
    ready()
    if touch:
        click('#menu')
        expect(locate('.close-drawer')).to_be_focused()
        expect(locate('.side [aria-current]')).to_be_in_viewport()
        capture('drawer')
        page.keyboard.press('Shift+Tab')
        assert locate('.side').evaluate('(nav) => nav.contains(document.activeElement)')
        page.keyboard.press('Tab')
        expect(locate('.close-drawer')).to_be_focused()
        page.keyboard.press('Escape')
        expect(locate('#menu')).to_be_focused()
    else:
        click('#rail')
        expect(locate('#sidebar')).to_be_hidden()
        page.reload()
        expect(locate('#sidebar')).to_be_hidden()
        page.keyboard.press('[')
        expect(locate('#sidebar')).to_be_visible()
    click('.crumb a:first-child')
    expect(page).to_have_url(base + 'agent/#deepseek-harness')
    expect(locate('.card:target')).to_be_in_viewport()
    ready()
    page.go_back()
    expect(page).to_have_url(base + 'agent/deepseek-harness/')
    page.go_forward()
    expect(locate('.card:target')).to_be_in_viewport()
    position = page.evaluate('scrollY')
    click('#open-search')
    query = locate('#search input')
    for value in ('', '   '):
        query.fill(value)
        page.keyboard.press('Enter')
        expect(locate('.matches a:visible')).to_have_count(0)
        expect(query).to_be_focused()
    query.fill('KV')
    hits = locate('.matches a:visible')
    expect(hits.first).to_have_attribute('href', urlsplit(base).path + 'kv-cache/')
    assert 'DeepSeek' not in locate('.matches').inner_text()
    expect(locate('.matches [data-active]')).to_have_count(1)
    page.keyboard.press('ArrowDown')
    expect(hits.nth(1)).to_be_focused()
    expect(locate('.matches [data-active]')).to_be_focused()
    page.keyboard.press('ArrowUp')
    expect(hits.first).to_be_focused()
    query.fill('qk-norm')
    expect(locate('.matches a:visible')).to_have_count(1)
    page.keyboard.press('Escape')
    expect(locate('#open-search')).to_be_focused()
    assert abs(page.evaluate('scrollY') - position) < 2
    page.keyboard.press('/')
    expect(query).to_have_value('qk-norm')
    query.fill('no-such-title-000')
    expect(locate('.matches p')).to_be_visible()
    query.fill('moe-routing')
    expect(locate('.matches a:visible')).to_have_count(1)
    page.keyboard.press('ArrowDown')
    expect(locate('.matches a:visible')).to_be_focused()
    capture('search')
    page.keyboard.press('Enter')
    expect(page).to_have_url(base + 'moe/')
    ready()
    capture('moe')
    click('#open-search')
    expect(query).to_have_value('moe-routing')
    click('[data-clear]')
    expect(query).to_be_focused()
    click('[data-close]')
    click('#open-search')
    expect(query).to_have_value('')
    page.keyboard.press('Escape')
    click('.crumb a:first-child')
    expect(page).to_have_url(base + 'structure/#moe')
    expect(locate('.card:target')).to_be_in_viewport()
    for topic in ['attention', 'residual', 'rmsnorm']:
        click(f'.card[data-id="{topic}"]')
        expect(page).to_have_url(base + topic + '/')
        ready()
        click('.crumb a:first-child')
        expect(locate(f'.card[data-id="{topic}"]:target')).to_be_in_viewport()
    # Both home pages always expose the other edition in the masthead.
    click('.logo')
    expect(page).to_have_url(base)
    locate('#theme').focus()
    page.keyboard.press('Shift+Tab')
    expect(locate('.actions .lang')).to_be_focused()
    assert locate('.lang').evaluate("el=>el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none'")
    page.keyboard.press('Enter')
    expect(page).to_have_url(base + 'en/')
    ready()
    expect(locate('html')).to_have_attribute('lang', 'en')
    click('.actions .lang')
    expect(page).to_have_url(base)
    click('footer a[href$="contribute/"]')
    expect(page).to_have_url(base + 'contribute/')
    ready()
    assert errors == [], (width, theme, errors)
    page.close()
    print(f'{width} px, {theme}: passed', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:4492/open-llm-notes/')
    parser.add_argument('--channel', help='Installed browser channel, e.g. chrome')
    parser.add_argument('--shots', type=Path, help='Optional screenshot directory outside the source tree')
    args = parser.parse_args()
    if urlsplit(args.base).hostname not in ('localhost', '127.0.0.1', '::1'):
        parser.error('Only a local preview is supported')
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel=args.channel)
        # A desktop scrollbar can leave less room for the wordmark than a phone at the same width.
        narrow = browser.new_page()
        narrow.goto(args.base.rstrip('/') + '/structure/')
        narrow.evaluate('document.fonts.ready')
        for width in (320, 360, 368, 375):
            narrow.set_viewport_size({'width': width, 'height': 812})
            failures = narrow.evaluate(LAYOUT)
            assert not failures, (width, 'narrow desktop', failures)
        narrow.close()
        for width in VIEWPORTS:
            for theme in ['light', 'dark']:
                exercise(browser, args.base.rstrip('/') + '/', width, theme, args.shots)
        browser.close()


if __name__ == '__main__':
    main()
