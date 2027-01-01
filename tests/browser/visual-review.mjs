import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { withApp } from './session.mjs';
import { wait } from './browser.mjs';

const luminance = color => {
  const values = color.match(/[\d.]+/g).slice(0, 3).map(value => Number(value) / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return values[0] * .2126 + values[1] * .7152 + values[2] * .0722;
};
const contrast = (first, second) => {
  const a = luminance(first), b = luminance(second);
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
};

// Manual visual evidence helper; output stays in the ignored local review folder.
await withApp(async ({ reloadLesson, browser, ui, click, select, chooseLesson }) => {
  mkdirSync('.local/ui-review', { recursive: true });
  await click('[data-mode="explore"]');
  await reloadLesson();
  await ui(`!!document.querySelector('[aria-label=\"Operation\"]:not(:disabled)')`);
  const report = [];
  const controls = [];
  for (const width of [390, 768, 1440]) {
    await browser.call('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width === 390 });
    for (const dark of [false, true]) {
      if (await browser.evaluate(`document.documentElement.classList.contains('dark')`) !== dark) await click('button[aria-label*="theme"]');
      await ui(`!document.documentElement.hasAttribute('data-theme-transition')`);
      await browser.evaluate('window.scrollTo(0, 0)');
      for (const active of [false, true]) {
        if (await browser.evaluate(`document.querySelector('[data-action="toggle-code"]').getAttribute('aria-pressed') === 'true'`) !== active) await click('[data-action="toggle-code"]');
        await wait(250);
        const state = await browser.evaluate(`(() => {
          const button = document.querySelector('[data-action="toggle-code"]'), style = getComputedStyle(button), rect = button.getBoundingClientRect();
          return { color: style.color, fill: style.backgroundColor, border: style.borderTopColor, borderWidth: parseFloat(style.borderTopWidth), width: rect.width, height: rect.height,
            icon: parseFloat(getComputedStyle(button.querySelector('svg')).width), navigation: parseFloat(getComputedStyle(document.querySelector('[data-lesson] svg')).width), overflow: document.documentElement.scrollWidth > innerWidth };
        })()`);
        const iconContrast = contrast(state.color, state.fill), borderContrast = contrast(state.border, state.fill);
        assert.ok(state.width >= 44 && state.height >= 44 && state.icon === 24 && state.navigation === (width < 1100 ? 28 : 24) && state.borderWidth >= 1 && !state.overflow);
        assert.ok(iconContrast >= 3, 'Python icon must contrast against its actual button fill');
        if (!active) assert.ok(borderContrast >= 3, 'Inactive Python button boundary must be visible against its fill');
        controls.push({ width, dark, active, ...state, iconContrast, borderContrast });
        const shot = await browser.call('Page.captureScreenshot', { format: 'png' });
        writeFileSync(`.local/ui-review/icon-controls-${width}-${dark ? 'dark' : 'light'}-${active ? 'active' : 'idle'}.png`, Buffer.from(shot.data, 'base64'));
      }
      await click('[data-action="toggle-code"]');
      await click('[aria-label="Operation"]');
      await wait(300);
      const menu = await browser.call('Page.captureScreenshot', { format: 'png' });
      writeFileSync(`.local/ui-review/menu-${width}-${dark ? 'dark' : 'light'}.png`, Buffer.from(menu.data, 'base64'));
      await click('[aria-label="Operation"]');
      await click('[data-panel="complexity"] > summary');
      await browser.evaluate(`document.querySelector('[data-panel="complexity"]').scrollIntoView({ block: 'center' })`);
      await wait(300);
      const analysis = await browser.call('Page.captureScreenshot', { format: 'png' });
      writeFileSync(`.local/ui-review/complexity-${width}-${dark ? 'dark' : 'light'}.png`, Buffer.from(analysis.data, 'base64'));
      await click('[data-panel="complexity"] > summary');
      await browser.evaluate('window.scrollTo(0, 0)');
      if (width < 1100) {
        await click('[aria-label="Open navigation"]');
        await wait(250);
        const navigation = await browser.call('Page.captureScreenshot', { format: 'png' });
        writeFileSync(`.local/ui-review/navigation-${width}-${dark ? 'dark' : 'light'}.png`, Buffer.from(navigation.data, 'base64'));
        await click('[aria-label="Close navigation"]');
      }
      if (width === 1440) {
        await browser.evaluate(`document.querySelector('[data-panel="learning-tools"]').scrollIntoView({ block: 'center', behavior: 'instant' })`);
        await browser.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });
        await wait(350);
        const idle = await browser.call('Page.captureScreenshot', { format: 'png' });
        writeFileSync(`.local/ui-review/tools-idle-${dark ? 'dark' : 'light'}.png`, Buffer.from(idle.data, 'base64'));
        const point = await browser.evaluate(`(() => { const r = document.querySelector('#learning-tools-title').getBoundingClientRect(); return { x: r.left + 20, y: r.top + 20 }; })()`);
        await browser.call('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
        await wait(400);
        const hover = await browser.call('Page.captureScreenshot', { format: 'png' });
        writeFileSync(`.local/ui-review/tools-hover-${dark ? 'dark' : 'light'}.png`, Buffer.from(hover.data, 'base64'));
        await browser.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });
      }
    }
  }
  for (const width of [390, 768, 1440]) {
    await browser.call('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width === 390 });
    for (const dark of [false, true]) {
      if (await browser.evaluate(`document.documentElement.classList.contains('dark')`) !== dark) await click('button[aria-label*="theme"]');
      await ui(`!document.documentElement.hasAttribute('data-theme-transition')`);
      for (const lesson of ['dynamic_array', 'singly_linked_list', 'doubly_linked_list', 'stack', 'queue', 'binary_tree', 'hash_table', 'graph']) {
        await chooseLesson(lesson);
        await reloadLesson();
        await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED') && !document.querySelector('form[aria-label^=Operation] fieldset').disabled`);
        await browser.evaluate('window.scrollTo(0, 0)');
        await wait(400);
        const overflow = await browser.evaluate(`({ page: document.documentElement.scrollWidth, viewport: innerWidth, canvas: document.querySelector('.algo-dot-grid').scrollWidth })`);
        assert.ok(overflow.page <= width, `${lesson} page overflow at ${width}px`);
        assert.ok(await browser.evaluate(`(() => {
          const button = document.querySelector('[data-action="toggle-code"]');
          const bar = button.closest('[aria-label="Visualization toolbar"]');
          const b = button.getBoundingClientRect(), r = bar.getBoundingClientRect();
          return !button.textContent.trim() && b.width >= 44 && b.height >= 44 && b.right <= r.right && r.right - b.right <= 24 && b.top >= r.top && b.bottom <= r.bottom;
        })()`), `${lesson}: icon-only Python toggle must fit the right corner of the canvas bar`);
        const screenshot = await browser.call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
        const file = `.local/ui-review/${lesson}-${width}-${dark ? 'dark' : 'light'}.png`;
        writeFileSync(file, Buffer.from(screenshot.data, 'base64'));
        report.push({ lesson, width, dark, overflow, screenshot: file });
      }
    }
    console.log(`Reviewed ${width}px in both themes.`);
  }
  await browser.call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await chooseLesson('dynamic_array');
  await reloadLesson();
  await ui(`!!document.querySelector('[aria-label=\"Operation\"]:not(:disabled)')`);
  await click('[data-action="toggle-code"]');
  await click('[data-mode="predict"]');
  await click('form[aria-label^=Operation] button[type="submit"]');
  await ui(`!!document.querySelector('[aria-label="Prediction challenge"]')`);
  await browser.evaluate('window.scrollTo(0, 0)');
  await wait(400);
  const prediction = await browser.call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  writeFileSync('.local/ui-review/prediction-python.png', Buffer.from(prediction.data, 'base64'));
  await browser.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  await browser.call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  assert.ok(await browser.evaluate(`document.activeElement.hasAttribute('data-answer')`), 'Tab should move from the challenge heading to its answer controls');
  const focusOutline = await browser.evaluate(`getComputedStyle(document.activeElement).outlineStyle`);
  assert.equal(focusOutline, 'solid', 'Keyboard focus must remain visible');
  const ax = await browser.call('Accessibility.getFullAXTree');
  assert.equal(ax.nodes.filter(node => !node.ignored && node.role?.value === 'button' && !node.name?.value?.trim()).length, 0, 'Visible buttons must have accessible names');
  for (const width of [390, 1440]) {
    await browser.call('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width === 390 });
    await wait(150);
    assert.ok(await browser.evaluate(`(() => { const canvas = document.querySelector('[aria-label="Algorithm visualization"]').getBoundingClientRect(); const code = document.querySelector('[aria-label="Synchronized Python Implementation"]').getBoundingClientRect(); return ${width} < 1024 ? code.top >= canvas.bottom : code.left >= canvas.right; })()`), 'Python must stack on phones and stay beside the desktop canvas');
  }
  await browser.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  report.push({ focusOutline, unnamedButtons: 0, codePlacement: 'phone below / desktop beside', reducedMotion: await browser.evaluate(`matchMedia('(prefers-reduced-motion: reduce)').matches`), browser: await browser.call('Browser.getVersion') });
  writeFileSync('.local/ui-review/report.json', JSON.stringify(report, null, 2));
  writeFileSync('.local/ui-review/icon-controls.json', JSON.stringify(controls, null, 2));
  console.log(`Saved ${report.length - 1} responsive screenshots plus prediction/code view; page overflow checks passed.`);
});
