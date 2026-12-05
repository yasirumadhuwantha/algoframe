import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';

test('every lesson presents node identity, value and reference in readable card regions', {timeout:120000}, async () => withApp(async ({browser,ui,chooseLesson}) => {
  for (const lesson of ['dynamic_array','singly_linked_list','doubly_linked_list','stack','queue','binary_tree','hash_table','graph']) {
    await chooseLesson(lesson);
    await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')&&!document.querySelector('form[aria-label^=Operation] fieldset').disabled`);
    const cards=await browser.evaluate(`(() => {
      const nodes=[...document.querySelectorAll('[data-canvas-stage] .diagram-card[data-node-id]')];
      return nodes.map(node=>({
        label:node.querySelector('[data-card-heading]')?.textContent.trim(),
        value:node.querySelector('[data-card-value]')?.textContent.trim(),
        reference:node.querySelector('[data-card-reference]')?.textContent.trim(),
        referenceName:node.querySelector('[data-card-reference]')?.getAttribute('aria-label'),
        status:node.querySelector('[data-card-status]')?.textContent.trim()
      }));
    })()`);
    assert.ok(cards.length>0,`${lesson}: populated example`);
    for(const card of cards) {
      assert.ok(card.label&&card.value&&card.reference&&card.status,`${lesson}: each node needs labeled, valued, reference and status regions`);
      assert.ok(card.referenceName?.startsWith(lesson==='graph'?'Vertex ID:':'Illustrative Address:'),`${lesson}: distinguish identity from modeled addresses`);
    }
    await ui(`(()=>{
      const cards=[...document.querySelectorAll('[data-canvas-stage] .diagram-card[data-node-id]')].map(node=>node.getBoundingClientRect());
      return cards.every((a,i)=>cards.slice(i+1).every(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)<1||Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)<1));
    })()`,`${lesson}: card surfaces must not overlap`);
  }
  await chooseLesson('dynamic_array');
  await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')`);
  const free=await browser.evaluate(`[...document.querySelectorAll('[data-slot][data-node-value="null"]')].map(node=>node.querySelector('[data-card-value]')?.textContent.trim())`);
  assert.ok(free.length>0&&free.every(value=>value==='∅'),'Unused capacity must display an empty symbol rather than zero');
}));

test('zero remains occupied and supported negative values fit the redesigned cards', {timeout:60000}, async()=>withApp(async({browser,ui,click,input,finish,chooseLesson,select})=>{
  await browser.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await click('[data-slot="0"]');
  await input('[aria-label="Edit selected value"]',0);
  await click('[data-action="save-value"]');
  await ui(`document.querySelector('[data-slot="0"][data-node-value="0"]')?.querySelector('[data-card-value]')?.textContent==='0'&&document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')`);
  assert.equal(await browser.evaluate(`document.querySelector('[data-slot="0"]').getAttribute('data-state')`),'occupied');
  assert.equal(await browser.evaluate(`document.querySelector('[data-slot="0"] [data-card-value]').textContent`),'0');
  await click('[data-slot="0"]');
  await input('[aria-label="Edit selected value"]',-1000000);
  await click('[data-action="save-value"]');
  await ui(`document.querySelector('[data-slot="0"][data-node-value="-1000000"]')?.querySelector('[data-card-value]')?.textContent==='-1000000'&&document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')`);
  for(const lesson of ['dynamic_array','singly_linked_list','doubly_linked_list','binary_tree','graph']) {
    if(lesson!=='dynamic_array') {
      await chooseLesson(lesson);
      await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')`);
      await select('[aria-label="Operation"]',lesson==='graph'?'add_vertex':'insert');
      await input(`[aria-label="${lesson==='graph'?'Vertex':lesson==='binary_tree'?'Key':'Value'}"]`,-1000000);
      await click('form[aria-label^=Operation] button[type="submit"]');
      await finish();
    }
    await ui(`!!document.querySelector('[data-node-value="-1000000"]')`);
    const layout=await browser.evaluate(`(()=>{
      const node=document.querySelector('[data-node-value="-1000000"]'),value=node.querySelector('[data-card-value]'),card=node.querySelector('.diagram-card')??node;
      const r=value.getBoundingClientRect(),c=card.getBoundingClientRect();
      return {text:value.textContent,scroll:value.scrollWidth,client:value.clientWidth,left:r.left,right:r.right,cardLeft:c.left,cardRight:c.right};
    })()`);
    assert.ok(layout.text==='-1000000'&&layout.scroll<=layout.client+1&&layout.left>=layout.cardLeft&&layout.right<=layout.cardRight,`${lesson}: supported lower bound must stay readable: ${JSON.stringify(layout)}`);
  }
}));
