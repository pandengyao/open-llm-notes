"""Check a real build with Playwright, including isolated empty / short / burst fixtures.

Example: python3 scripts/check-model-navigation.py http://localhost:4323/open-llm-notes/ --channel chrome
An optional --expect-count checks a fixture; never write fixtures into the live source tree.
"""
import argparse
import re
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

TABS = {'models': '热门模型', 'structure': '模型结构', 'systems': '工程实现', 'post-training': '后训练'}
SIZES = {1440: 940, 1280: 900, 1024: 850, 768: 900, 375: 844, 320: 650}
FLASH = 'models/deepseek-v4.1-flash/'


def check(browser, base, width, theme, folder, expected):
    drawer = width <= 1024
    page = browser.new_page(viewport={'width': width, 'height': SIZES[width]}, has_touch=drawer,
                            color_scheme=theme, reduced_motion='reduce' if theme == 'dark' else 'no-preference')
    page.set_default_timeout(9000)
    errors = []
    page.on('pageerror', lambda e: errors.append(f'{page.url}: {e}'))
    page.on('console', lambda m: errors.append(f'{page.url}: {m.text}') if m.type == 'error' else None)
    page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
    loc = page.locator
    side = loc('#sidebar .side')
    shortcuts = side.locator('.shortcuts')
    groups = side.locator('.group')
    current = side.locator('[aria-current="page"]')

    def verify(section=None):
        page.wait_for_load_state('load')
        page.evaluate('document.fonts.ready')
        assert page.evaluate('document.documentElement.dataset.theme') == theme
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), page.url
        assert loc('.tabbar a').all_text_contents() == list(TABS.values())
        assert loc('.tabbar a').evaluate_all('els => els.map(e => e.href)') == [base + k + '/' for k in TABS]
        assert loc('.tabbar [aria-current]').all_text_contents() == ([TABS[section]] if section else [])
        assert loc('.tabbar').evaluate('e => e.scrollWidth <= e.clientWidth + 1')

    def activate(el):
        if drawer:
            el.tap()
        else:
            el.focus()
            el.press('Enter')

    def shot(tag):
        if folder:
            page.mouse.move(0, 0)
            page.screenshot(path=folder / f'{width}-{theme}-{tag}.png', animations='disabled')

    def open_menu():
        if drawer and not loc('html[data-drawer]').count():
            activate(loc('#knowledge-toggle'))
            expect(loc('#drawer-close')).to_be_focused()
            page.wait_for_function('document.querySelector("#sidebar").getBoundingClientRect().left >= -0.5')
        expect(current).to_have_count(1)
        expect(current).to_be_in_viewport(ratio=0.99)
        assert loc('.side-inner').evaluate('e => e.scrollWidth <= e.clientWidth + 1')

    def close_menu():
        if drawer:
            page.keyboard.press('Escape')
            expect(loc('#knowledge-toggle')).to_be_focused()
            expect(loc('#sidebar')).to_be_hidden()

    def fold(group, opened):
        activate(group.locator('summary'))
        expect(group).to_have_js_property('open', opened)
        if opened:
            expect(group.locator('ul')).to_be_visible()
        else:
            expect(group.locator('ul')).to_be_hidden()
        group.evaluate('e => Promise.all(e.querySelector("ul").getAnimations().map(a => a.finished))')

    page.goto(base + 'models/')
    verify('models')
    open_menu()
    assert groups.count() == 4
    archive = groups.locator('a').evaluate_all('els => els.map(e => e.href)')
    assert len(set(archive)) == len(archive) and archive == loc('.family a.row').evaluate_all('els => els.map(e => e.href)')
    picks = shortcuts.locator('a').evaluate_all('els => els.map(e => [e.textContent, e.href])')
    names = [name for name, _ in picks]
    assert len(set(names)) == len(picks) and all(url in archive for _, url in picks)
    assert loc('.featured .row').evaluate_all('els => els.map(e => e.href)') == [url for _, url in picks]
    expect(loc('.views [aria-current]')).to_have_attribute('href', '#featured' if picks else '#archive')
    expect(loc('.row:visible').first).to_have_js_property('href', picks[0][1] if picks else archive[0])
    if picks:
        expect(loc('#archive')).to_be_hidden()
        expect(loc('.featured .r-hl').first).to_be_in_viewport(ratio=.99)
    else:
        expect(loc('#archive')).to_be_visible()
    if expected is not None:
        assert len(names) == expected, names
    assert shortcuts.count() == side.locator('.arch-jump').count() == int(bool(picks))
    if picks:
        expect(shortcuts.locator('a').first).to_be_in_viewport(ratio=0.99)
        assert shortcuts.locator('summary').evaluate('s => getComputedStyle(s,"::before").content') == 'none'
    shot('menu')
    if drawer:
        page.keyboard.press('Shift+Tab')
        expect(groups.last.locator('summary')).to_be_focused()
        page.keyboard.press('Tab')
        expect(loc('#drawer-close')).to_be_focused()
        close_menu()
        open_menu()
    if picks:
        activate(side.locator('.arch-jump'))
        expect(groups.first.locator('summary')).to_be_focused()
        expect(groups.first.locator('summary')).to_be_in_viewport(ratio=0.99)
        assert page.url == base + 'models/' and page.evaluate('scrollY') == 0
        fold(shortcuts, False)
        page.reload()
        open_menu()
        expect(shortcuts).to_have_js_property('open', False)
        fold(shortcuts, True)
        page.reload()
        open_menu()
        expect(shortcuts).to_have_js_property('open', True)
        target = next((url for _, url in picks if url == base + FLASH), picks[-1][1]) if expected is None else picks[-1][1]
        entry = shortcuts.locator('a').nth([url for _, url in picks].index(target))
        entry.scroll_into_view_if_needed()
        expect(entry).to_be_in_viewport(ratio=0.99)
        shot('shortcut')
        activate(entry)
    else:
        fold(groups.first, True)
        target = archive[0]
        activate(groups.first.locator('a').first)
    expect(page).to_have_url(target)
    verify('models')
    shot('detail')
    open_menu()
    expect(current).to_have_attribute('href', target.removeprefix(page.evaluate('location.origin')))
    assert not shortcuts.locator('[aria-current]').count()
    branch = side.locator('.group[data-current]')
    expect(branch.locator('summary')).to_be_in_viewport(ratio=0.99)
    expect(branch).to_have_js_property('open', True)
    active_name = current.inner_text()
    assert active_name == loc('main h1').inner_text()
    shot('branch')
    i = archive.index(target)
    assert loc('nav.pn a').evaluate_all('els => els.map(e => e.href)') == archive[max(0, i-1):i] + archive[i+1:i+2]
    fold(branch, False)
    page.reload()
    open_menu()
    expect(branch).to_have_js_property('open', False)
    expect(current).to_contain_text(active_name)
    shot('folded')
    fold(branch, True)
    expect(branch.locator('a[aria-current]')).to_have_text(active_name)
    expect(current).to_be_in_viewport(ratio=0.99)
    expect(branch.locator('summary')).to_be_in_viewport(ratio=0.99)
    close_menu()
    if expected is None:
        if target != base + FLASH:
            page.goto(base + FLASH)
        card = loc('main a.card[href$="sparse-compressed/#csa2"]')
        expect(card).to_contain_text('CSA2')
        card.evaluate('e => e.scrollIntoView({block:"center",behavior:"instant"})')
        shot('mechanism')
        activate(card)
        expect(page).to_have_url(base + 'sparse-compressed/#csa2')
        verify('structure')
        # A heading can briefly enter the viewport during a long smooth scroll. Do not
        # activate the next link until the preceding anchor has settled on its inset.
        def settled_heading(selector):
            page.wait_for_function('''async selector => {
              const top = () => document.querySelector(selector).getBoundingClientRect().top;
              const y = top();
              const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
              if (y < 40 || y >= 100 || Math.abs(y-padding) > 1) return false;
              await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
              return Math.abs(top()-y) < .5;
            }''', arg=selector)
        settled_heading('#csa2')
        expect(loc('#csa2')).to_contain_text('CSA2')
        expect(loc('[data-plate="csa2"]')).to_be_in_viewport()
        shot('principle')
        # The original CSA heading and V4-Pro control must remain accessible, too.
        control = loc('main a[href="#csa"]').filter(has_text='CSA 算例')
        control.evaluate('e => e.scrollIntoView({block:"center",behavior:"instant"})')
        activate(control)
        expect(page).to_have_url(base + 'sparse-compressed/#csa')
        settled_heading('#csa')
        expect(loc('#csa')).to_contain_text('先压缩')
        backlink = loc('.used a[href$="' + FLASH + '"]')
        expect(backlink).to_contain_text('CSA2')
        backlink.evaluate('e => e.scrollIntoView({block:"center",behavior:"instant"})')
        shot('reverse')
        activate(backlink)
        expect(page).to_have_url(base + FLASH)
        activate(loc('.model-next a[href*="compare/"]'))
        expect(loc('#compare-a')).to_have_value('deepseek-v4.1-flash')
        expect(loc('#compare-b')).to_have_value('deepseek-v3')
        verify('models')
        shot('compare')
        page.go_back()
        expect(page).to_have_url(base + FLASH)
    else:
        page.go_back()
        expect(page).to_have_url(base + 'models/')
    verify('models')
    open_menu()
    if expected is None:
        expect(current).to_contain_text('DeepSeek-V4.1-Flash')
    else:
        expect(current).to_have_text('热门模型总览')
    close_menu()
    # The archive is a view of the very same directory, not a separate route.
    page.goto(base + 'models/')
    activate(loc('.views a[href="#archive"]'))
    expect(loc('#archive')).to_be_visible()
    expect(loc('.views [aria-current]')).to_have_attribute('href', '#archive')
    assert loc('.views [aria-current]').evaluate('''async link => {
        for (let i = 0; i < 12; i++) {
            const style = getComputedStyle(link);
            if (style.borderBottomColor !== style.color || !parseFloat(style.borderBottomWidth)) return false;
            await new Promise(resolve => requestAnimationFrame(resolve));
        }
        return true;
    }'''), 'The selection rule must be visible throughout the switch'
    expect(loc('.row:visible')).to_have_count(len(archive))
    # First-to-last storage positions, not loop executions. A legend must
    # toggle in place without activating the separate model profile link.
    for row in loc('.family .rows > li').all():
        buttons = row.locator('button.r-kind')
        cells = row.locator('.r-strip span').evaluate_all('els => els.map(e => e.dataset.k)')
        assert buttons.count() == len(set(cells))
        for button in buttons.all():
            kind = button.get_attribute('data-k')
            indices = [i for i, value in enumerate(cells, 1) if value == kind]
            assert indices
            activate(button)
            expect(button).to_have_attribute('aria-pressed', 'true')
            expect(row.locator('[aria-pressed="true"]')).to_have_count(1)
            assert row.locator('.r-strip span').evaluate_all(
                "els => els.flatMap((e, i) => e.hasAttribute('data-match') ? [i + 1] : [])") == indices
            expect(row.locator('[role="status"] .sr-only')).to_contain_text('、'.join(map(str, indices)))
            expect(page).to_have_url(base + 'models/#archive')
        activate(buttons.last)
        expect(row.locator('[data-match],[aria-pressed="true"]')).to_have_count(0)
        expect(row.locator('[role="status"]')).to_have_text('')
    for jump in loc('#archive .group-links a').all():
        fragment = jump.get_attribute('href')
        activate(jump)
        target_group = loc(fragment)
        expect(target_group.locator('h2')).to_be_in_viewport(ratio=.99)
        page.wait_for_function('''selector => Math.abs(document.querySelector(selector).getBoundingClientRect().top
            - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)) <= 1''', arg=fragment)
        page.reload()
        expect(target_group.locator('h2')).to_be_in_viewport(ratio=.99)
        page.wait_for_function('''selector => Math.abs(document.querySelector(selector).getBoundingClientRect().top
            - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)) <= 1''', arg=fragment)
        expect(loc('.views [aria-current]')).to_have_attribute('href', '#archive')
        page.go_back()
        expect(page).to_have_url(base + 'models/#archive')
    if picks:
        activate(loc('.views a[href="#featured"]'))
        expect(loc('.row:visible')).to_have_count(len(picks))
        page.go_back()
        expect(loc('#archive')).to_be_visible()
        page.go_forward()
        expect(loc('.featured')).to_be_visible()
        activate(loc('.featured .row').first)
        expect(page).to_have_url(picks[0][1])
        page.go_back()
        expect(loc('.featured')).to_be_visible()
    page.goto(base)
    verify()
    picker = loc('astro-island:not([ssr]) .models .picker')
    expect(picker).to_be_visible()
    trigger = picker.locator('.more')
    expect(trigger).to_contain_text('通用结构')
    activate(trigger)
    search = picker.get_by_role('combobox')
    expect(search).to_be_focused()
    options = picker.get_by_role('option')
    expect(options).to_have_count(len(archive) + 1)
    assert options.all_text_contents()[:len(names)+1] == ['通用结构', *names]
    assert sorted(options.evaluate_all('es => es.map(e => e.dataset.model).filter(Boolean)')) == sorted(
        u.rstrip('/').split('/')[-1] for u in archive)
    if picks:
        featured = picker.locator('[data-group="featured"] [role="option"]')
        assert featured.all_text_contents() == names
        activate(featured.last)
        expect(trigger).to_contain_text(names[-1])
        expect(loc('.diagram .model-link')).to_have_js_property('href', picks[-1][1])
        activate(trigger)
        expect(featured.last).to_have_attribute('aria-selected', 'true')
    search.fill('DeepSeek-V4.1-Flash')
    expect(options).to_have_count(1)
    search.press('Enter')
    expect(trigger).to_be_focused()
    expect(trigger).to_contain_text('DeepSeek-V4.1-Flash')
    expect(loc('.diagram .model-link')).to_have_js_property('href', base + FLASH)
    page.reload()
    expect(trigger).to_contain_text('DeepSeek-V4.1-Flash')
    trigger.press('ArrowDown')
    expect(search).to_be_focused()
    expect(picker.locator('[aria-selected="true"]')).to_have_text('DeepSeek-V4.1-Flash')
    search.press('ArrowRight')
    expect(options.nth(1)).to_have_class(re.compile(r'\bact\b'))
    search.press('Escape')
    expect(trigger).to_be_focused()
    activate(trigger)
    activate(options.first)
    expect(trigger).to_contain_text('通用结构')
    expect(page).to_have_url(base)
    verify()
    if expected is None:
        activate(loc('.tools a[href$="paths/"]'))
        expect(page).to_have_url(base + 'paths/')
        verify()
        for section in TABS:
            activate(loc(f'.tabbar a[data-domain="{section}"]'))
            expect(page).to_have_url(base + section + '/')
            verify(section)
            assert shortcuts.count() == int(section == 'models' and bool(picks))
        page.goto(base + 'en/')
        assert loc('.tabbar, .shortcuts').count() == 0
        assert loc('html').get_attribute('lang') == 'en'
        expect(loc('main h1')).to_be_visible()
    page.goto(base + 'kv-cache/?kv=deepseek-v4.1-flash#kv-calc')
    kv = loc('#kv-calc[data-ready] .picker')
    expect(kv.locator('[aria-checked="true"]')).to_have_attribute('title', 'DeepSeek-V4.1-Flash')
    if kv.locator('.picks-toggle').is_visible():
        activate(kv.locator('.picks-toggle'))
    assert kv.locator('[role="radio"][title]:not(.extra):visible').evaluate_all('els => els.map(e => e.title)') == names
    verify('systems')
    page.close()
    assert not errors, errors[:5]
    print(f'{width} {theme}: {len(picks)} shortcuts, {len(archive)} unique archives, current/return, folds, keyboard, pickers' +
          (', topic round-trip, comparison, primary tabs and English' if expected is None else '') + ', no browser errors', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base')
    parser.add_argument('--channel')
    parser.add_argument('--screenshots', type=Path)
    parser.add_argument('--expect-count', type=int)
    parser.add_argument('--widths', nargs='+', type=int, default=list(SIZES))
    args = parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel)
        for width in args.widths:
            for theme in ('light', 'dark'):
                check(browser, args.base.rstrip('/') + '/', width, theme, args.screenshots, args.expect_count)
        browser.close()
