import { test, expect } from '@playwright/test';
import { writeFileSync } from 'node:fs';

test('all lessons load with a usable canvas, accessible navigation and no page overflow',async({page},info)=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');
  for(const lesson of ['dynamic_array','singly_linked_list','doubly_linked_list','stack','queue','binary_tree','hash_table','graph']){
    const destination=page.locator(`[data-lesson="${lesson}"]`);
    if(!await destination.isVisible())await page.getByRole('button',{name:'Open navigation',exact:true}).click();
    await destination.click();
    await expect(page.getByLabel('Algorithm visualization')).toContainText('COMPLETED');
    await expect(page.locator('[data-canvas-stage]')).toHaveAttribute('aria-label',new RegExp('^'+lesson+' state'));
    await expect(page.locator('[data-node-id]').first()).toBeVisible();
    await expect(page.locator('html')).toHaveJSProperty('scrollWidth',await page.evaluate(()=>innerWidth));
    await page.getByRole('button',{name:'Fit to View',exact:true}).click();
    await expect.poll(()=>page.locator('[data-canvas-stage]').evaluate(stage=>{const r=stage.getBoundingClientRect();return[...stage.querySelectorAll('.diagram-card')].every(node=>{const b=node.getBoundingClientRect();return b.left>=r.left-1&&b.right<=r.right+1&&b.top>=r.top-1&&b.bottom<=r.bottom+1;});})).toBe(true);
  }
  await page.screenshot({path:`.local/release-${info.project.name}.png`,fullPage:true});
  expect(errors).toEqual([]);
});

test('recovery, state preference, keyboard help and reduced motion work in the production build',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');
  await expect(page.getByLabel('Algorithm visualization')).toContainText('COMPLETED');
  await page.getByRole('button',{name:'Collapse live state',exact:true}).click();
  await page.reload();await expect(page.getByRole('button',{name:'Expand live state',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Open quick start',exact:true}).focus();await page.keyboard.press('Enter');
  await expect(page.locator('#help-panel')).toBeVisible();
  await expect(page.locator('[data-guide-step]')).toHaveCount(3);
  const cursor=await page.locator('[aria-label="Execution step"]').inputValue();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('[aria-label="Execution step"]')).toHaveValue(cursor);
  await page.keyboard.press('Escape');await expect(page.locator('#help-panel')).not.toBeVisible();
  await expect(page.getByRole('button',{name:'Open quick start',exact:true})).toBeFocused();
  await page.getByRole('button',{name:'Open operations',exact:true}).click();
  await page.route('**/api/simulate',async route=>{await route.fulfill({status:503,contentType:'text/html',body:'Unavailable'});await page.unroute('**/api/simulate');});
  await page.locator('form[aria-label="Operation controls"] button[type="submit"]').click();
  await expect(page.getByRole('button',{name:'Retry simulation',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Retry simulation',exact:true}).click();
  await expect(page.locator('#operations-panel')).not.toBeVisible();
});

test('text reflow and field performance instrumentation stay available without exposing input data',async({page},info)=>{
  const telemetry:unknown[]=[];
  await page.route('**/api/telemetry',async route=>{telemetry.push(route.request().postDataJSON());await route.fulfill({status:200,body:'{"ok":true}',contentType:'application/json'});});
  await page.goto('/');await expect(page.getByLabel('Algorithm visualization')).toContainText('COMPLETED');
  await page.getByRole('button',{name:'Open operations',exact:true}).click();
  await page.getByRole('button',{name:'Close operations',exact:true}).click();
  await expect.poll(()=>telemetry.length).toBeGreaterThan(0);
  expect((telemetry as {events:{name:string}[]}[]).flatMap(batch=>batch.events).some(event=>event.name==='simulation_ms')).toBe(true);
  const supported=await page.evaluate(()=>PerformanceObserver.supportedEntryTypes??[]);
  await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'hidden'});document.dispatchEvent(new Event('visibilitychange'));});
  if(supported.includes('largest-contentful-paint'))await expect.poll(()=>(telemetry as {events:{name:string}[]}[]).flatMap(batch=>batch.events).some(event=>event.name==='LCP')).toBe(true);
  for(const batch of telemetry as {events:{name:string;value:number}[]}[]){
    expect(Object.keys(batch)).toEqual(['events']);
    for(const event of batch.events){expect(Object.keys(event).sort()).toEqual(['name','value']);expect(typeof event.value).toBe('number');}
  }
  writeFileSync(`.local/release-metrics-${info.project.name}.json`,JSON.stringify({supported,telemetry},null,2));
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await expect(page.getByRole('button',{name:'Open operations',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Open operations',exact:true}).click();
  await page.getByRole('button',{name:'Close operations',exact:true}).click();
});
