import os,subprocess,tempfile
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    server=subprocess.Popen(['node','server.js'],env=dict(os.environ,DB=tmp+'/test'),stdout=subprocess.PIPE)
    try:
        server.stdout.readline()
        browser=pw.chromium.launch()
        for width in [375,1440]:
            page=browser.new_page(viewport={'width':width,'height':900})
            errors=[]
            page.on('pageerror',lambda e:errors.append(e))
            page.on('dialog',lambda dialog:dialog.accept())
            page.set_default_timeout(6000)
            page.goto('http://127.0.0.1:8040')
            def click(label):
                page.get_by_role('button',name=label,exact=True).click()
            page.get_by_text('WT-1048',exact=True).wait_for()
            page.get_by_text('WT-1048',exact=True).click()
            page.evaluate('() => window.scrollTo(0,0)')
            page.locator('#stress input[name=delay]').fill('60')
            assert 'Replan' in page.locator('#stress output').inner_text()
            page.locator('#stress input[name=delay]').fill('0')
            page.screenshot(path=str(width)+'.png',full_page=True)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.mouse.wheel(0,160)
            for attempt in range(60):
                if page.locator('.truck').bounding_box()['x'] > width*.15:
                    break
                page.wait_for_timeout(50)
            else:
                raise AssertionError("Truck did not move on scroll")
            click('+ New load')
            page.locator('summary').filter(has_text='Import').click()
            click('Example')
            click('Fill fields')
            page.locator('input[name=ref]').fill('WT-'+str(width))
            click('Review complete · save offer')
            page.get_by_text('WT-'+str(width),exact=True).wait_for()
            click('Assign T-27')
            click('Record pickup')
            page.locator('input[name=bol]').fill('BL-01')
            click('Fill sample IDs')
            click('Confirm pickup')
            click('Confirm delivery')
            page.locator('input[name=bol]').fill('BL-01')
            page.locator('input[name=pod]').fill('POD-'+str(width))
            click('Confirm receipt')
            click('Issue invoice')
            click('Confirm')
            click('Record payment')
            page.locator('input[name=payment]').fill('ACH-01')
            click('Confirm')
            page.get_by_text('Paid in full.',exact=True).wait_for()
            assert not errors,errors
            page.close()
    finally:
        server.terminate()
