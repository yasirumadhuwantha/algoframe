import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';

async function reload(browser, ui, ready = `!!document.querySelector('[aria-label="Algorithm visualization"]')`) {
  const previous = await browser.evaluate('performance.timeOrigin');
  await browser.call('Page.reload', { ignoreCache: true });
  await ui(`performance.timeOrigin !== ${previous} && (${ready})`, 'The refreshed document did not become ready');
}

test('theme and selected lesson survive refresh while mobile navigation reopens only on request', { timeout: 60000 }, async () => withApp(async ({ browser, ui, click, chooseLesson }) => {
  await browser.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await chooseLesson('graph');
  await click('button[aria-label*="theme"]');
  await ui(`localStorage.getItem('algoframe.theme') === 'dark' && localStorage.getItem('algoframe.lesson') === 'graph'`);
  await reload(browser, ui);
  await ui(`document.querySelector('h1')?.textContent === 'Graphs' && !!document.querySelector('[aria-label="Algorithm visualization"]')`);
  assert.equal(await browser.evaluate(`document.documentElement.classList.contains('dark')`), true, 'Saved dark theme must survive reload');
  assert.equal(await browser.evaluate(`document.querySelector('[data-lesson="graph"]').getAttribute('aria-current')`), 'page');
  assert.ok(await browser.evaluate(`document.querySelector('[aria-label="Algorithm visualization"]').textContent.includes('COMPLETED')&&document.querySelectorAll('[data-vertex]').length===5`), 'The restored lesson should show its completed predefined example');
  await browser.call('Network.enable');
  await browser.call('Network.setBlockedURLs', { urls: ['*/src/main.tsx*'] });
  await reload(browser, ui, `document.readyState === 'complete'`);
  assert.equal(await browser.evaluate(`document.querySelector('#root').childElementCount`), 0, 'React must be blocked for the early-theme assertion');
  assert.equal(await browser.evaluate(`document.documentElement.classList.contains('dark')`), true, 'Restore dark styling before React starts');
  assert.equal(await browser.evaluate(`getComputedStyle(document.documentElement).backgroundColor`), 'rgb(17, 19, 23)', 'The saved dark page background must be present before React starts');
  await browser.call('Network.setBlockedURLs', { urls: [] });
  await reload(browser, ui);
  await browser.call('Emulation.setDeviceMetricsOverride', {width:390,height:900,deviceScaleFactor:1,mobile:true});
  await click('[aria-label="Open navigation"]');
  await reload(browser, ui);
  assert.equal(await browser.evaluate(`document.querySelector('[aria-controls="mobile-navigation"]').getAttribute('aria-expanded')`), 'false', 'A refresh should leave the mobile menu closed');
  await chooseLesson('queue');
  await click('button[aria-label*="theme"]');
  await ui(`localStorage.getItem('algoframe.theme') === 'light' && localStorage.getItem('algoframe.lesson') === 'queue'`);
  await reload(browser, ui);
  await ui(`document.querySelector('h1')?.textContent === 'Queues' && !!document.querySelector('[aria-label="Algorithm visualization"]')`);
  assert.equal(await browser.evaluate(`document.documentElement.classList.contains('dark')`), false);
  assert.equal(await browser.evaluate(`document.querySelector('[aria-controls="mobile-navigation"]').getAttribute('aria-expanded')`), 'false');
}));

test('invalid or blocked preference storage falls back safely and controls still work', { timeout: 60000 }, async () => withApp(async ({ browser, ui, click }) => {
  await browser.call('Emulation.setDeviceMetricsOverride', {width:390,height:900,deviceScaleFactor:1,mobile:true});
  await browser.evaluate(`localStorage.setItem('algoframe.theme', 'unknown'); localStorage.setItem('algoframe.lesson', 'unknown')`);
  await reload(browser, ui);
  assert.equal(await browser.evaluate(`document.querySelector('h1').textContent`), 'Arrays');
  assert.equal(await browser.evaluate(`document.documentElement.classList.contains('dark')`), false);
  assert.ok(await browser.evaluate(`!!document.querySelector('[aria-label="Open navigation"]')?.checkVisibility()`));
  await browser.call('Page.addScriptToEvaluateOnNewDocument', { source: `Storage.prototype.getItem = Storage.prototype.setItem = function() { throw new DOMException('Storage disabled for this test', 'SecurityError'); };` });
  await reload(browser, ui);
  await browser.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await click('button[aria-label*="theme"]');
  await click('[aria-label="Open navigation"]');
  assert.equal(await browser.evaluate(`document.documentElement.classList.contains('dark')`), true);
  assert.ok(await browser.evaluate(`!!document.querySelector('[aria-label="Close navigation"]')?.checkVisibility()`));
  await click('[data-action="try-example"]');
  await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')`);
}));
