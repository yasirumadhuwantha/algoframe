import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';

test('all topic examples and edge experiments execute, and errors preserve the current structure', { timeout: 120000 }, async () => withApp(async ({ reloadLesson, browser, ui, click, select, chooseLesson, input }) => {
  await click('[data-mode="explore"]');
  const lessons = ['dynamic_array', 'singly_linked_list', 'doubly_linked_list', 'stack', 'queue', 'binary_tree', 'hash_table', 'graph'];
  for (const lesson of lessons) {
    await chooseLesson(lesson);
    await reloadLesson();
    await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED') && !document.querySelector('form[aria-label^=Operation] fieldset').disabled`, `${lesson} example did not execute`);
    assert.equal(await browser.evaluate(`!!document.querySelector('[role="alert"]')`), false, `${lesson} example returned an error`);
    const experiments = await browser.evaluate(`[...document.querySelectorAll('[data-experiment]')].map(button => button.dataset.experiment)`);
    assert.equal(experiments.length, 2);
    for (const experiment of experiments) {
      await click(`[data-experiment="${experiment}"]`);
      await ui(`!document.querySelector('form[aria-label^=Operation] fieldset').disabled && document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')`, `${lesson}/${experiment} did not finish`);
      assert.equal(await browser.evaluate(`!!document.querySelector('[role="alert"]')`), false, `${lesson}/${experiment} returned an error`);
    }
  }
  await chooseLesson('stack');
  await reloadLesson();
  await ui(`!!document.querySelector('[aria-label=\"Operation\"]:not(:disabled)')`);
  await select('[aria-label="Operation"]', 'push');
  await browser.evaluate(`document.querySelector('form[aria-label^=Operation] details').open = true`);
  await input('[aria-label="Capacity"]', 3);
  await click('form[aria-label^=Operation] button[type="submit"]');
  await ui(`document.querySelector('[role="alert"]')?.textContent.includes('Stack is full')`, 'Full-stack error should explain why the operation failed');
  assert.equal(await browser.evaluate(`document.querySelectorAll('[aria-label="Algorithm visualization"] [data-node-id]').length`), 3, 'A rejected push must preserve the existing stack');
  await input('[aria-label="Capacity"]', 4);
  await click('form[aria-label^=Operation] button[type="submit"]');
  await ui(`!document.querySelector('[role="alert"]') && document.querySelector('[data-node-value="40"]')`, 'Corrected inputs should recover without resetting the structure');
  await chooseLesson('queue');
  await reloadLesson();
  await ui(`!!document.querySelector('[aria-label=\"Operation\"]:not(:disabled)')`);
  for (let i = 0; i < 3; i++) {
    await select('[aria-label="Operation"]', 'dequeue');
    await click('form[aria-label^=Operation] button[type="submit"]');
    await ui(`!document.querySelector('form[aria-label^=Operation] fieldset').disabled && document.querySelector('[aria-label="Algorithm visualization"]').textContent.includes('COMPLETED')`);
  }
  await click('form[aria-label^=Operation] button[type="submit"]');
  await ui(`document.querySelector('[role="alert"]')?.textContent.includes('Queue is empty')`, 'Empty queues should report underflow');
}));
