import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';

test('fixed-height canvas and floating live state share the canvas without scrollbar tracks', {timeout:90000}, async()=>withApp(async({browser,ui,chooseLesson,click})=>{
  await browser.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  for(const width of [1536,768,390,320]) {
    await browser.call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<600});
    for(const lesson of ['queue','stack','hash_table']) {
      await chooseLesson(lesson);
      await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')`);
      await click('[aria-label="Fit to View"]');
      await ui(`(()=>{const r=document.querySelector('[data-canvas-stage]').getBoundingClientRect();return [...document.querySelectorAll('[data-canvas-stage] .diagram-card')].every(node=>{const b=node.getBoundingClientRect();return b.top>=r.top-1&&b.bottom<=r.bottom+1});})()`,'Fitted diagram must fit every card inside the fixed frame');
      const geometry=await browser.evaluate(`(()=>{const stage=document.querySelector('[data-canvas-stage]'),s=stage.getBoundingClientRect(),dock=document.querySelector('.canvas-state-dock'),d=dock.getBoundingClientRect();return{fixedHeight:s.height>=560,overlay:getComputedStyle(dock).position==='absolute'&&d.top>=s.top&&d.bottom<=s.bottom+1,hidden:getComputedStyle(stage).scrollbarWidth==='none'&&getComputedStyle(document.documentElement).scrollbarWidth==='none',overflow:document.documentElement.scrollWidth>innerWidth};})()`);
      assert.deepEqual(geometry,{fixedHeight:true,overlay:true,hidden:true,overflow:false},`${lesson} at ${width}px`);
      await click('[aria-label="Reset canvas view"]');
    }
  }
  const point=await browser.evaluate(`(()=>{const r=document.querySelector('[data-canvas-stage]').getBoundingClientRect();return{x:r.left+80,y:Math.min(innerHeight-80,r.top+80)};})()`);
  await browser.call('Input.dispatchMouseEvent',{type:'mouseWheel',...point,deltaX:0,deltaY:200});
  await ui(`scrollY>50`,'Wheel scrolling over the canvas without Ctrl must still scroll the page');
}));
