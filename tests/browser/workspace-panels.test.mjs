import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';

test('every structure starts with its canvas visible and secondary controls tucked away', {timeout:120000}, async () => withApp(async ({browser,ui,chooseLesson}) => {
  assert.equal(await browser.evaluate(`document.querySelector('form[aria-label="Operation controls"]').checkVisibility()`),false,'Operation fields must not push the initial canvas below the fold');
  for(const [width,height] of [[1536,1000],[390,844],[320,780]]) {
    await browser.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
    await ui(width<1100?`!!document.querySelector('[aria-label="Open navigation"]')?.checkVisibility()`:`!!document.querySelector('nav [data-lesson]')?.checkVisibility()`);
    for(const lesson of ['dynamic_array','singly_linked_list','doubly_linked_list','stack','queue','binary_tree','hash_table','graph']) {
      await chooseLesson(lesson);
      await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')&&!document.querySelector('form[aria-label^=Operation] fieldset').disabled`);
      assert.equal(await browser.evaluate(`document.querySelector('[aria-label="Algorithm visualization"]').textContent.includes('All Done')`),false,`${lesson}: omit the redundant completion narration`);
      assert.equal(await browser.evaluate(`!!document.querySelector('[data-canvas-details]')`),false,`${lesson}: omit an empty details footer`);
      await ui(`[...document.querySelectorAll('[data-node-id]')].some(e=>{const r=e.getBoundingClientRect();return r.top>=document.querySelector('header').getBoundingClientRect().bottom&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth})`,`${lesson} must settle into the initial viewport without scrolling`);
      const layout=await browser.evaluate(`(()=>{const canvas=document.querySelector('[aria-label="Algorithm visualization"]').getBoundingClientRect(),header=document.querySelector('header').getBoundingClientRect();return{top:scrollY,canvasVisible:canvas.top>=header.bottom&&canvas.top<innerHeight-180,nodeVisible:[...document.querySelectorAll('[data-node-id]')].some(e=>{const r=e.getBoundingClientRect();return r.top>=header.bottom&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth}),overflow:document.documentElement.scrollWidth>innerWidth};})()`);
      assert.deepEqual(layout,{top:0,canvasVisible:true,nodeVisible:true,overflow:false},`${lesson} at ${width}px must show a real diagram without scrolling`);
    }
  }
}));

test('workspace panels contain focus and themed dropdowns, then return to the canvas on run', {timeout:60000}, async () => withApp(async ({browser,ui,click,select,finish,input}) => {
  await browser.call('Page.bringToFront');
  await click('[aria-label="Open operations"]');
  await ui(`!!document.querySelector('#operations-panel[open]')?.matches(':modal')`);
  assert.equal(await browser.evaluate(`document.body.style.overflow`),'hidden');
  await click('[aria-label="Operation"]');
  assert.ok(await browser.evaluate(`!!document.querySelector('#operations-panel [role="listbox"]')`),'A native modal must contain its dropdown in the top layer');
  await browser.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await ui(`!document.querySelector('[role="listbox"]')&&!!document.querySelector('#operations-panel[open]')`,'Escape must close the dropdown before its containing panel');
  await select('[aria-label="Operation"]','search');
  await input('form[aria-label^=Operation] details input:not([type="number"])','invalid');
  await click('form[aria-label^=Operation] button[type="submit"]');
  await ui(`!!document.querySelector('#operations-panel[open]')&&document.querySelector('[role="alert"]')?.textContent.includes('comma-separated')`,'Invalid input must remain editable in its panel');
  await input('form[aria-label^=Operation] details input:not([type="number"])','10, 20, 30, 40');
  await click('form[aria-label^=Operation] button[type="submit"]');
  await ui(`!document.querySelector('#operations-panel[open]')`,'A successful run must reveal the canvas');
  await finish();
  await click('[aria-label="Open learning tools"]');
  await ui(`!!document.querySelector('#learning-panel[open]')?.matches(':modal')`);
  await click('[data-mode="explore"]');
  await browser.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await ui(`!document.querySelector('dialog[open]')&&document.activeElement.getAttribute('aria-label')==='Open learning tools'`);
  assert.notEqual(await browser.evaluate('document.body.style.overflow'),'hidden');
  await click('[aria-label="Open operations"]');
  await browser.call('Input.dispatchMouseEvent',{type:'mousePressed',x:5,y:5,button:'left',clickCount:1});
  await browser.call('Input.dispatchMouseEvent',{type:'mouseReleased',x:5,y:5,button:'left',clickCount:1});
  await ui(`!document.querySelector('.workspace-dialog[open]')`,'A real backdrop click must close the panel');
  await click('[aria-label="Insert at index 0"]');
  await ui(`!!document.querySelector('#operations-panel[open]')&&document.activeElement.getAttribute('aria-label')==='Value'`);
  const previous=await browser.evaluate('performance.timeOrigin');
  await browser.call('Page.reload');
  await ui(`performance.timeOrigin!==${previous}&&document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')&&!document.querySelector('.workspace-dialog[open]')`);
  assert.notEqual(await browser.evaluate('document.body.style.overflow'),'hidden','Refreshing must restore the canvas without an open panel or scroll lock');
}));
