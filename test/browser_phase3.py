"""Run only against npm run dev -- --mode test --host 127.0.0.1 --port 5193 --strictPort."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import tempfile

URL = 'http://127.0.0.1:5193/'
def button(p, name):
    return p.get_by_role('button', name=name, exact=True)
def click(p, name):
    button(p, name).first.click()
def visible(p, name):
    p.get_by_text(name, exact=True).first.wait_for()
def modal(p):
    return p.get_by_role('dialog')
def student(p,index):
    p.locator('.profile').click()
    modal(p).locator('select').first.select_option(index=index)
    click(p, 'Save & explore')
    p.locator('.live').first.wait_for()
def reset(p):
    click(p, 'Reset demo')
    click(p, 'Reset for everyone')
    modal(p).wait_for(state='hidden')
    p.locator('.poolCard').first.wait_for()
def join(p):
    click(modal(p),'Join pool')
    p.locator('.lobbyHeading').wait_for()
def ensure_width(p):
    assert p.evaluate('document.body.scrollWidth <= window.innerWidth'), p.url

def main():
    with sync_playwright() as pw:
        check=pw.request.new_context().get(URL+'api/catalog')
        if check.headers.get('x-pool-mode')!='test':
            raise RuntimeError('Refusing to reset a persistent demo. Use --mode test on port 5193.')
        browser = pw.chromium.launch()
        errors=[]
        def new(width):
            p=browser.new_context(viewport={'width':width,'height':950},reduced_motion='reduce').new_page()
            p.set_default_timeout(5500)
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
            p.goto(URL)
            p.locator('.live').first.wait_for()
            return p
        a=new(1320)
        b=new(390)
        try:
            reset(a)
            student(b,1)
            a.locator('.restaurant').filter(has_text='Campus Burgers').click()
            click(a,'Add Classic Veg Burger')
            a.get_by_text('View cart',exact=True).click()
            visible(a,'Order individually · ₹176')
            click(a,'Find a pool & save ₹30')
            visible(a,'₹146')
            click(a,'Join pool')
            join(a)
            visible(a,'4 / 5 joined')
            visible(a,'Only ₹39 more for the demo offer')
            b.locator('.poolCard').filter(has_text='Campus Burgers').first.click()
            join(b)
            visible(a,'5 / 5 joined')
            visible(b,'5 / 5 joined')
            visible(a,'Offer unlocked · shared by food value')
            expect(button(a,'Simulate a join')).to_be_disabled()
            click(a,'Mark my cart ready')
            visible(b,'4 of 5 ready · Waiting for carts')
            click(b,'Mark my cart ready')
            visible(a,'5 of 5 ready · All carts ready')
            click(b,'Remove Classic Veg Burger')
            visible(a,'Only ₹39 more for the demo offer')
            visible(a,'3 of 5 ready · Waiting for carts')
            expect(button(b,'Mark my cart ready')).to_be_disabled()
            click(b,'Add items')
            click(modal(b),'Add Classic Fries')
            click(b,'Done · ₹80')
            visible(a,'Offer unlocked · shared by food value')
            b.reload()
            visible(b,'5 / 5 joined')
            ensure_width(a);ensure_width(b)
            print('PASS seeded checkout, synchronized offers, readiness, empty cart, full pool, refresh',flush=True)
            click(b,'Leave pool')
            click(modal(b),'Leave pool')
            visible(a,'4 / 5 joined')
            visible(b,'Your cart')
            click(a,'Leave pool')
            click(modal(a),'Leave pool')
            visible(a,'Your cart')
            reset(a)
            student(b,1)
            click(a,'Explore pools')
            click(a,'Create a pool')
            modal(a).locator('select').first.select_option(label='Cocoa Corner')
            modal(a).locator('select').nth(2).select_option(label='3')
            click(a,'Create pool')
            visible(a,'1 / 3 joined')
            click(b,'Explore pools')
            b.locator('.poolCard').filter(has_text='Cocoa Corner').first.click()
            join(b)
            visible(a,'2 / 3 joined')
            click(a,'Simulate a join')
            visible(b,'3 / 3 joined')
            click(b,'Add Brownie Sundae')
            visible(a,'Offer unlocked · shared by food value')
            expect(a.locator('.member').nth(1)).to_contain_text('2 × Brownie Sundae')
            for p,label in [(a,'desktop'),(b,'mobile')]:
                ensure_width(p)
                p.screenshot(path=str(Path(tempfile.gettempdir())/('pool3-'+label+'.png')),full_page=True)
            b.set_viewport_size({'width':320,'height':860})
            ensure_width(b)
            b.set_viewport_size({'width':760,'height':860})
            ensure_width(b)
            click(a,'Cancel pool')
            click(a,'Cancel for everyone')
            visible(b,'Pool closed')
            click(b,'Review individual cart')
            visible(b,'Your cart')
            print('PASS custom creation, discovery, simulation, updates, cancellation, fallback',flush=True)
            reset(a)
            b.locator('.hero').wait_for()
            expect(b.locator('.profile')).to_have_text('AM')
            click(a,'Explore pools')
            a.get_by_label('Minimum savings').select_option(value='4000')
            a.get_by_label('Closing time').select_option(value='60000')
            expect(a.locator('.poolCard')).to_have_count(0)
            click(a,'Clear filters')
            expect(a.locator('.poolCard')).to_have_count(6)
            click(a,'Create a pool')
            modal(a).locator('select').nth(1).select_option(label='Hostel C Gate')
            modal(a).locator('select').nth(2).select_option(label='2')
            modal(a).locator('select').nth(3).select_option(label='1 min')
            click(a,'Create pool')
            visible(a,'1 / 2 joined')
            with a.expect_popup() as other:
                a.get_by_role('link',name='Open as Diya').click()
            guest=other.value
            guest.set_default_timeout(5500)
            expect(guest.locator('.profile')).to_have_text('DS')
            join(guest)
            visible(a,'2 / 2 joined')
            expect(a.locator('.lobbyName')).to_contain_text('Hostel C Gate')
            expect(b.locator('.activePool')).to_contain_text('Hostel C Gate')
            print('PASS filtering, pickup change, second-tab shortcut, capacity',flush=True)
            a.get_by_text('Pool closed',exact=True).wait_for(timeout=68000)
            visible(guest,'Pool closed')
            click(guest,'Review individual cart')
            visible(guest,'Your cart')
            print('PASS one-minute expiry across tabs and individual checkout',flush=True)
            assert not errors, errors
            print('PASS reset, desktop and mobile layouts, no page or console errors',flush=True)
        except Exception:
            print('errors:',errors)
            for p in [a,b]:
                print(p.url, p.locator('body').inner_text()[:750])
            raise
        finally:
            browser.close()

if __name__=='__main__':
    main()
