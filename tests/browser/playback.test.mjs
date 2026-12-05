import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';
import { wait } from './browser.mjs';

test('playback fits inside the canvas header at desktop and phone widths, with and without Python', {timeout:60000}, async()=>withApp(async({browser,ui,click,chooseLesson})=>{
  await chooseLesson('doubly_linked_list');
  await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')`);
  for(const width of [1536,768,390,320]) {
    await browser.call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<600});
    for(const code of [false,true]) {
      if(await browser.evaluate(`document.querySelector('[data-action="toggle-code"]').getAttribute('aria-pressed')==='true'`)!==code) await click('[data-action="toggle-code"]');
      const layout=await browser.evaluate(`(()=>{
        const playback=document.querySelector('[aria-label="Steps playback"]'),header=playback.closest('[aria-label="Visualization toolbar"]');
        if(!header)return{inCanvas:false};
        const r=header.getBoundingClientRect(),p=playback.getBoundingClientRect();
        const controls=[...playback.querySelectorAll('button,input')].map(el=>{const b=el.getBoundingClientRect();return{left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height,button:el.tagName==='BUTTON'};});
        return{inCanvas:true,inGlobal:!!document.querySelector('.app-header [aria-label="Steps playback"]'),overflow:document.documentElement.scrollWidth>innerWidth,height:r.height,
          contained:p.left>=r.left&&p.right<=r.right&&p.top>=r.top&&p.bottom<=r.bottom,
          targets:controls.every(b=>!b.button||(b.width>=43.99&&b.height>=43.99)),
          controlsFit:controls.every(b=>b.left>=p.left&&b.right<=p.right+1&&b.top>=p.top&&b.bottom<=p.bottom+1),
          sliderWidth:controls.find(b=>!b.button).width};
      })()`);
      assert.equal(layout.inCanvas,true,'The single playback group belongs inside the canvas header');
      assert.equal(layout.inGlobal,false);
      assert.equal(layout.overflow,false);
      assert.ok(layout.contained&&layout.controlsFit&&layout.targets&&layout.sliderWidth>=70,`${width}px code=${code}: accessible controls fit ${JSON.stringify(layout)}`);
      assert.ok(layout.height<=190,`${width}px: keep the combined header compact`);
      if(width===1536&&!code)assert.ok(layout.height<=88,'Wide canvases should use one compact header row');
    }
  }
  await chooseLesson('dynamic_array');
  await click('[data-mode="predict"]');
  await click('form[aria-label^=Operation] button[type="submit"]');
  await ui(`!!document.querySelector('[aria-label="Prediction challenge"]')&&document.querySelector('[aria-label="Execution step"]').disabled`);
  assert.ok(await browser.evaluate(`(()=>{const count=document.querySelector('.canvas-step-count'),bar=document.querySelector('[aria-label="Steps playback"]');return count.scrollWidth<=count.clientWidth+1&&bar.getBoundingClientRect().right<=innerWidth&&[...bar.querySelectorAll('button')].every(button=>button.disabled);})()`),'The prediction-locked compact controls remain legible and disabled on a phone');
}));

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
