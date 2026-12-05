import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';

test('clicking code icon on medium and mobile screens scrolls to the code snippet', { timeout: 90000 }, async () => withApp(async ({ browser, ui, click }) => {
  for (const width of [768, 390]) {
    await browser.call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width < 600 });
    await browser.evaluate('window.scrollTo(0, 0)');
    await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')`);

    // Ensure code panel is closed initially
    const isOpen = await browser.evaluate(`!!document.querySelector('[aria-label="Synchronized Python Implementation"]')`);
    if (isOpen) await click('button[data-action="toggle-code"]');

    await click('button[data-action="toggle-code"]');
    await ui(`!!document.querySelector('[aria-label="Synchronized Python Implementation"]')`, 'Code panel did not open');

    await ui(`(() => {
      const code = document.querySelector('[aria-label="Synchronized Python Implementation"]');
      if (!code) return false;
      const r = code.getBoundingClientRect();
      return window.scrollY > 50 && r.top >= 0 && r.top < window.innerHeight;
    })()`, `Code snippet was not scrolled into view at ${width}px`);
  }
}));
