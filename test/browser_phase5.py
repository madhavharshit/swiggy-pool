"""Three-window competition walkthrough. Requires the isolated test-mode server."""
from browser_phase3 import URL, click, modal, reset, student, join, ensure_width, visible
from browser_phase4 import ready, pay
from playwright.sync_api import sync_playwright, expect
import tempfile
from pathlib import Path


def main():
    with sync_playwright() as pw:
        if pw.request.new_context().get(URL+'api/catalog').headers.get('x-pool-mode')!='test':
            raise RuntimeError('Use --mode test on port 5193')
        browser=pw.chromium.launch()
        errors=[]
        def new(width):
            p=browser.new_context(viewport={'width':width,'height':900},reduced_motion='reduce').new_page()
            p.set_default_timeout(5500)
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
            p.goto(URL)
            p.locator('.live').first.wait_for()
            return p
        a,b,j=new(1320),new(390),new(1300)
        try:
            reset(a)
            j.get_by_role('link',name='Judge dashboard').click()
            visible(j,'Waiting for the first pool')
            visible(j,'0 of 0 attempts matched')
            student(a,0)
            student(b,1)
            b.locator('.profile').click()
            choices=modal(b).locator('select')
            hostels=['Hostel '+letter for letter in 'ABCDEHJKLM']
            assert choices.nth(2).locator('option').all_text_contents()==hostels
            assert choices.nth(3).locator('option').all_text_contents()[-4:]==['COS','Jaggi','Nirvana Park','Library Garden']
            for i,hostel in enumerate(hostels):
                choices.nth(2).select_option(label=hostel)
                expect(choices.nth(3)).to_have_value(str(i))
            choices.nth(3).select_option(label='Hostel A Gate')
            click(b,'Save & explore')
            expect(b.locator('.location')).to_contain_text('Hostel M, Thapar University')
            ensure_width(b)
            a.locator('.restaurant').filter(has_text='Campus Burgers').click()
            click(a,'Add Classic Veg Burger')
            a.get_by_text('View cart',exact=True).click()
            click(a,'Find a pool & save ₹30')
            visible(a,'₹146')
            click(a,'Join pool')
            join(a)
            visible(a,'Only ₹39 more for the demo offer')
            visible(j,'1 of 1 attempts matched')
            b.locator('.poolCard').filter(has_text='Campus Burgers').first.click()
            join(b)
            visible(a,'Offer unlocked · shared by food value')
            visible(b,'5 / 5 joined')
            click(b,'Add Classic Veg Burger')
            expect(a.locator('.member').last).to_contain_text('2 × Classic Veg Burger')
            click(b,'Remove Classic Veg Burger')
            visible(a,'₹119')
            for p in (a,b):
                ready(p)
            for p in (a,b):
                click(p,'Review & pay')
                expect(modal(p).locator('tfoot')).to_contain_text('₹119')
                pay(p)
            for p in (a,b):
                visible(p,'Track your order')
                expect(p.locator('.ticket')).to_contain_text('Hostel A Gate')
                expect(p.locator('.ticket')).to_contain_text('Thapar University')
                visible(p,'₹260')
            assert a.url==b.url
            assert a.get_by_test_id('pickup-code').inner_text()!=b.get_by_test_id('pickup-code').inner_text()
            visible(j,'1 confirmed pool')
            visible(j,'Hostel A Gate')
            visible(j,'₹480')
            visible(j,'₹260')
            visible(j,'₹494')
            visible(j,'₹754')
            visible(j,'₹52')
            visible(j,'0 of 2 used pools twice or more')
            print('PASS complete two-student walkthrough and live judge feed',flush=True)
            for width in [1300,920,768,620,390,320]:
                j.set_viewport_size({'width':width,'height':900})
                ensure_width(j)
                if width in (1300,390,768):
                    j.screenshot(path=str(Path(tempfile.gettempdir())/('pool5-'+str(width)+'.png')),full_page=True)
            j.get_by_label('Demo campus').select_option(label='Hillcrest College')
            visible(j,'Waiting for the first pool')
            j.get_by_label('Demo campus').select_option(label='Thapar University')
            visible(j,'₹260')
            j.get_by_role('link',name='Campus calculator').click()
            click(j,'Pilot')
            expect(j.locator('.delta')).to_have_class('delta loss')
            click(j,'High adoption')
            visible(j,'₹18,90,000')
            for field in j.locator('.amountField input').all():
                field.press('ArrowDown')
            visible(j,'Custom')
            click(j,'Reset assumptions')
            visible(j,'₹7,20,000')
            visible(j,'₹1,08,000')
            visible(j,'+₹26,400')
            j.locator('.sizePlot button').first.click()
            expect(j.get_by_label('Average students per pool value')).to_have_value('2')
            expect(j.locator('.delta b')).to_have_text('+₹4,800')
            j.get_by_label('Adoption among food buyers value').fill('0')
            expect(j.locator('.projectedGmv b').first).to_have_text('₹0')
            j.get_by_label('Adoption among food buyers value').fill('25')
            expect(j.locator('.projectedGmv b').first).to_have_text('₹9,00,000')
            ensure_width(j)
            j.get_by_text('Projection formulas & limitations').click()
            expect(j.locator('.method p').first).to_be_visible()
            reset(a)
            visible(j,'Waiting for the first pool')
            visible(j,'0 of 0 attempts matched')
            assert not errors,errors
            print('PASS campus isolation, reset, presets, custom projection, zero adoption, mobile/desktop',flush=True)
        except Exception:
            print(errors)
            for p in (a,b,j):
                print(p.url,p.locator('body').inner_text()[:820])
            raise
        finally:
            browser.close()

if __name__=='__main__':
    main()
