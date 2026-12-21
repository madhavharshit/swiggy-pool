"""Run against the isolated test-mode Vite server on port 5193."""
from browser_phase3 import URL, click, modal, reset, student, join, ensure_width, visible
from playwright.sync_api import sync_playwright, expect
import tempfile
from pathlib import Path
import re

def shot(p, name):
    ensure_width(p)
    p.screenshot(path=str(Path(tempfile.gettempdir())/('pool4-'+name+'.png')),full_page=True)

def pay(p):
    modal(p).get_by_role('button', name=re.compile(r'^(Confirm|Retry) demo payment')).click()

def ready(p):
    click(p,'Mark my cart ready')

def main():
    with sync_playwright() as pw:
        check=pw.request.new_context().get(URL+'api/catalog')
        if check.headers.get('x-pool-mode')!='test':
            raise RuntimeError('Use --mode test on port 5193')
        browser=pw.chromium.launch()
        errors=[]
        def new(width):
            p=browser.new_context(viewport={'width':width,'height':950},reduced_motion='reduce').new_page()
            p.set_default_timeout(5000)
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
            p.goto(URL)
            p.locator('.live').first.wait_for()
            return p
        a,b=new(1320),new(390)
        try:
            reset(a)
            student(b,1)
            for p in (a,b):
                p.locator('.poolCard').filter(has_text='Campus Burgers').first.click()
                join(p)
            ready(a)
            ready(b)
            click(a,'Review & pay')
            click(b,'Add Classic Veg Burger')
            visible(a,'Review in lobby')
            click(a,'Review in lobby')
            ready(a)
            ready(b)
            click(a,'Review & pay')
            click(a,'Simulate payment failure')
            visible(a,'Demo payment declined. You can retry now.')
            pay(a)
            visible(b,'4 of 5 payments confirmed')
            click(a,'Withdraw confirmation')
            click(a,'Review & pay')
            pay(a)
            visible(a,'Withdraw confirmation')
            click(b,'Remove Classic Veg Burger')
            visible(a,'Bill changed')
            ready(b)
            ready(a)
            click(a,'Review revised bill')
            pay(a)
            visible(b,'4 of 5 payments confirmed')
            click(b,'Review & pay')
            shot(b,'checkout')
            pay(b)
            for p in (a,b):
                visible(p,'Track your order')
                expect(p.locator('.parcel')).to_have_count(5)
                expect(p.locator('.cart')).to_have_attribute('aria-label','Cart, 0 items')
            assert a.url==b.url
            ca=a.get_by_test_id('pickup-code').inner_text()
            cb=b.get_by_test_id('pickup-code').inner_text()
            assert ca!=cb and len(cb)==6
            for p in (a,b):
                assert p.evaluate('window.scrollY')==0
            shot(a,'desktop')
            shot(b,'mobile')
            print('PASS stale review, failure, retry, withdrawal, revision, shared order, distinct pickup codes',flush=True)
            b.reload()
            visible(b,cb)
            for name in ['Preparing','Out for delivery','Ready for collection']:
                click(a,'Next demo step')
                expect(b.locator('li.present')).to_contain_text(name)
            click(b,'Collect my bag')
            expect(a.locator('.parcel').last).to_contain_text('Collected')
            expect(a.locator('li.present')).to_contain_text('Ready for collection')
            click(a,'Collect my bag')
            for p in (a,b):
                expect(p.locator('li.present')).to_contain_text('Delivered')
                click(p,'Savings & orders')
                expect(p.locator('.orderRow')).to_have_count(3)
                expect(p.locator('.orderRow').first).to_contain_text('Campus Burgers')
            b.set_viewport_size({'width':320,'height':740})
            shot(b,'history')
            b.locator('.orderRow').first.click()
            visible(b,cb)
            ensure_width(b)
            click(a,'Home')
            a.locator('.restaurant').filter(has_text='Campus Burgers').click()
            click(a,'Add Classic Veg Burger')
            a.get_by_text('View cart',exact=True).click()
            click(a,'Order individually · ₹176')
            click(a,'Confirm · ₹176')
            visible(a,'Your package')
            click(a,'Savings & orders')
            expect(a.locator('.orderRow')).to_have_count(4)
            click(a,'Individual')
            expect(a.locator('.orderRow')).to_have_count(1)
            click(a,'Pools')
            expect(a.locator('.orderRow')).to_have_count(3)
            reset(a)
            b.locator('.hero').wait_for()
            click(a,'Savings & orders')
            expect(a.locator('.orderRow')).to_have_count(2)
            assert not errors,errors
            print('PASS tracking, collection, history, solo, reset, responsive widths, no console errors',flush=True)
        except Exception:
            print('errors:',errors)
            for p in (a,b):
                print(p.url,p.locator('body').inner_text()[-850:])
            raise
        finally:
            browser.close()
if __name__=='__main__':
    main()
