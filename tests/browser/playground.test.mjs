import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';
import { wait } from './browser.mjs';

test('desktop structure navigation is centered between corner controls without a sidebar', { timeout: 60000 }, async () => withApp(async ({ reloadLesson, browser, ui, click, chooseLesson }) => {
  await browser.call('Emulation.setDeviceMetricsOverride', {width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  const nav='nav[aria-label="Data Structures"]';
  assert.equal(await browser.evaluate(`document.querySelectorAll('${nav} [data-lesson]').length`),8);
  assert.equal(await browser.evaluate(`[...document.querySelectorAll('${nav} [data-lesson] span')].filter(e=>e.checkVisibility()).length`),8,'Every desktop navigation item must have a visible label');
  assert.equal(await browser.evaluate(`document.querySelectorAll('.structure-rail').length`),0,'The sidebar must be removed');
  const layout=await browser.evaluate(`(() => { const brand=document.querySelector('.app-brand').getBoundingClientRect(), theme=document.querySelector('button[aria-label*="theme"]').getBoundingClientRect(), nav=document.querySelector('${nav}').getBoundingClientRect(); return {brandLeft:brand.left,brandRight:brand.right,themeLeft:theme.left,themeRight:theme.right,navCenter:nav.left+nav.width/2,width:document.documentElement.clientWidth,gutter:parseFloat(getComputedStyle(document.querySelector('.workspace-shell')).paddingLeft)}; })()`);
  assert.ok(layout.brandLeft<=24 && layout.themeRight>=layout.width-24);
  assert.ok(Math.abs(layout.navCenter-(layout.brandRight+layout.themeLeft)/2)<=2,'Single-row navigation must be centered in the available space between brand and theme control');
  assert.equal(layout.gutter,0,'The removed sidebar must not reserve workspace width');
  await chooseLesson('queue');
  await ui(`document.querySelector('h1')?.textContent==='Queues'`);
  await reloadLesson();
  await ui(`!!document.querySelector('[aria-label="Execution step"]')`);
  await chooseLesson('graph');
  await ui(`document.querySelector('h1')?.textContent==='Graphs' && !!document.querySelector('[data-action="start-empty"]')`);
  await browser.call('Page.bringToFront');
  await browser.evaluate(`document.querySelector('${nav} [data-lesson="graph"]').focus()`);
  for(const [key,code] of [['Home',36],['ArrowRight',39],['Enter',13]]) {
    await browser.call('Input.dispatchKeyEvent',{type:'keyDown',key,code:key,windowsVirtualKeyCode:code,...(key==='Enter'?{text:'\r',unmodifiedText:'\r'}:{})});
    await browser.call('Input.dispatchKeyEvent',{type:'keyUp',key,code:key,windowsVirtualKeyCode:code});
  }
  await ui(`document.querySelector('h1')?.textContent==='Singly Linked List'`);
  assert.equal(await browser.evaluate(`document.querySelector('${nav} [data-lesson="singly_linked_list"]').getAttribute('aria-current')`),'page');
}));

test('mobile hamburger opens a modal popup with touch, keyboard, focus protection and backdrop dismissal', {timeout:60000}, async () => withApp(async ({browser,ui,click}) => {
  await browser.call('Emulation.setDeviceMetricsOverride',{width:390,height:900,deviceScaleFactor:1,mobile:true});
  const toggle='button[aria-label="Open navigation"]';
  await ui(`!!document.querySelector('${toggle}')?.checkVisibility()`);
  assert.ok(await browser.evaluate(`!!document.querySelector('${toggle}')?.checkVisibility()`),'A hamburger control must replace narrow header navigation');
  assert.equal(await browser.evaluate(`document.querySelector('${toggle}').getAttribute('aria-expanded')`),'false');
  assert.equal(await browser.evaluate(`[...document.querySelectorAll('[data-lesson]')].some(e=>e.checkVisibility())`),false);
  await browser.call('Page.bringToFront');
  await browser.evaluate(`document.querySelector('${toggle}').focus()`);
  await browser.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r',unmodifiedText:'\r'});
  await browser.call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  await ui(`document.querySelector('${toggle}').getAttribute('aria-expanded')==='true' && document.activeElement.dataset.lesson==='dynamic_array'`);
  assert.ok(await browser.evaluate(`!!document.querySelector('dialog[open]')?.matches(':modal')`),'Hamburger navigation must open a modal popup');
  for (const [key, code, lesson] of [['ArrowDown', 40, 'singly_linked_list'], ['ArrowUp', 38, 'dynamic_array']]) {
    await browser.call('Input.dispatchKeyEvent', {type:'keyDown',key,code:key,windowsVirtualKeyCode:code});
    await browser.call('Input.dispatchKeyEvent', {type:'keyUp',key,code:key,windowsVirtualKeyCode:code});
    assert.equal(await browser.evaluate('document.activeElement.dataset.lesson'), lesson, 'Up/Down must focus the adjacent destination in the mobile list');
  }

  assert.equal(await browser.evaluate(`document.querySelector('dialog[open]').parentElement===document.body`),true,'The popup must escape header clipping and stacking');
  await browser.evaluate(`document.querySelector('button[aria-label*="theme"]').focus()`);
  assert.equal(await browser.evaluate(`!!document.activeElement.closest('dialog[open]')`),true,'Background controls must not take focus while the popup is open');
  assert.equal(await browser.evaluate(`[...document.querySelectorAll('[data-lesson]')].filter(e=>e.checkVisibility()&&e.querySelector('span').checkVisibility()).length`),8);
  await browser.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await browser.call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await ui(`document.querySelector('${toggle}').getAttribute('aria-expanded')==='false' && document.activeElement===document.querySelector('${toggle}')`);
  await click(toggle);
  await ui(`document.activeElement.dataset.lesson==='dynamic_array'`);
  await browser.call('Input.dispatchKeyEvent',{type:'keyDown',key:'End',code:'End',windowsVirtualKeyCode:35});
  await browser.call('Input.dispatchKeyEvent',{type:'keyUp',key:'End',code:'End',windowsVirtualKeyCode:35});
  assert.equal(await browser.evaluate('document.activeElement.dataset.lesson'),'graph');
  await browser.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r',unmodifiedText:'\r'});
  await browser.call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  await ui(`document.querySelector('h1')?.textContent==='Graphs' && document.querySelector('${toggle}').getAttribute('aria-expanded')==='false'`);
  await click(toggle);
  await ui(`document.activeElement.dataset.lesson==='graph'`);
  await browser.call('Input.dispatchMouseEvent',{type:'mousePressed',x:5,y:5,button:'left',clickCount:1});
  await browser.call('Input.dispatchMouseEvent',{type:'mouseReleased',x:5,y:5,button:'left',clickCount:1});
  await ui(`document.querySelector('${toggle}').getAttribute('aria-expanded')==='false'`);
  await browser.call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  const point=await browser.evaluate(`(()=>{const r=document.querySelector('${toggle}').getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2};})()`);
  await browser.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await browser.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await ui(`!!document.querySelector('dialog[open]')`,'A real touch tap must open the popup');
  await click('[aria-label="Close navigation"]');
  await ui(`document.body.style.overflow!=='hidden'`,'Closing must restore background scrolling');
  assert.equal(await browser.evaluate(`document.body.style.overflow==='hidden'`),false,'Closing must restore background scrolling');
  await browser.call('Emulation.setDeviceMetricsOverride',{width:320,height:480,deviceScaleFactor:1,mobile:true});
  await click(toggle);
  await ui(`!!document.querySelector('dialog[open]')?.matches(':modal')`);
  const geometry=await browser.evaluate(`(() => { const menu=document.querySelector('#structure-lessons').getBoundingClientRect(); return {fits:menu.left>=0&&menu.right<=innerWidth&&menu.bottom<=innerHeight,overflow:document.documentElement.scrollWidth>innerWidth,targets:[...document.querySelectorAll('[data-lesson]')].every(e=>e.getBoundingClientRect().height>=44)}; })()`);
  assert.deepEqual(geometry,{fits:true,overflow:false,targets:true});
}));

test('Learning Tools is a normal section and Python toggles from the canvas title bar', { timeout: 60000 }, async () => withApp(async ({ browser, ui, click }) => {
  await click('[aria-label="Open learning tools"]');
  const initial = await browser.evaluate(`(() => {
    const tools = document.querySelector('[data-panel="learning-tools"]');
    const toggle = document.querySelector('[data-action="toggle-code"]');
    return { section: tools.tagName, heading: document.getElementById(tools.getAttribute('aria-labelledby'))?.textContent, modesVisible: [...tools.querySelectorAll('[data-mode]')].every(button => button.checkVisibility()), disclosure: !!tools.querySelector(':scope > summary'), iconOnly: toggle.textContent.trim() === '', inCanvas: !!toggle.closest('[aria-label="Visualization toolbar"]'), inHeader: !!toggle.closest('.app-header'), named: toggle.getAttribute('aria-label') };
  })()`);
  assert.equal(initial.section, 'SECTION', 'Learning Tools must be a normal section');
  assert.equal(initial.heading, 'Learning Tools');
  assert.equal(initial.modesVisible, true);
  assert.equal(initial.disclosure, false);
  assert.equal(initial.iconOnly, true);
  assert.equal(initial.inCanvas, true);
  assert.equal(initial.inHeader, false);
  assert.equal(initial.named, 'Show Python');
  await click('[data-action="toggle-code"]');
  await ui(`!!document.querySelector('[aria-label="Synchronized Python Implementation"]')`);
  assert.equal(await browser.evaluate(`document.querySelector('[data-action="toggle-code"]').getAttribute('aria-expanded')`), 'true');
  await click('[data-action="toggle-code"]');
  await ui(`!document.querySelector('[aria-label="Synchronized Python Implementation"]')`);
  await browser.evaluate(`document.querySelector('[data-action="toggle-code"]').focus()`);
  await browser.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' });
  await browser.call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await ui(`!!document.querySelector('[aria-label="Synchronized Python Implementation"]')`, 'The icon-only toggle must work from the keyboard');
  await click('[data-mode="predict"]');
  assert.equal(await browser.evaluate(`document.querySelector('[data-mode="predict"]').getAttribute('aria-pressed')`), 'true');
}));

test('section and experiment hover movement is smooth, stable, and respects reduced motion', { timeout: 60000 }, async () => withApp(async ({ browser, ui, click }) => {
  await click('[aria-label="Open learning tools"]');
  await browser.evaluate(`document.querySelector('[data-panel="learning-tools"]').scrollIntoView({ block: 'center', behavior: 'instant' })`);
  await browser.call('Page.bringToFront');
  await ui(`!document.querySelector('#learning-panel .workspace-panel-surface').getAnimations().length`);
  await browser.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });
  await wait(350);
  const before = await browser.evaluate(`(() => { const section = document.querySelector('[data-panel="learning-tools"]'); const r = section.getBoundingClientRect(); return { top: r.top, shell: section.closest('.hover-lift')?.getBoundingClientRect().top, x: r.left + r.width / 2, y: Math.max(document.querySelector('header').getBoundingClientRect().bottom + 24, r.top + 25) }; })()`);
  await browser.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: before.x, y: before.y });
  await ui(`document.querySelector('[data-panel="learning-tools"]').closest('.hover-lift').matches(':hover')`);
  await ui(`!document.querySelector('[data-panel="learning-tools"]').parentElement.getAnimations().length`);
  const lifted = await browser.evaluate(`(() => { const section = document.querySelector('[data-panel="learning-tools"]'); return { top: section.getBoundingClientRect().top, shell: section.closest('.hover-lift')?.getBoundingClientRect().top, transition: getComputedStyle(section.parentElement).transitionDuration }; })()`);
  assert.ok(before.top - lifted.top >= 2.5 && before.top - lifted.top <= 3.5, 'The section should visibly lift by about 3 px');
  assert.equal(lifted.shell, before.shell, 'The hover boundary must stay still');
  assert.ok(lifted.transition.split(',').some(value => parseFloat(value) >= 0.25), 'Movement must ease rather than jump');
  const card = await browser.evaluate(`(() => { const e = document.querySelector('[data-experiment]'); e.scrollIntoView({block:'center',behavior:'instant'}); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top }; })()`);
  await browser.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: card.x, y: card.y });
  await wait(400);
  assert.ok(await browser.evaluate(`getComputedStyle(document.querySelector('[data-experiment] .card-arrow')).translate !== 'none'`), 'Experiment arrows should glide on hover');
  await browser.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await wait(100);
  assert.ok(await browser.evaluate(`(() => { const s = document.querySelector('[data-panel="learning-tools"]'); return Math.abs(s.getBoundingClientRect().top - s.closest('.hover-lift').getBoundingClientRect().top) < .1 && getComputedStyle(document.querySelector('[data-experiment] .card-arrow')).translate === 'none'; })()`), 'Reduced motion must remove hover travel');
}));

test('header navigation and modern menus remain accessible and complexity stays concise', { timeout: 90000 }, async () => withApp(async ({ reloadLesson, browser, ui, click }) => {
  assert.equal(await browser.evaluate(`document.querySelectorAll('nav[aria-label="Data Structures"] button[data-lesson]').length`), 8, 'All structures must remain available in header navigation');
  await click('[aria-label="Reset structure"]');
  await click('[data-panel="custom-setup"] > summary');
  await click('[aria-label="Operation"]');
  await ui(`!!document.querySelector('[role="listbox"]')`);
  assert.equal(await browser.evaluate(`document.querySelector('[role="option"][data-value="insert"]').getAttribute('aria-disabled')`), 'true');
  await browser.evaluate(`document.querySelector('[aria-label="Operation"]').focus()`);
  for (const key of ['ArrowDown', 'Escape']) {
    await browser.call('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: key === 'Escape' ? 27 : 40 });
    await browser.call('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key });
  }
  await ui(`document.querySelector('[aria-label="Operation"]').getAttribute('aria-expanded') === 'false'`);
  assert.equal(await browser.evaluate(`document.querySelector('[aria-label="Operation"]').textContent.includes('Set Up')`), true, 'Disabled operations must not be selected');
  await reloadLesson();
  await ui(`!!document.querySelector('[aria-label="Execution step"]')`);
  await click('[aria-label="Operation"]');
  await click('[role="option"][data-value="search"]');
  assert.equal(await browser.evaluate(`document.activeElement.getAttribute('aria-label')`), 'Operation');
  await click('[aria-label="Operation"]');
  await click('h1');
  await ui(`document.querySelector('[aria-label="Operation"]').getAttribute('aria-expanded') === 'false'`);
  await click('[aria-label="Open operations"]');
  await browser.evaluate(`document.querySelector('[aria-label="Operation"]').focus()`);
  for (const [key, code] of [['ArrowDown', 40], ['Home', 36], ['ArrowDown', 40], ['Enter', 13]]) {
    await browser.call('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code });
    await browser.call('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key });
  }
  assert.equal(await browser.evaluate(`document.querySelector('[aria-label="Operation"]').textContent.includes('Insert')`), true, 'Keyboard selection must update the operation');
  assert.equal(await browser.evaluate(`document.querySelector('[aria-label="Algorithm visualization"]').textContent.includes('COMPLETED')`), true, 'Selecting an operation must not submit the form');
  for (const [width, height] of [[390, 1000], [768, 1000], [1440, 1000], [768, 480]]) {
    await browser.call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width === 390 });
    await ui(width < 1100 ? `!!document.querySelector('[aria-label="Open navigation"]')?.checkVisibility()` : `!!document.querySelector('nav [data-lesson]')?.checkVisibility()`);
    if (width < 1100) {
      await click('[aria-label="Open navigation"]');
      await ui(`!!document.querySelector('dialog[open]')?.matches(':modal')`);
    }
    const navigationGeometry = await browser.evaluate(`(() => { const r=document.querySelector('#structure-lessons').getBoundingClientRect(); return {left:r.left,right:r.right,bottom:r.bottom,viewportWidth:innerWidth,viewportHeight:innerHeight,targets:[...document.querySelectorAll('[data-lesson]')].every(button=>button.getBoundingClientRect().height>=44)}; })()`);
    assert.ok(navigationGeometry.left>=0 && navigationGeometry.right<=navigationGeometry.viewportWidth && navigationGeometry.bottom<=navigationGeometry.viewportHeight && navigationGeometry.targets, `Navigation must fit and retain usable targets: ${JSON.stringify(navigationGeometry)}`);
    if (width < 1100) await click('[aria-label="Close navigation"]');
    await click('[aria-label="Operation"]');
    const geometry = await browser.evaluate(`(() => {
      const menu = document.querySelector('[role="listbox"]').getBoundingClientRect();
      return { fits: menu.left >= 0 && menu.right <= innerWidth && menu.top >= 0 && menu.bottom <= innerHeight, overflow: document.documentElement.scrollWidth > innerWidth };
    })()`);
    assert.deepEqual(geometry, { fits: true, overflow: false }, `Menu geometry at ${width}×${height}`);
    await click('[aria-label="Operation"]');
  }
  await browser.call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await click('[data-panel="complexity"] > summary');
  assert.equal(await browser.evaluate(`document.querySelectorAll('[data-complexity-metric]').length`), 2);
  assert.equal(await browser.evaluate(`document.querySelector('[data-panel="analysis-details"]').open`), false);
  assert.equal(await browser.evaluate(`document.querySelector('[data-analysis-notes]').checkVisibility()`), false);
}));

test('simple workspace keeps core actions and the Learning Tools section available', { timeout: 90000 }, async () => withApp(async ({ reloadLesson, browser, ui, click, select, chooseLesson, finish, url }) => {
  const initial = await browser.evaluate(`({
    icon: document.querySelector('link[rel="icon"]')?.getAttribute('href'),
    tools: document.querySelector('section[data-panel="learning-tools"]')?.checkVisibility(),
    predictVisible: document.querySelector('[data-mode="predict"]')?.checkVisibility(),
    playbackVisible: document.querySelector('[aria-label="Execution step"]')?.checkVisibility() ?? false,
    structures: [...document.querySelectorAll('nav[aria-label="Data Structures"] [data-lesson]')].map(button => button.dataset.lesson)
  })`);
  assert.ok(initial.icon, 'The browser tab needs an AlgoFrame favicon');
  assert.equal(initial.tools, false, 'Optional learning tools must not push the canvas down');
  assert.equal(initial.predictVisible, false, 'Learning modes belong in the optional panel');
  assert.equal(initial.playbackVisible, true, 'Automatic setup must expose playback');
  assert.equal(initial.structures.length, 8, 'The compact selector must retain all lessons');
  const asset = await fetch(new URL(initial.icon, url));
  assert.equal(asset.status, 200);
  assert.ok(asset.headers.get('content-type').startsWith('image/svg+xml'), 'The favicon must be served as an image, not the SPA fallback');
  const decoded = await browser.evaluate(`(async () => { const icon = new Image(); icon.src = document.querySelector('link[rel="icon"]').href; await icon.decode(); return icon.naturalWidth > 0 && icon.naturalHeight > 0; })()`);
  assert.equal(decoded, true, 'The favicon must decode as a real image');
  await reloadLesson();
  await ui(`!!document.querySelector('[aria-label="Operation"]:not(:disabled)') && !!document.querySelector('[aria-label="Execution step"]')`);
  await select('[aria-label="Operation"]', 'search');
  await browser.evaluate(`(() => { const input = document.querySelector('[aria-label="Value"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '20'); input.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await click('form[aria-label^=Operation] button[type="submit"]');
  await ui(`!!document.querySelector('[aria-label="Pause playback"]')`);
  await finish();
  assert.ok(await browser.evaluate(`document.querySelector('[data-slot="1"][data-node-value="20"]')?.classList.contains('algo-node-active')`), 'The simplified controls must highlight the matching value at the returned index');
  await click('[aria-label="Open learning tools"]');
  assert.ok(await browser.evaluate(`document.querySelector('[data-mode="predict"]').checkVisibility() && document.querySelector('[data-playback="lines"]').checkVisibility()`), 'Advanced features must remain reachable');
}));

test('buttons and hyperlinks show pointer cursors while disabled controls and text inputs stay distinct', { timeout: 90000 }, async () => withApp(async ({ reloadLesson, browser, ui, click, select, chooseLesson }) => {
  await browser.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const checkCursors = async () => {
    const failures = await browser.evaluate(`(() => {
      const controls = [...document.querySelectorAll('button, a[href], select, input[type="button"], input[type="submit"], input[type="reset"], [role="button"], [role="link"], summary')];
      return controls.filter(element => element.getClientRects().length).flatMap(element => {
        const disabled = element.matches(':disabled') || element.getAttribute('aria-disabled') === 'true';
        const cursor = getComputedStyle(element).cursor;
        return cursor === (disabled ? 'not-allowed' : 'pointer') ? [] : [{ label: element.getAttribute('aria-label') || element.textContent.trim().slice(0, 60), disabled, cursor }];
      });
    })()`);
    assert.deepEqual(failures, [], 'Interactive controls must advertise their actual enabled state');
    assert.notEqual(await browser.evaluate(`getComputedStyle(document.querySelector('h1')).cursor`), 'pointer', 'Headings must retain their normal cursor');
  };
  await checkCursors();
  await click('[data-mode="explore"]');
  await reloadLesson();
  await ui(`!!document.querySelector('[aria-label=\"Operation\"]:not(:disabled)')`);
  await click('[data-action="toggle-code"]');
  await click('[data-node-id="1"]');
  await checkCursors();
  assert.notEqual(await browser.evaluate(`getComputedStyle(document.querySelector('[aria-label="Value"]')).cursor`), 'pointer', 'Number inputs must retain their editing cursor');
  for (const width of [390, 768, 1440]) {
    await browser.call('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width === 390 });
    for (const dark of [false, true]) {
      if (await browser.evaluate(`document.documentElement.classList.contains('dark')`) !== dark) await click('button[aria-label*="theme"]');
      await checkCursors();
      assert.equal(await browser.evaluate(`getComputedStyle(document.querySelector('a[href] span')).cursor`), 'pointer', 'Nested link content must inherit the pointer');
    }
  }
  await click('[data-mode="predict"]');
  await click('form[aria-label^=Operation] button[type="submit"]');
  await ui(`!!document.querySelector('[aria-label="Prediction challenge"]')`);
  await checkCursors();
  await click('[data-answer="correct"]');
  await ui(`document.querySelector('[data-answer="correct"]').disabled`);
  await checkCursors();
}));

test('one-click example, guided playback, line mode and canvas editing share real state', { timeout: 60000 }, async () => withApp(async ({ reloadLesson, browser, ui, click, select, chooseLesson, input, finish }) => {
  assert.equal(await browser.evaluate(`!!document.querySelector('[data-action="start-empty"]')`), true, 'The empty-start action must remain available alongside the automatic example');
  assert.equal(await browser.evaluate(`!!document.querySelector('[aria-label="Synchronized Python Implementation"]')`), false, 'Code should be optional on first entry');
  await reloadLesson();
  await ui(`!!document.querySelector('[aria-label=\"Operation\"]:not(:disabled)')`);
  await select('[aria-label="Operation"]', 'insert');
  await click('form[aria-label^=Operation] button[type="submit"]');
  await ui(`!!document.querySelector('[aria-label="Pause playback"]')`, 'Learn should automatically play instead of jumping to the result');
  await click('[aria-label="Pause playback"]');
  const conceptMax = await browser.evaluate(`Number(document.querySelector('[aria-label="Execution step"]').max)`);
  await click('[data-playback="lines"]');
  assert.ok(await browser.evaluate(`Number(document.querySelector('[aria-label="Execution step"]').max)`) > conceptMax, 'Concept mode should omit housekeeping lines');
  await click('[data-action="toggle-code"]');
  const steps = await browser.evaluate(`(async () => {
    const response = await fetch('/api/simulate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ structure: 'dynamic_array', operation: 'insert', values: [10,20,30,40], capacity: 6, insertIndex: 0, insertValue: 25 }) });
    const trace = await response.json();
    return { copy: trace.steps.find(step => trace.python_code.split('\\n')[step.python_line - 1].includes('data[i] = data[i - 1]')).step_index,
      firstChangeLine: trace.steps.find(step => step.variables?.i === 4).python_line };
  })()`);
  await input('[aria-label="Execution step"]', 2);
  await click('[data-playback="concepts"]');
  await click('[aria-label="Next step"]');
  assert.equal(await browser.evaluate(`Number(document.querySelector('[aria-current="step"]').dataset.line)`), steps.firstChangeLine, 'Switching to key steps must not skip the next visible change');
  await click('[data-playback="lines"]');
  await input('[aria-label="Execution step"]', steps.copy);
  await ui(`!!document.querySelector('[data-transfer="element-copy"]')`, 'A real array shift should animate between its source and destination slots');
  const fromX = await browser.evaluate(`document.querySelector('[data-transfer="element-copy"]').getBoundingClientRect().left`);
  await wait(250);
  assert.ok(await browser.evaluate(`document.querySelector('[data-transfer="element-copy"]').getBoundingClientRect().left`) > fromX, 'The value should travel right during insertion');
  await finish();
  assert.ok(await browser.evaluate(`document.querySelector('.algo-dot-grid').getAttribute('aria-label').endsWith(' ' + document.querySelector('[aria-current="step"]').dataset.line)`));
  await click('[data-mode="explore"]');
  await click('[data-node-id="1"]');
  await input('[aria-label="Edit selected value"]', 88);
  await click('[data-action="save-value"]');
  await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED') && !!document.querySelector('[data-node-value="88"]')`, 'Canvas editing must update engine state');
  await click('[aria-label="Insert at index 2"]');
  assert.equal(await browser.evaluate(`document.querySelector('[aria-label="Position (Index)"]').value`), '2');
  await input('[aria-label="Value"]', 77);
  await click('form[aria-label^=Operation] button[type="submit"]');
  await ui(`!!document.querySelector('[data-node-value="77"]') && !!document.querySelector('[data-node-value="88"]')`, 'Direct insertion must preserve the edited value');
}));

test('prediction retries, lesson reset, edge experiments and graph connections', { timeout: 60000 }, async () => withApp(async ({ reloadLesson, browser, ui, click, select, chooseLesson }) => {
  await reloadLesson();
  await ui(`!!document.querySelector('[aria-label=\"Operation\"]:not(:disabled)')`);
  await click('[data-mode="predict"]');
  await select('[aria-label="Operation"]', 'insert');
  await click('form[aria-label^=Operation] button[type="submit"]');
  await ui(`!!document.querySelector('[aria-label="Prediction challenge"]')`);
  const step = await browser.evaluate(`document.querySelector('[aria-label="Execution step"]').value`);
  assert.equal(await browser.evaluate(`document.querySelector('[aria-label="Execution step"]').disabled`), true, 'Challenge playback should remain locked');
  await browser.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
  await browser.call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
  await wait(1300);
  assert.equal(await browser.evaluate(`document.querySelector('[aria-label="Execution step"]').value`), step, 'Prediction must pause before revealing the result');
  await click('[data-answer="wrong"]');
  await ui(`document.querySelector('[role="status"]').textContent.includes('Try again')`);
  await click('[data-answer="correct"]');
  await ui(`document.querySelector('[aria-label="Prediction challenge"]').textContent.includes('Exactly')`);
  await click('[data-action="reveal-prediction"]');
  await ui(`!!document.querySelector('[aria-label="Pause playback"]')`);
  await click('[data-mode="explore"]');
  await click('[data-experiment="growth"]');
  await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED') && document.querySelectorAll('[data-slot]').length === 8`, 'Full-array experiment must actually grow capacity');
  await chooseLesson('graph');
  await ui(`!!document.querySelector('[data-action="start-empty"]') && !document.querySelector('form[aria-label^=Operation] fieldset').disabled`);
  await click('[aria-label="Operation"]');
  assert.equal(await browser.evaluate(`document.querySelector('[role="option"][data-value="bfs"]').getAttribute('aria-disabled')`), 'false');
  await click('[aria-label="Operation"]');
  assert.equal(await browser.evaluate(`!!document.querySelector('[aria-label="Prediction challenge"]')`), false, 'Stale prediction must not survive lesson switch');
  await reloadLesson();
  await ui(`!!document.querySelector('[data-vertex="3"]') && !!document.querySelector('[aria-label=\"Operation\"]:not(:disabled)')`);
  await click('[data-vertex="3"]');
  await click('[data-vertex="4"]');
  await click('[data-action="connect-vertices"]');
  await ui(`!!document.querySelector('[data-edge="g:3:4"]')`, 'Clicking two graph endpoints should create a real undirected edge');
  await click('[data-experiment="disconnected"]');
  await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED') && document.querySelector('[data-vertex="4"]')?.parentElement.textContent.includes('VERTEX') && !document.querySelector('[data-edge="g:3:4"]')`, 'Disconnected traversal must leave an isolated vertex unvisited');
}));

test('real array/list comparison and responsive reduced-motion layouts', { timeout: 60000 }, async () => withApp(async ({ browser, ui, click, select, chooseLesson }) => {
  await click('[data-action="open-comparison"]');
  await click('[data-action="run-comparison"]');
  await ui(`document.querySelector('[aria-label="Insertion comparison"]')?.textContent.includes('Same result')`, 'Comparison must run both Python traces');
  assert.ok(await browser.evaluate(`document.querySelector('[data-comparison="dynamic_array"]').textContent.includes('4 element moves')`));
  assert.ok(await browser.evaluate(`document.querySelector('[data-comparison="singly_linked_list"]').textContent.includes('0 element moves')`));
  await browser.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  for (const width of [390, 768, 1440]) {
    await browser.call('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width === 390 });
    for (const dark of [false, true]) {
      if (await browser.evaluate(`document.documentElement.classList.contains('dark')`) !== dark) await click('button[aria-label*="theme"]');
      await wait(120);
      assert.ok(await browser.evaluate(`document.documentElement.scrollWidth <= innerWidth`), `Page overflow at ${width}px, dark=${dark}`);
      assert.ok(await browser.evaluate(`getComputedStyle(document.querySelector('button')).animationName === 'none'`), 'Reduced motion should disable decorative animations');
    }
  }
}));
