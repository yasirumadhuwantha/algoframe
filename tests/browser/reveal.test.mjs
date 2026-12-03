import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';
import { wait } from './browser.mjs';

// Record real browser animations without replacing their playback or viewport observer.
const record = `window.revealStarts=[];const originalAnimate=Element.prototype.animate;
Element.prototype.animate=function(frames,options){const animation=originalAnimate.call(this,frames,options);
if(this.hasAttribute('data-reveal'))window.revealStarts.push({name:this.dataset.reveal,frames,options});return animation;};`;
const visible = `[...document.querySelectorAll('[data-reveal]')].every(e=>getComputedStyle(e).opacity==='1'&&getComputedStyle(e).translate==='none')`;

async function load(browser, ui, url) {
  const previous = await browser.evaluate('performance.timeOrigin');
  await browser.call(url ? 'Page.navigate' : 'Page.reload', url ? {url} : {});
  await ui(`performance.timeOrigin!==${previous}&&document.readyState!=='loading'`, 'A fresh document must load before checking refresh behavior');
}

test('content reveals sequence on entry, remain interactive, and do not replay when scrolling back', {timeout:90000}, async () => withApp(async ({browser,ui,url,finish}) => {
  await browser.call('Page.addScriptToEvaluateOnNewDocument', {source:record});
  await browser.call('Emulation.setDeviceMetricsOverride', {width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await load(browser, ui, url);
  await ui(`!!document.querySelector('[data-action="try-example"]:not(:disabled)')`);
  await ui(`window.revealStarts.some(e=>e.name==='setup')`, 'Initial content must receive a real reveal animation');
  const sequence=await browser.evaluate(`window.revealStarts.filter(e=>e.options.duration===1100)`);
  assert.ok(sequence.length>=2, 'Visible content must use the longer 1100 ms reveal');
  assert.equal(sequence[0].name,'lesson-heading');
  assert.ok(sequence.every(e=>e.options.delay<=360&&e.options.easing==='cubic-bezier(.22,.61,.36,1)'));
  assert.ok(sequence[1].options.delay>sequence[0].options.delay,'Content entering together must follow a short document-order sequence');
  assert.equal(await browser.evaluate(`window.revealStarts.some(e=>e.name==='experiment')`),false,'Offscreen cards must wait until entering view');
  // Focus must reveal an animating control immediately, without waiting for a delay.
  await browser.call('Page.bringToFront');
  await browser.evaluate(`document.querySelector('[data-action="try-example"]').focus()`);
  assert.equal(await browser.evaluate(`getComputedStyle(document.querySelector('[data-reveal="setup"]')).opacity`),'1');
  await browser.evaluate(`document.querySelector('[data-experiment]').scrollIntoView({block:'center',behavior:'instant'})`);
  await ui(`window.revealStarts.some(e=>e.name==='experiment')`);
  await ui(visible);
  const count=await browser.evaluate('window.revealStarts.length');
  await browser.evaluate(`scrollTo({top:0,behavior:'instant'})`);
  await wait(150);
  await browser.evaluate(`document.querySelector('[data-experiment]').scrollIntoView({block:'center',behavior:'instant'})`);
  await wait(150);
  assert.equal(await browser.evaluate('window.revealStarts.length'),count,'Already revealed content must not replay on re-entry');
  await ui(visible);
  // Refresh while scrolled, then resize to a phone and check restored/new entries.
  await browser.call('Emulation.setDeviceMetricsOverride', {width:390,height:800,deviceScaleFactor:1,mobile:true});
  await load(browser, ui);
  await ui(`!!document.querySelector('[aria-label="Open navigation"]')?.checkVisibility()`);
  await browser.evaluate(`document.querySelector('[data-experiment]').scrollIntoView({block:'center',behavior:'instant'})`);
  await ui(`window.revealStarts.some(e=>e.name==='experiment')`);
  await ui(visible);
  await ui(visible);
  assert.equal(await browser.evaluate('document.documentElement.scrollWidth>innerWidth'),false);
  await browser.evaluate(`document.querySelector('[data-experiment]').click()`);
  await finish();
  await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')`);
}));

test('reveal enhancement respects reduced motion and fails open without browser animation APIs', {timeout:90000}, async () => withApp(async ({browser,ui,url}) => {
  await browser.call('Page.addScriptToEvaluateOnNewDocument', {source:record});
  for(const source of ['', 'window.IntersectionObserver=undefined;', 'window.MutationObserver=undefined;',
    'window.IntersectionObserver=function(){throw Error("Unavailable observer")};',
    'Element.prototype.animate=undefined;', 'Element.prototype.animate=function(){throw Error("Unavailable animation")};']) {
    const override=await browser.call('Page.addScriptToEvaluateOnNewDocument', {source});
    await browser.call('Emulation.setEmulatedMedia', {features:[{name:'prefers-reduced-motion',value:source===''?'reduce':'no-preference'}]});
    await load(browser, ui, url);
    await ui(`!!document.querySelector('[data-reveal="setup"]')&&!!document.querySelector('[data-action="try-example"]:not(:disabled)')`);
    await wait(150);
    await ui(visible,'Content must remain visible when enhancement cannot run');
    assert.equal(await browser.evaluate('window.revealStarts.length'),0);
    await browser.call('Page.removeScriptToEvaluateOnNewDocument', {identifier:override.identifier});
  }
  // A live preference change must cancel in-flight reveals immediately.
  await load(browser, ui, url);
  await ui(`window.revealStarts.length>0`);
  await browser.call('Emulation.setEmulatedMedia', {features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await ui(visible);
  await ui(`![...document.querySelectorAll('[data-reveal]')].some(e=>e.getAnimations().length)`);
  assert.equal(await browser.evaluate(`[...document.querySelectorAll('[data-reveal]')].some(e=>e.getAnimations().length)`),false);
}));

test('cancelled or stalled reveal animations release their styles and print stays visible', {timeout:60000}, async () => withApp(async ({browser,ui,url}) => {
  await browser.call('Page.addScriptToEvaluateOnNewDocument', {source:record});
  for(const action of ['cancel','pause']) {
    const override=await browser.call('Page.addScriptToEvaluateOnNewDocument', {source:`(()=>{const play=Element.prototype.animate;
      Element.prototype.animate=function(...args){const animation=play.apply(this,args);if(this.hasAttribute('data-reveal'))queueMicrotask(()=>animation.${action}());return animation;};})();`});
    await load(browser, ui, url);
    await ui(`window.revealStarts.length>0`);
    if(action==='pause') {
      await browser.call('Emulation.setEmulatedMedia', {media:'print'});
      await ui(visible,'Print must bypass transient animation styles');
      await browser.call('Emulation.setEmulatedMedia', {media:'screen'});
    }
    await ui(`(${visible})&&![...document.querySelectorAll('[data-reveal]')].some(e=>e.getAnimations().length)`, 'Interrupted animation styles must be released');
    await browser.call('Page.removeScriptToEvaluateOnNewDocument', {identifier:override.identifier});
  }
}));
