"""Read-only layout and recovery checks. No real Swiggy requests or demo resets."""
from playwright.sync_api import sync_playwright, expect
from browser_phase3 import URL, ensure_width, button

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(reduced_motion='reduce')
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/api/catalog', lambda route: route.abort(), times=1)
    page.goto(URL)
    button(page, 'Try again').click()
    profile = page.locator('.profile')
    profile.wait_for()
    for width in [320, 390, 768, 1440]:
        page.set_viewport_size({'width': width, 'height': 640})
        ensure_width(page)
        profile.click()
        dialog = page.get_by_role('dialog', name='Your campus')
        dialog.wait_for()
        assert dialog.evaluate('d => d.scrollWidth <= d.clientWidth')
        page.keyboard.press('Escape')
        expect(profile).to_be_focused()
    print('PASS catalog recovery, campus dialog, keyboard focus and responsive widths')
    page.set_viewport_size({'width': 320, 'height': 568})
    status = '**/api/swiggy/status'
    page.route(status, lambda r: r.fulfill(json={
        'connected': True, 'tools': ['get_food_delivery_status', 'get_restaurant_menu']}))
    page.route(status, lambda r: r.fulfill(json={'connected': True}), times=1)
    page.route(status, lambda r: r.fulfill(status=503), times=1)
    page.goto(URL+'swiggy')
    for _ in range(2):
        expect(page.get_by_role('link', name='Open campus demo')).to_have_attribute('href', '/')
        button(page, 'Try again').click()
    page.get_by_text('Connected · 2 tools discovered').wait_for()
    ensure_width(page)
    assert not errors, errors
    print('PASS mocked MCP outage, malformed status, retry and narrow tool list')
    browser.close()
