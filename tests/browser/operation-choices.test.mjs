import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';

const operation='[aria-label="Operation"]';
async function selectChoice(select, choice) {
  const match=/^(insert|delete|access)_(start|end)$/.exec(choice);
  await select(operation, match?.[1] ?? choice);
  await select('[aria-label="Position"]',match?.[2] ?? 'index');
}
const submit='form[aria-label^=Operation] button[type="submit"]';
const index='[aria-label="Position (Index)"]';
const ready=`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')&&!document.querySelector('form[aria-label^=Operation] fieldset').disabled`;
const valuesExpression=`[...document.querySelectorAll('[data-canvas-stage] [data-node-value]')].map(node=>node.dataset.nodeValue).filter(value=>value!=='null').map(Number)`;

test('linear structures run named start/end/index insertion and deletion against current values', {timeout:120000},async()=>withApp(async({browser,ui,click,select,input,chooseLesson})=>{
  await click('[data-mode="explore"]');
  for(const lesson of ['dynamic_array','singly_linked_list','doubly_linked_list']) {
    await chooseLesson(lesson);await ui(ready);
    await click(operation);
    const labels=await browser.evaluate(`[...document.querySelectorAll('[role="option"]')].map(node=>node.textContent.trim())`);
    for(const label of ['Insert','Delete'])assert.ok(labels.includes(label),`${lesson}: ${label}`);
    assert.ok(!labels.includes('Insert at Start'),'Position choices belong in their own dropdown');
    await click(operation);
    let expected=lesson==='dynamic_array'?[10,20,30,40]:[14,29,42];
    const run=async(choice,next,value,position)=>{
      await selectChoice(select,choice);
      assert.equal(await browser.evaluate(`!!document.querySelector('${index}')`),choice==='insert'||choice==='delete','Only explicit index operations require a position');
      if(value!==undefined)await input('[aria-label="Value"]',value);
      if(position!==undefined)await input(index,position);
      await click(submit);
      await ui(`${ready}&&JSON.stringify(${valuesExpression})===${JSON.stringify(JSON.stringify(next))}`);
      expected=next;
    };
    await run('insert_start',[11,...expected],11);
    await run('insert_end',[...expected,22],22);
    await run('insert',[expected[0],33,...expected.slice(1)],33,1);
    await run('delete_start',expected.slice(1));
    await run('delete_end',expected.slice(0,-1));
    await run('delete',[expected[0],...expected.slice(2)],undefined,1);
    assert.ok(await browser.evaluate(`document.querySelector('[aria-label="Visualization toolbar"] h2').textContent.includes('Delete at Index')`));
  }
}));

test('end choices recompute after custom input, direct insertion restores index mode, and empty deletion preserves the canvas', {timeout:90000},async()=>withApp(async({browser,ui,click,select,input})=>{
  await click('[data-mode="explore"]');
  await selectChoice(select,'insert_end');
  await input('form[aria-label^=Operation] details input:not([type="number"])','5, 6');
  await input('[aria-label="Value"]',99);await click(submit);
  await ui(`${ready}&&JSON.stringify(${valuesExpression})==='[5,6,99]'`);
  await input('[aria-label="Value"]',100);await click(submit);
  await ui(`${ready}&&JSON.stringify(${valuesExpression})==='[5,6,99,100]'`);
  await click('[aria-label="Insert at index 1"]');
  assert.ok(await browser.evaluate(`document.querySelector('[aria-label="Position"]').textContent.includes('At Index')`));
  assert.equal(await browser.evaluate(`document.querySelector('${index}').value`),'1');
  await input('[aria-label="Value"]',88);await click(submit);
  await ui(`${ready}&&JSON.stringify(${valuesExpression})==='[5,88,6,99,100]'`);
  await click('[data-action="start-empty"]');await ui(ready);
  await selectChoice(select,'insert_end');await input('[aria-label="Value"]',7);await click(submit);
  await ui(`${ready}&&JSON.stringify(${valuesExpression})==='[7]'`);
  await selectChoice(select,'delete_end');await click(submit);
  await ui(`${ready}&&JSON.stringify(${valuesExpression})==='[]'`);
  const title=await browser.evaluate(`document.querySelector('[aria-label="Visualization toolbar"] h2').textContent`);
  await click(submit);await ui(`!!document.querySelector('[role="alert"]')`);
  assert.deepEqual(await browser.evaluate(valuesExpression),[]);
  assert.equal(await browser.evaluate(`document.querySelector('[aria-label="Visualization toolbar"] h2').textContent`),title);
}));

test('array access shortcuts and other structures expose appropriate operation names', {timeout:90000},async()=>withApp(async({browser,ui,click,select,input,chooseLesson})=>{
  await click('[data-mode="explore"]');
  for(const [choice,position] of [['access_start',0],['access_end',3],['access',1]]) {
    await selectChoice(select,choice);
    assert.equal(await browser.evaluate(`!!document.querySelector('${index}')`),choice==='access');
    if(choice==='access')await input(index,position);
    await click(submit);await ui(`${ready}&&!!document.querySelector('[data-slot="${position}"].algo-node-active')`);
  }
  for(const [lesson,labels] of [
    ['stack',['Push to Top','Pop from Top','Peek at Top']],
    ['queue',['Enqueue at Rear','Dequeue from Front','Peek at Front']],
    ['binary_tree',['Insert Key','Delete Key','Search by Key']],
    ['hash_table',['Insert or Update Key','Delete by Key','Search by Key']],
    ['graph',['Add Vertex','Remove Vertex','Add Edge','Remove Edge','Breadth-First Search','Depth-First Search']]
  ]) {
    await chooseLesson(lesson);await ui(ready);await click(operation);
    const options=await browser.evaluate(`[...document.querySelectorAll('[role="option"]')].map(node=>({value:node.dataset.value,label:node.textContent.trim()}))`);
    for(const label of labels)assert.ok(options.some(option=>option.label===label),`${lesson}: ${label}`);
    assert.ok(options.every(option=>!/_start$|_end$/.test(option.value)),'Operation menus contain only canonical operations');
    assert.equal(await browser.evaluate(`!!document.querySelector('[aria-label="Position"]')`),false,'Non-positional structures do not get a position selector');
    await click(operation);
  }
}));

test('endpoint predictions use the submitted position and direct deletion restores index mode', {timeout:60000},async()=>withApp(async({browser,ui,click,select,input,finish})=>{
  await selectChoice(select,'insert_end');
  await input('[aria-label="Value"]',99);
  await click('[data-mode="predict"]');
  await click(submit);
  await ui(`!!document.querySelector('[aria-label="Prediction challenge"]')`);
  assert.equal(await browser.evaluate(`document.querySelector('[data-answer="correct"]').textContent.trim()`),'0','Appending into spare capacity shifts no existing elements');
  assert.ok(await browser.evaluate(`document.querySelector('[aria-label="Visualization toolbar"] h2').textContent.includes('Insert at End')`));
  await click('[data-answer="correct"]');await click('[data-action="reveal-prediction"]');await finish();
  await ui(`${ready}&&JSON.stringify(${valuesExpression})==='[10,20,30,40,99]'`);
  await click('[data-mode="explore"]');
  await click('[data-slot="0"]');
  await ui(`!!document.querySelector('[data-canvas-details]')`);
  await browser.evaluate(`[...document.querySelectorAll('[data-canvas-details] button')].find(button=>button.textContent.trim()==='Delete Selected').click()`);
  await ui(`${ready}&&JSON.stringify(${valuesExpression})==='[20,30,40,99]'`);
  await click('[aria-label="Open operations"]');
  assert.ok(await browser.evaluate(`document.querySelector('[aria-label="Position"]').textContent.includes('At Index')`));
  assert.ok(await browser.evaluate(`document.querySelector('[aria-label="Visualization toolbar"] h2').textContent.includes('Delete at Index')`));
}));
