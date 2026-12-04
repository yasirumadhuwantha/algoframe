import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';

test('consecutive operations retain the previous completed structure', { timeout: 60000 }, async () => withApp(async ({ browser, ui, click, select, input }) => {
  await click('[data-mode="explore"]');
  await click('[aria-label="Reset structure"]');
  await click('[data-panel="custom-setup"] > summary');
  await click('form[aria-label^=Operation] button[type="submit"]');
  await ui('document.querySelector(\'[aria-label="Algorithm visualization"]\')?.textContent.includes("COMPLETED") && !document.querySelector("form[aria-label^=Operation] fieldset").disabled');
  await select('[aria-label="Operation"]', 'insert');
  for (const [value, index] of [[42, 0], [99, 1]]) {
    await input('[aria-label="Value"]', value);
    await input('[aria-label="Position (Index)"]', index);
    await click('form[aria-label^=Operation] button[type="submit"]');
    await ui('!document.querySelector("form[aria-label^=Operation] fieldset").disabled && !!document.querySelector(\'[data-node-value="' + value + '"]\')');
  }
  assert.equal(await browser.evaluate('!!document.querySelector(\'[data-node-value="42"]\') && !!document.querySelector(\'[data-node-value="99"]\')'), true, 'Second insert must retain the first value');
}));
