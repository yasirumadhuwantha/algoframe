import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { openBrowser, wait } from './browser.mjs';
import { withApp } from './session.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';

test('dark theme expands from the button and contracts back, with pointer and motion fallbacks', { timeout: 60000 }, async () => withApp(async ({ browser, ui, click }) => {
  await browser.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  assert.equal(await browser.evaluate(`typeof document.startViewTransition`), 'function', 'This regression requires real browser View Transitions');
  await browser.evaluate(`(() => {
    const animate = Element.prototype.animate;
    window.themeAnimations = [];
    Element.prototype.animate = function(keyframes, options) {
      const animation = animate.call(this, keyframes, options);
      if (options?.pseudoElement?.includes('view-transition')) {
        animation.pause(); animation.currentTime = 250;
        window.themeAnimations.push({ animation, options });
      }
      return animation;
    };
  })()`);
  mkdirSync('.local/ui-review/theme-reverse', { recursive: true });
  let count = 0;
  for (const width of [390, 768, 1440]) {
    await browser.call('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width === 390 });
    await ui(width < 1100 ? `!!document.querySelector('[aria-label="Open navigation"]')?.checkVisibility()` : `!!document.querySelector('nav [data-lesson]')?.checkVisibility()`);
    for (const enteringDark of [true, false]) {
      if (width === 768 && enteringDark) {
        await browser.call('Page.bringToFront');
        await browser.evaluate(`document.querySelector('button[aria-label*="theme"]').focus()`);
        await browser.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' });
        await browser.call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      } else await click('button[aria-label*="theme"]');
      count++;
      await ui(`window.themeAnimations.length === ${count}`, `Theme change did not create a real circular animation at ${width}px (${enteringDark ? 'dark' : 'light'})`);
      const state = await browser.evaluate(`(() => {
        const { animation, options } = window.themeAnimations.at(-1);
        const frames = animation.effect.getKeyframes();
        const button = document.querySelector('button[aria-label*="theme"]').getBoundingClientRect();
        return { pseudo: options.pseudoElement, start: frames[0].clipPath, end: frames.at(-1).clipPath,
          oldLayer: Number(getComputedStyle(document.documentElement, '::view-transition-old(root)').zIndex),
          newLayer: Number(getComputedStyle(document.documentElement, '::view-transition-new(root)').zIndex),
          dark: document.documentElement.classList.contains('dark'), cursor: getComputedStyle(document.querySelector('button[aria-label*="theme"]')).cursor,
          buttonX: button.left + button.width / 2, buttonY: button.top + button.height / 2, width: innerWidth, height: innerHeight };
      })()`);
      assert.equal(state.dark, enteringDark);
      assert.equal(state.pseudo, enteringDark ? '::view-transition-new(root)' : '::view-transition-old(root)', 'Light should reveal beneath the contracting old dark snapshot');
      const circle = value => value.match(/^circle\(([\d.]+)px at ([\d.]+)px ([\d.]+)px\)$/).slice(1).map(Number);
      const start = circle(state.start), end = circle(state.end);
      assert.equal(enteringDark ? start[0] : end[0], 0, 'The dark circle must start or finish at the button');
      const full = enteringDark ? end : start;
      assert.ok(full[0] >= Math.hypot(full[1], state.height - full[2]), 'The full circle must reach the bottom-left corner');
      assert.ok(Math.abs(full[1] - state.buttonX) < 1 && Math.abs(full[2] - state.buttonY) < 1, `Circle origin must remain at the theme button: ${JSON.stringify({width,full,buttonX:state.buttonX,buttonY:state.buttonY})}`);
      assert.ok(enteringDark ? state.newLayer > state.oldLayer : state.oldLayer > state.newLayer, 'The dark snapshot must be above the light snapshot in both directions');
      assert.equal(state.cursor, 'pointer', 'Theme button should show a pointer cursor');
      const shot = await browser.call('Page.captureScreenshot', { format: 'png' });
      writeFileSync(`.local/ui-review/theme-reverse/${width}-${enteringDark ? 'expand' : 'contract'}.png`, Buffer.from(shot.data, 'base64'));
      await browser.evaluate(`window.themeAnimations.at(-1).animation.finish()`);
      await ui(`!document.documentElement.hasAttribute('data-theme-transition')`, 'Temporary snapshot layering must be cleared');
    }
  }
  // Replacing a paused transition must not let its cleanup overwrite the next one.
  await click('button[aria-label*="theme"]');
  count++;
  await ui(`window.themeAnimations.length === ${count} && document.documentElement.classList.contains('dark')`);
  await click('button[aria-label*="theme"]');
  count++;
  await ui(`window.themeAnimations.length === ${count} && !document.documentElement.classList.contains('dark')`);
  await browser.evaluate(`window.themeAnimations.at(-1).animation.finish()`);
  await ui(`!document.documentElement.hasAttribute('data-theme-transition')`);
  await browser.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await click('button[aria-label*="theme"]');
  await ui(`document.documentElement.classList.contains('dark')`);
  assert.equal(await browser.evaluate('window.themeAnimations.length'), count, 'Reduced motion must not animate');
  await browser.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await browser.evaluate(`document.startViewTransition = undefined`);
  await click('button[aria-label*="theme"]');
  await ui(`!document.documentElement.classList.contains('dark')`);
  assert.equal(await browser.evaluate('window.themeAnimations.length'), count, 'Unsupported browsers must still toggle without animation');
}));

test('theme switch button triggers circular wave view transition and toggles dark mode', { timeout: 60000 }, async () => {
  const probe = createServer();
  await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const command = process.platform === 'win32' ? ['cmd.exe', ['/d', '/c', 'npm', 'run', 'dev']] : ['npm', ['run', 'dev']];
  const server = spawn(...command, {
    cwd: fileURLToPath(new URL('../../', import.meta.url)),
    env: { ...process.env, PORT: String(port) },
    windowsHide: true,
    stdio: 'ignore',
    detached: process.platform !== 'win32'
  });

  let browser;
  const until = async (predicate, message) => {
    for (let i = 0; i < 100; i++) {
      if (await predicate()) return;
      await wait(50);
    }
    assert.fail(message);
  };

  try {
    await until(async () => {
      try { return (await fetch(`http://127.0.0.1:${port}/api/health`)).ok; } catch { return false; }
    }, 'Server did not start');

    browser = await openBrowser();
    await browser.call('Page.navigate', { url: `http://127.0.0.1:${port}` });
    const ready = () => until(() => browser.evaluate(`!!document.querySelector('[aria-label="Algorithm visualization"]') && document.querySelector('[aria-label="Algorithm visualization"]').textContent.includes('COMPLETED')`), 'The predefined example did not finish setup');
    await ready();

    const initialDark = await browser.evaluate(`document.documentElement.classList.contains('dark')`);
    assert.equal(initialDark, false, 'Initial theme should be light');

    // Click the theme button to switch to dark mode
    await browser.evaluate(`document.querySelector('button[aria-label*="dark theme"]').click()`);
    await until(() => browser.evaluate(`document.documentElement.classList.contains('dark')`), 'Dark class was not added to document element');

    // Verify dark mode class and button label updated
    const darkButtonExists = await browser.evaluate(`!!document.querySelector('button[aria-label*="light theme"]')`);
    assert.equal(darkButtonExists, true, 'Theme button should now have light theme aria-label');

    // Toggle back to light
    await browser.evaluate(`document.querySelector('button[aria-label*="light theme"]').click()`);
    await until(() => browser.evaluate(`!document.documentElement.classList.contains('dark')`), 'Dark class was not removed');
  } finally {
    if (browser) await browser.close();
    if (server.exitCode === null) {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/PID', String(server.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
      } else {
        process.kill(-server.pid, 'SIGTERM');
      }
    }
  }
});
