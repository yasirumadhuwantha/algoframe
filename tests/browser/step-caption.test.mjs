import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';

test('visible step explanation updates on the canvas as steps advance', { timeout: 90000 }, async () => withApp(async ({ browser, ui, click, chooseLesson }) => {
  await chooseLesson('dynamic_array');
  await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')`);

  const initialCaption = await browser.evaluate(`document.querySelector('[data-step-caption]')?.textContent?.trim() ?? ''`);
  assert.ok(initialCaption.length > 0, 'Step explanation caption must be visible on the canvas');
  assert.ok(initialCaption.includes('Line '), 'Step explanation should include the Python line');

  await click('[aria-label="Reset to first step"]');
  await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('READY')`);
  const readyCaption = await browser.evaluate(`document.querySelector('[data-step-caption]')?.textContent?.trim() ?? ''`);

  await click('[aria-label="Next step"]');
  await ui(`(document.querySelector('[data-step-caption]')?.textContent?.trim() ?? '') !== ${JSON.stringify(readyCaption)}`, 'Step explanation should update when advancing steps');
}));
