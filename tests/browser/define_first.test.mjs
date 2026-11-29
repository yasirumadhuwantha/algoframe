import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';

test('define must be completed before other operations unlock, and resets per lesson', { timeout: 60000 }, async () => withApp(async ({ browser, ui, click, chooseLesson }) => {
  await click('[data-mode="explore"]');
  const inspect = async operation => {
    await click('[aria-label="Operation"]');
    const result = await browser.evaluate('({ selected: document.querySelector(\'[role="option"][data-value="define"]\').getAttribute("aria-selected"), disabled: document.querySelector(\'[role="option"][data-value="' + operation + '"]\').getAttribute("aria-disabled") })');
    await click('[aria-label="Operation"]');
    return result;
  };
  await click('[data-panel="custom-setup"] > summary');
  assert.deepEqual(await inspect('insert'), { selected: 'true', disabled: 'true' });
  await click('form button[type="submit"]');
  await ui('document.querySelector(\'[aria-label="Algorithm visualization"]\')?.textContent.includes("COMPLETED") && !document.querySelector("form fieldset").disabled');
  assert.equal((await inspect('insert')).disabled, 'false', 'Successful setup must unlock operations');
  await chooseLesson('stack');
  await ui('!!document.querySelector(\'[data-panel="custom-setup"]\') && !document.querySelector("form fieldset").disabled');
  await click('[data-panel="custom-setup"] > summary');
  assert.deepEqual(await inspect('push'), { selected: 'true', disabled: 'true' }, 'New lessons must require setup');
}));
