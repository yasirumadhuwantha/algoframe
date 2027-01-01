import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';

test('desktop header stays on one row with reachable named destinations in both themes', { timeout: 60000 }, async () => withApp(async ({ browser, ui, click }) => {
  await browser.evaluate('document.fonts.ready.then(() => true)');
  for (const dark of [false, true]) {
    if (await browser.evaluate(`document.documentElement.classList.contains('dark')`) !== dark) {
      await click('button[aria-label*="theme"]');
      await ui(`!document.documentElement.hasAttribute('data-theme-transition')`);
    }
    for (const width of [1100, 1280, 1366, 1440, 1536]) {
      await browser.call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
      await ui(`!!document.querySelector('.structure-lessons [data-lesson]')`);
      const layout = await browser.evaluate(`(() => {
        const brand = document.querySelector('.app-brand').getBoundingClientRect();
        const nav = document.querySelector('.structure-lessons').getBoundingClientRect();
        const theme = document.querySelector('.header-theme').getBoundingClientRect();
        const items = [...document.querySelectorAll('.structure-lessons [data-lesson]')];
        return {
          oneRow: Math.abs((brand.top + brand.bottom - nav.top - nav.bottom) / 2) < 2 && Math.abs((theme.top + theme.bottom - nav.top - nav.bottom) / 2) < 2,
          separate: brand.right <= nav.left && nav.right <= theme.left,
          overflow: document.documentElement.scrollWidth > innerWidth,
          targets: items.length === 8 && items.every(button => {
            const r = button.getBoundingClientRect(), label = button.querySelector('span');
            return r.width >= 44 && r.height >= 44 && label.checkVisibility() && label.getClientRects().length === 1;
          }),
          singleNavRow: items.every(button => Math.abs(button.getBoundingClientRect().top - items[0].getBoundingClientRect().top) < 1)
        };
      })()`);
      assert.deepEqual(layout, { oneRow: true, separate: true, overflow: false, targets: true, singleNavRow: true }, `Header at ${width}px, ${dark ? 'dark' : 'light'}`);
      if (width >= 1280) assert.ok(await browser.evaluate(`(() => {
        const list = document.querySelector('.structure-lessons');
        return list.scrollWidth <= list.clientWidth;
      })()`), `All desktop labels fit without scrolling at ${width}px`);
      await browser.evaluate(`document.querySelector('.structure-lessons [data-lesson]').focus()`);
      for (const key of ['End', 'Home']) {
        await browser.call('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: key === 'End' ? 35 : 36 });
        assert.ok(await browser.evaluate(`(() => {
          const list = document.querySelector('.structure-lessons'), items = list.querySelectorAll('[data-lesson]');
          const target = items[${key === 'End' ? 'items.length - 1' : '0'}], r = target.getBoundingClientRect(), bounds = list.getBoundingClientRect();
          return document.activeElement === target && r.left >= bounds.left && r.right <= bounds.right;
        })()`), `${key} reveals the destination at ${width}px`);
      }
    }
  }
}));

test('workspace uses a standard readable website type scale', { timeout: 60000 }, async () => withApp(async ({ browser, click, ui }) => {
  await browser.call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  const sizes = await browser.evaluate(`(() => {
    const size = selector => parseFloat(getComputedStyle(document.querySelector(selector)).fontSize);
    return { body: size('body'), heading: size('h1'), brand: size('.app-brand'), navigation: size('.structure-lessons [data-lesson]'), action: size('[aria-label="Open operations"]') };
  })()`);
  assert.equal(sizes.body, 16);
  assert.ok(sizes.heading >= 24 && sizes.heading <= 30, 'Page headings should be 24-30 px');
  assert.ok(sizes.brand >= 20 && sizes.brand <= 24, 'Brand name should fit the compact header');
  assert.equal(sizes.navigation, 14);
  assert.equal(sizes.action, 14);
  await click('[aria-label="Open operations"]');
  assert.equal(await browser.evaluate(`parseFloat(getComputedStyle(document.querySelector('[aria-label="Value"]')).fontSize)`), 16, 'Inputs retain a readable 16 px size');
  await click('[aria-label="Close operations"]');
  await click('[data-action="toggle-code"]');
  await ui(`!!document.querySelector('[aria-label="Synchronized Python Implementation"] pre')`);
  assert.equal(await browser.evaluate(`parseFloat(getComputedStyle(document.querySelector('[aria-label="Synchronized Python Implementation"] pre')).fontSize)`), 16, 'Python source retains a readable 16 px size');
  await browser.call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await ui(`!!document.querySelector('[aria-label="Open navigation"]')`);
  assert.equal(await browser.evaluate(`parseFloat(getComputedStyle(document.querySelector('h1')).fontSize)`), 24);
  await click('[aria-label="Open navigation"]');
  assert.equal(await browser.evaluate(`parseFloat(getComputedStyle(document.querySelector('.navigation-grid [data-lesson]')).fontSize)`), 16);
  await click('[aria-label="Close navigation"]');
  assert.equal(await browser.evaluate(`document.activeElement.getAttribute('aria-label')`), 'Open navigation');
}));
