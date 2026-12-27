const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const base = path.resolve(__dirname, '..');

test('production entry point emits allowlisted events only and respects opt-out and local preview', async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const mode of ['production', 'gpc', 'dnt', 'preview']) {
      const context = await browser.newContext({ viewport: {width: 390, height: 844} });
      const page = await context.newPage();
      const tagRequests = [];
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      if (mode === 'gpc') await page.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', {value:true}));
      if (mode === 'dnt') await page.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', {value:'1'}));
      const origin = mode === 'preview' ? 'http://localhost:5500' : 'https://macallan.space';
      // Fulfil every site resource locally; intercept/abort ALL third-party
      // traffic, including the analytics loader. No actual events can escape.
      await context.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.hostname === 'www.googletagmanager.com') {
          tagRequests.push(u.pathname);
          return route.fulfill({contentType:'application/javascript', body:''});
        }
        if (u.origin !== origin) return route.abort();
        const filename = path.join(base, u.pathname === '/' ? 'index.html' : u.pathname);
        if (!filename.startsWith(base + path.sep) || !fs.existsSync(filename) || !fs.statSync(filename).isFile()) return route.abort();
        const contentType = ({'.js':'application/javascript','.html':'text/html','.css':'text/css','.json':'application/json'})[path.extname(filename)];
        return route.fulfill({path:filename, ...(contentType ? {contentType} : {})});
      });
      await page.goto(origin + '/?sensitive=secret#top', { referer: 'https://example.org/private?q=secret' });
      await page.locator('#projects').waitFor();
      assert.equal(await page.locator('a[href$=".pdf"]').count(), 1);
      if (mode !== 'production') {
        assert.equal(tagRequests.length, 0);
        assert.equal(await page.evaluate(() => typeof window.portfolioAnalytics), 'undefined');
        assert.deepEqual(errors, []);
        await context.close();
        continue;
      }
      const read = () => page.evaluate(() => dataLayer.map(a => Array.from(a)));
      const config = (await read()).filter(e => e[0] === 'config');
      assert.equal(config.length, 1);
      assert.equal(config[0][1], 'G-6VC2ZYYH4Q');
      assert.equal(config[0][2].page_location, origin + '/');
      assert.equal(config[0][2].page_referrer, 'https://example.org');
      assert.equal(config[0][2].allow_google_signals, false);
      assert.equal(config[0][2].allow_ad_personalization_signals, false);
      assert.equal(tagRequests.length, 1);
      const btn = page.locator('.vb-proj-head').first();
      await btn.click();
      assert.equal(await btn.getAttribute('aria-expanded'), 'true');
      await btn.click();
      await btn.click();
      // Use actual links but prevent navigation (no real outbound or download).
      await page.evaluate(() => document.addEventListener('click', e => {if(e.target.closest('a')) e.preventDefault();}, true));
      await page.locator('[data-analytics-action="project_github"]').first().click();
      await page.locator('[data-analytics-action="email"]').click();
      await page.locator('[data-analytics-action="linkedin"]').click();
      await page.locator('[data-analytics-action="github"]').click();
      await page.locator('[data-analytics-action="github"]').click();
      await page.locator('a[href$=".pdf"]').click();
      await page.evaluate(() => {
        portfolioAnalytics.projectExpanded('private-id');
        portfolioAnalytics.action('mailto:private@example.org');
        document.querySelector('#work h2').scrollIntoView({behavior:'instant'});
      });
      await page.waitForFunction(() => dataLayer.some(x => x[1] === 'section_view' && x[2].section_id === 'work'));
      await page.evaluate(() => scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
      await page.waitForFunction(() => dataLayer.some(x => x[1] === 'portfolio_scroll' && x[2].depth_percent === 90));
      const events = (await read()).filter(e => e[0] === 'event');
      assert.equal(events.filter(e => e[1] === 'project_expand').length, 1);
      assert.equal(events.filter(e => e[1] === 'portfolio_action' && e[2].action_id === 'github').length, 1);
      assert.deepEqual(new Set(events.filter(e => e[1] === 'portfolio_action').map(e=>e[2].action_id)), new Set(['project_github','email','linkedin','github']));
      assert(!events.some(e => e[1] === 'file_download' || e[1] === 'resume_click'));
      assert(!JSON.stringify(events).includes('private'));
      assert.deepEqual(events.filter(e => e[1] === 'portfolio_scroll').map(e => e[2].depth_percent), [25,50,75,90]);
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally { await browser.close(); }
});
