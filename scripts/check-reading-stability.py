"""Playwright regression checks for article landings, history and responsive tables.

Example: python3 scripts/check-reading-stability.py http://localhost:4321/open-llm-notes/ --channel chrome
"""
import argparse

from playwright.sync_api import expect, sync_playwright


def reader(browser, errors, width, theme='light', motion='no-preference'):
    page = browser.new_page(viewport={'width': width, 'height': 812}, has_touch=width <= 768,
                            color_scheme=theme, reduced_motion=motion)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
    # ResizeObserver delivery errors are window events, not necessarily page exceptions.
    page.add_init_script("addEventListener('error', e => { if (e.message) console.error(location.href, e.message) })")
    return page


def settled(page):
    page.wait_for_load_state('load')
    page.evaluate('''async () => {
        await document.fonts.ready;
        for (let i = 0; i < 4; ++i) await new Promise(requestAnimationFrame);
    }''')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), page.url


def landing(page):
    settled(page)
    frames = page.locator('main :is(h2,h3):target').evaluate('''async heading => {
        const rows = [];
        for (let i = 0; i < 45; ++i) {
            await new Promise(requestAnimationFrame);
            const {top, bottom} = heading.getBoundingClientRect();
            const bar = Math.max(0, ...['.knowledge-strip', '.header'].map(
                s => document.querySelector(s)?.getBoundingClientRect().bottom || 0));
            const answer = heading.nextElementSibling.getBoundingClientRect().top;
            rows.push([top, bottom, bar, answer, innerHeight]);
        }
        return rows;
    }''')
    for top, bottom, bar, answer, height in frames:
        assert bar - 1 <= top < bottom <= height and bar <= answer < height, (page.url, frames[-1])
    assert max(r[0] for r in frames) - min(r[0] for r in frames) <= 1, (page.url, frames)
    print(f'{page.url} heading {top:.1f}, header {bar:.1f}, answer {answer:.1f}', flush=True)


def featured(browser, base, errors):
    directory = reader(browser, errors, 375)
    directory.goto(base + 'models/')
    urls = directory.locator('.shortcuts a').evaluate_all('links => links.map(a => a.href)')
    directory.close()
    for attempt in range(2):
        print(f'Cold round {attempt + 1}: {len(urls)} featured profiles')
        for url in urls:
            # A separate context per link: even two links to the same article must load it cold.
            page = reader(browser, errors, 375)
            page.goto(url)
            prompt = page.locator('main .explore')
            target = prompt.evaluate('a => a.href')
            prompt.tap()
            expect(page).to_have_url(target)
            landing(page)
            page.close()


def history(page, base):
    page.goto(base + 'sparse-compressed/#glm-kpool')
    landing(page)
    # The initial entry is not a link clicked in this document. Returning
    # from the outline must keep the scroll since that first landing.
    page.mouse.move(page.viewport_size['width'] / 2, 400)
    page.mouse.wheel(0, 360)
    page.wait_for_function('document.querySelector("main :target").getBoundingClientRect().bottom < 0')
    settled(page)
    before = page.evaluate('scrollY')
    if page.locator('#strip-toc-toggle').is_visible():
        for selector in ('#strip-toc-toggle', '#strip-toc a[href="#dsa"]'):
            # Locator.tap() may scroll the page to center a sticky control first.
            item = page.locator(selector)
            expect(item).to_be_in_viewport()
            rect = item.bounding_box()
            page.touchscreen.tap(rect['x'] + rect['width'] / 2, rect['y'] + rect['height'] / 2)
    else:
        page.locator('nav.toc a[href="#dsa"]').press('Enter')
    page.wait_for_url('**/#dsa')
    page.wait_for_function('''() => Math.abs(document.querySelector('#dsa').getBoundingClientRect().top -
        parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)) <= 1''')
    landing(page)
    page.go_back()
    page.wait_for_url('**/#glm-kpool')
    settled(page)
    assert abs(page.evaluate('scrollY') - before) <= 1, page.url
    page.reload()
    landing(page)

    # Leave the fragment far behind and follow a keyboard-focused link. Going
    # back must restore the reading position, not reapply the URL fragment.
    url = base + 'kv-cache/#qsa-cache'
    page.goto(url)
    settled(page)
    link = page.locator('main .prose a[href*="/radix-attention/"]').first
    link.evaluate('e => e.scrollIntoView({block: "center", behavior: "instant"})')
    link.focus()
    top = link.bounding_box()['y']
    destination = link.evaluate('a => a.href')
    link.press('Enter')
    expect(page).to_have_url(destination)
    settled(page)
    page.go_back()
    expect(page).to_have_url(url)
    settled(page)
    expect(link).to_be_focused()
    assert link.evaluate('''async (e, top) => {
        for (let i = 0; i < 30; ++i) {
            await new Promise(requestAnimationFrame);
            if (Math.abs(e.getBoundingClientRect().top - top) > 1) return false;
        }
        return true;
    }''', top), page.url
    page.go_forward()
    expect(page).to_have_url(destination)
    settled(page)


def table(page, base, slug, number):
    page.goto(base + slug + '/')
    settled(page)
    box = page.locator('.prose .table-scroll').nth(number - 1)
    box.evaluate('e => e.scrollIntoView({block: "center", behavior: "instant"})')
    expect(box).to_have_attribute('tabindex', '0')
    box.focus()
    states = box.evaluate('''async box => {
        const table = box.querySelector('table');
        const rows = [];
        for (let i = 0; i < 60; ++i) {
            await new Promise(requestAnimationFrame);
            rows.push([box.getBoundingClientRect().height, table.getBoundingClientRect().height,
                box.nextElementSibling.getBoundingClientRect().top, box.scrollLeft]);
        }
        return rows;
    }''')
    assert len({tuple(row) for row in states}) == 1 and states[0][-1] == 0, (slug, states)
    box.press('ArrowRight')
    expect(box).not_to_have_attribute('data-at-start', '')
    box.evaluate('e => e.scrollTo({left: e.scrollWidth, behavior: "instant"})')
    expect(box).to_have_attribute('data-at-end', '')
    assert box.evaluate('''e => {
        const headers = e.querySelectorAll('thead th');
        const first = headers[0].getBoundingClientRect(), last = headers[headers.length - 1].getBoundingClientRect();
        const frame = e.getBoundingClientRect();
        return Math.abs(first.left - frame.left) <= 1 && last.right <= frame.right + 1 && last.right > first.right;
    }'''), slug
    size = page.viewport_size
    page.set_viewport_size({**size, 'width': 1440})
    expect(box).not_to_have_attribute('tabindex', '0')
    page.set_viewport_size(size)
    expect(box).to_have_attribute('tabindex', '0')
    print(f'{slug} table {number} at {size["width"]}: 60 stable frames, keyboard, end and resize', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base')
    parser.add_argument('--channel')
    args = parser.parse_args()
    root = args.base.rstrip('/') + '/'
    issues = []
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel=args.channel)
        featured(chrome, root, issues)
        for width in (375, 320, 768, 1440):
            for scheme in ('light', 'dark'):
                motion = 'reduce' if (width in (320, 1440)) == (scheme == 'light') else 'no-preference'
                print(width, scheme, motion, flush=True)
                tab = reader(chrome, issues, width, scheme, motion)
                history(tab, root)
                if width == 375:
                    table(tab, root, 'sparse-compressed', 4)
                if width == 320:
                    table(tab, root, 'awq', 1)
                    table(tab, root, 'rmsnorm', 2)
                tab.close()
        chrome.close()
    assert not issues, issues
