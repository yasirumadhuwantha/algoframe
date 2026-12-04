import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';

test('lessons open populated and ready without an example click, including after refresh', {timeout:90000}, async () => withApp(async ({ reloadLesson,browser,ui,chooseLesson,click}) => {
  assert.ok(await browser.evaluate(`document.querySelector('[aria-label="Algorithm visualization"]').textContent.includes('COMPLETED')`), 'The initial example must already be defined');
  const lessons = [
    ['dynamic_array','10, 20, 30, 40'], ['singly_linked_list','14, 29, 42'], ['doubly_linked_list','14, 29, 42'],
    ['stack','10, 20, 30'], ['queue','10, 20, 30'], ['binary_tree','50, 29, 14, 42, 75'], ['hash_table','10, 17, 24'], ['graph','0, 1, 2, 3, 4'],
  ];
  for(const [lesson,values] of lessons) {
    await chooseLesson(lesson);
    await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')&&!document.querySelector('form[aria-label^=Operation] fieldset')?.disabled`);
    const current=await browser.evaluate(`([...document.querySelectorAll('form[aria-label^=Operation] label')].find(e=>/^Current (Values|Vertices)/.test(e.textContent))?.querySelector('input')?.value)`);
    assert.equal(current,values,`${lesson} must automatically load its own example`);
    assert.ok(await browser.evaluate(`document.querySelectorAll('[data-node-id]').length>0`));
    assert.equal(await browser.evaluate(`!!document.querySelector('[aria-label="Pause playback"]')`),false,'Automatic setup must finish ready for interaction');
    if(lesson==='graph') assert.equal(await browser.evaluate('document.querySelectorAll("[data-edge]").length'),4);
  }
  const previous=await browser.evaluate('performance.timeOrigin');
  await browser.call('Page.reload');
  await ui(`performance.timeOrigin!==${previous}&&document.querySelector('h1')?.textContent==='Graphs'&&document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')`);
  assert.equal(await browser.evaluate('document.querySelectorAll("[data-vertex]").length'),5);
  await click('[data-action="start-empty"]');
  await ui(`!document.querySelector('form[aria-label^=Operation] fieldset').disabled&&document.querySelectorAll('[data-vertex]').length===0`);
  await reloadLesson();
  await ui(`!document.querySelector('form[aria-label^=Operation] fieldset').disabled&&document.querySelectorAll('[data-vertex]').length===5`);
}));

test('automatic definitions unlock operations while explicit reset still requires setup', { timeout: 60000 }, async () => withApp(async ({ browser, ui, click, chooseLesson }) => {
  await click('[data-mode="explore"]');
  await click('[aria-label="Reset structure"]');
  const inspect = async operation => {
    await click('[aria-label="Operation"]');
    const result = await browser.evaluate('({ selected: document.querySelector(\'[role="option"][data-value="define"]\').getAttribute("aria-selected"), disabled: document.querySelector(\'[role="option"][data-value="' + operation + '"]\').getAttribute("aria-disabled") })');
    await click('[aria-label="Operation"]');
    return result;
  };
  await click('[data-panel="custom-setup"] > summary');
  assert.deepEqual(await inspect('insert'), { selected: 'true', disabled: 'true' });
  await click('form[aria-label^=Operation] button[type="submit"]');
  await ui('document.querySelector(\'[aria-label="Algorithm visualization"]\')?.textContent.includes("COMPLETED") && !document.querySelector("form[aria-label^=Operation] fieldset").disabled');
  assert.equal((await inspect('insert')).disabled, 'false', 'Successful setup must unlock operations');
  await chooseLesson('stack');
  await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')&&!document.querySelector('form[aria-label^=Operation] fieldset').disabled`);
  assert.equal((await inspect('push')).disabled, 'false', 'Automatic setup must unlock the next lesson');
  await click('[aria-label="Reset structure"]');
  await click('[data-panel="custom-setup"] > summary');
  assert.deepEqual(await inspect('push'), { selected: 'true', disabled: 'true' }, 'Explicit reset must require setup');
}));
