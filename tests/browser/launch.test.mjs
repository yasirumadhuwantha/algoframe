import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';
const ready=`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')`;
test('failed simulations retain the canvas and Retry replays the failed operation', {timeout:60000},async()=>withApp(async({browser,ui,click,input})=>{
  await click('[data-mode="explore"]');
  await input('[aria-label="Value"]',77);
  await browser.evaluate(`(()=>{const original=window.fetch;let fail=true;window.fetch=(...args)=>{if(String(args[0]).includes('/api/simulate')&&fail){fail=false;return Promise.resolve(new Response('<html>Unavailable</html>',{status:503,headers:{'Content-Type':'text/html'}}));}return original(...args);};})()`);
  await click('form[aria-label^=Operation] button[type="submit"]');
  await ui(`!!document.querySelector('[aria-label="Retry simulation"]')`);
  assert.equal(await browser.evaluate(`document.querySelectorAll('[data-node-value="77"]').length`),0);
  await click('[aria-label="Retry simulation"]');await ui(`${ready}&&!!document.querySelector('[data-node-value="77"]')`);
}));
test('Live State collapse, optional quick start and camera hints remember dismissal', {timeout:60000},async()=>withApp(async({browser,ui,click})=>{
  await click('[aria-label="Collapse live state"]');
  await ui(`!document.querySelector('.canvas-state-content')`);
  await click('[aria-label="Open quick start"]');await ui(`!!document.querySelector('#help-panel[open]')`);
  assert.equal(await browser.evaluate(`document.querySelectorAll('[data-guide-step]').length`),3);
  await click('[aria-label="Dismiss quick start"]');
  await click('[aria-label="Dismiss canvas hint"]');
  const before=await browser.evaluate('performance.timeOrigin');await browser.call('Page.reload');
  await ui(`performance.timeOrigin!==${before}&&${ready}`);
  assert.equal(await browser.evaluate(`!!document.querySelector('.canvas-state-content')||!!document.querySelector('[aria-label="Dismiss canvas hint"]')`),false);
  await click('[aria-label="Expand live state"]');await ui(`!!document.querySelector('.canvas-state-content')`);
}));
