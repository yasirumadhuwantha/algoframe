import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';
import { wait } from './browser.mjs';

test('native slider End stays synchronized across equally sized operation traces', { timeout: 60000 }, async () => withApp(async ({ browser, ui, click, select, chooseLesson, finish }) => {
  await click('[data-mode="explore"]');
  await click('[data-playback="lines"]');
  await click('[data-action="toggle-code"]');
  await chooseLesson('queue');
  await click('[aria-label="Reset structure"]');
  await click('[data-panel="custom-setup"] > summary');
  await click('input[name="definition"][value="custom"]');
  await click('form[aria-label^=Operation] button[type="submit"]');
  const completed = () => ui('!document.querySelector("form[aria-label^=Operation] fieldset").disabled && document.querySelector(\'[aria-label="Algorithm visualization"]\')?.textContent.includes("COMPLETED")');
  await completed();
  let previousTotal;
  for (const operation of ['enqueue', 'dequeue', 'enqueue', 'dequeue']) {
    await select('[aria-label="Operation"]', operation);
    await click('form[aria-label^=Operation] button[type="submit"]');
    await completed(); await wait(100);
    await click('[aria-label="Reset to first step"]');
    await ui('document.querySelector(\'[aria-label="Execution step"]\').value === "1"');
    const total = await browser.evaluate('Number(document.querySelector(\'[aria-label="Execution step"]\').max)');
    if (previousTotal !== undefined) assert.equal(total, previousTotal, 'Regression requires equally sized traces');
    previousTotal = total;
    await finish();
    assert.ok(await browser.evaluate('document.querySelector(\'[aria-label="Steps playback"]\').textContent.includes("Step ' + total + ' / ' + total + '")'));
    assert.ok(await browser.evaluate('document.querySelector(".algo-dot-grid").getAttribute("aria-label").endsWith(" " + document.querySelector(\'[aria-current="step"]\').dataset.line)'), 'Canvas and highlighted source must share the cursor');
  }
}));
