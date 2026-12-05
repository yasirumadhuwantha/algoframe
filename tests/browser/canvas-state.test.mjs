import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';

test('workspace removes redundant copy and shows live graphical state floating over the full drawing area', {timeout:60000}, async () => withApp(async ({browser,ui,click,finish}) => {
  const copy=await browser.evaluate('document.querySelector("main").textContent');
  for(const removed of ['Reset Example','Result:','Python Variables & Instruction','Select an element to inspect','Up to 24 integers']) assert.ok(!copy.includes(removed),`Remove redundant interface copy: ${removed}`);
  await ui(`!!document.querySelector('[aria-label="Live variables"]')`);
  assert.equal(await browser.evaluate(`document.querySelector('[aria-label="Capacity usage"]').getAttribute('aria-valuenow')`),'4');
  assert.equal(await browser.evaluate(`document.querySelector('[aria-label="Capacity usage"]').getAttribute('aria-valuemax')`),'6');
  await click('form[aria-label^=Operation] button[type="submit"]');
  await finish();
  await ui(`document.querySelector('[aria-label="Capacity usage"]')?.getAttribute('aria-valuenow')==='5'`);
  for(const width of [1536,1280,768,390,320]) {
    await browser.call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<600});
    await ui(`Math.abs(parseFloat(document.documentElement.style.getPropertyValue('--app-header-height'))-document.querySelector('header').getBoundingClientRect().height)<1`);
    const layout=await browser.evaluate(`(()=>{const d=document.querySelector('[data-canvas-stage]').getBoundingClientRect(),h=document.querySelector('[aria-label="Live variables"]').getBoundingClientRect(),c=document.querySelector('[data-canvas-body]').getBoundingClientRect();return{overlay:h.top>=d.top&&h.bottom<=d.bottom+1,contained:h.left>=c.left&&h.right<=c.right,stacked:getComputedStyle(document.querySelector('.canvas-state-dock')).position==='absolute',overflow:document.documentElement.scrollWidth>innerWidth};})()`);
    assert.deepEqual(layout,{overlay:true,contained:true,stacked:true,overflow:false});
  }
  await browser.evaluate(`document.querySelector('[data-slot="0"]').click()`);
  assert.ok(await browser.evaluate(`!!document.querySelector('[aria-label="Edit selected value"]')`),'The state display must not block node selection');
}));

test('themed dropdowns support touch selection, keyboard dismissal and edge placement', {timeout:60000}, async () => withApp(async ({browser,ui,click,select}) => {
  for(const width of [1536,390,320]) {
    await browser.call('Emulation.setDeviceMetricsOverride',{width,height:600,deviceScaleFactor:1,mobile:width<600});
    for(const label of ['Operation','Playback Speed']) {
      const selector=`[aria-label="${label}"][role="combobox"]`;
      await browser.evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',behavior:'instant'})`);
      await click(selector);
      await ui(`!!document.querySelector('[role="listbox"]')`);
      const state=await browser.evaluate(`(()=>{const m=document.querySelector('[role="listbox"]'),r=m.getBoundingClientRect();return{visible:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,selected:m.querySelectorAll('[aria-selected="true"]').length,targets:[...m.querySelectorAll('[role="option"]')].every(e=>e.getBoundingClientRect().height>=44)};})()`);
      assert.deepEqual(state,{visible:true,selected:1,targets:true});
      await browser.call('Page.bringToFront');
      await browser.evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
      await browser.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
      await ui(`!document.querySelector('[role="listbox"]')`);
    }
  }
  await select('[aria-label="Operation"]','search');
  assert.ok(await browser.evaluate(`document.querySelector('[aria-label="Operation"]').textContent.includes('Search')`));
  await click('[aria-label="Playback Speed"]');
  await browser.call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  const point=await browser.evaluate(`(()=>{const r=document.querySelector('[role="option"][data-value="0.5"]').getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2};})()`);
  await browser.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await browser.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await ui(`document.querySelector('[aria-label="Playback Speed"]').textContent.includes('0.5')&&!document.querySelector('[role="listbox"]')`);
}));
