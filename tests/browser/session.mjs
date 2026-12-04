import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { openBrowser, wait } from './browser.mjs';

export async function withApp(run) {
  const probe = createServer();
  await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const command = process.platform === 'win32' ? ['cmd.exe', ['/d', '/c', 'npm', 'run', 'dev']] : ['npm', ['run', 'dev']];
  const server = spawn(...command, { cwd: fileURLToPath(new URL('../../', import.meta.url)),
    env: { ...process.env, PORT: String(port) }, windowsHide: true, stdio: 'ignore', detached: process.platform !== 'win32' });
  const until = async (expression, message = 'Expected UI state did not appear') => {
    for (let i = 0; i < 180; i++) {
      if (await expression()) return;
      await wait(50);
    }
    assert.fail(message);
  };
  let browser;
  try {
    await until(async () => { try { return (await fetch(`http://127.0.0.1:${port}/api/health`)).ok; } catch { return false; } }, 'Server did not start');
    browser = await openBrowser();
    await browser.call('Page.navigate', { url: `http://127.0.0.1:${port}` });
    const ui = async (expression, message) => until(() => browser.evaluate(`Boolean(${expression})`), message);
    try {
      await ui(`!!document.querySelector('[aria-label="Algorithm visualization"]')`, 'Initial canvas did not load');
    } catch (error) {
      const state = await browser.evaluate(`JSON.stringify({ ready: document.readyState, rootChildren: document.querySelector('#root')?.childElementCount, alert: document.querySelector('[role="alert"]')?.textContent, resources: performance.getEntriesByType('resource').slice(-8).map(entry => ({ path: new URL(entry.name).pathname, end: Math.round(entry.responseEnd) })) })`);
      error.message += ` (${state})`;
      throw error;
    }
    const reveal = async selector => {
      await ui(`!!document.querySelector(${JSON.stringify(selector)})`, `Control missing: ${selector}`);
      // Follow the same panel-open/close route a user takes; never operate inert content.
      await browser.evaluate(`(() => {
        const target=document.querySelector(${JSON.stringify(selector)});
        const current=document.querySelector('.workspace-dialog[open]');
        if(current&&!current.contains(target)) current.querySelector('button[aria-label^="Close "]').click();
      })()`);
      await ui(`!document.querySelector('.workspace-dialog[open]')||document.querySelector('.workspace-dialog[open]').contains(document.querySelector(${JSON.stringify(selector)}))`);
      const panel = await browser.evaluate(`document.querySelector(${JSON.stringify(selector)}).closest('.workspace-dialog')?.id ?? null`);
      if (panel) {
        const expanded = await browser.evaluate(`document.querySelector('[aria-controls="' + ${JSON.stringify(panel)} + '"]').getAttribute('aria-expanded')==='true'`);
        if (!expanded) {
          await ui(`!document.getElementById(${JSON.stringify(panel)}).open`);
          await browser.evaluate(`document.querySelector('[aria-controls="' + ${JSON.stringify(panel)} + '"]').click()`);
        }
        await ui(`document.getElementById(${JSON.stringify(panel)}).open`);
      }
      await ui(`!!document.querySelector(${JSON.stringify(selector)})`);
      await browser.evaluate(`(() => {
        const element = document.querySelector(${JSON.stringify(selector)});
        let parent = element.parentElement;
        if (element.tagName === 'SUMMARY' && parent?.tagName === 'DETAILS') parent = parent.parentElement;
        const ancestors = [];
        for (let detail = parent?.closest('details'); detail; detail = detail.parentElement?.closest('details')) ancestors.unshift(detail);
        for (const detail of ancestors) if (!detail.open) detail.querySelector(':scope > summary').click();
      })()`);
    };
    const click = async selector => {
      await reveal(selector);
      await ui(`!document.querySelector(${JSON.stringify(selector)}).matches(':disabled')`, `Control unavailable: ${selector}`);
      return browser.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
    };
    const select = async (selector, value) => {
      await reveal(selector);
      await ui(`!document.querySelector(${JSON.stringify(selector)}).matches(':disabled')`, `Selector unavailable: ${selector}`);
      if (await browser.evaluate(`document.querySelector(${JSON.stringify(selector)}).getAttribute('role') === 'combobox'`)) {
        await click(selector);
        await ui(`document.querySelector(${JSON.stringify(selector)}).getAttribute('aria-expanded')==='true'`);
        const menuId = await browser.evaluate(`document.querySelector(${JSON.stringify(selector)}).getAttribute('aria-controls')`);
        await click(`[id="${menuId}"] [role="option"][data-value="${value}"]:not([aria-disabled="true"])`);
        return;
      }
      await browser.evaluate(`(() => {
        const element = document.querySelector(${JSON.stringify(selector)});
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(element, ${JSON.stringify(value)});
        element.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);
    };
    const input = async (selector, value) => {
      await reveal(selector);
      return browser.evaluate(`(() => {
      const element = document.querySelector(${JSON.stringify(selector)});
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(element, ${JSON.stringify(String(value))});
      element.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    };
    const finish = async () => {
      await ui(`!!document.querySelector('[aria-label="Execution step"]:not(:disabled)')`);
      await ui(`!document.querySelector('.workspace-dialog[open]')`);
      await browser.evaluate(`(() => { const slider = document.querySelector('[aria-label="Execution step"]'); slider.focus(); })()`);
      await browser.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'End', code: 'End', windowsVirtualKeyCode: 35 });
      await browser.call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'End', code: 'End', windowsVirtualKeyCode: 35 });
      await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')`, 'Trace did not finish');
    };
    const chooseLesson = async value => {
      if (await browser.evaluate(`!document.querySelector('[data-lesson="${value}"]')?.checkVisibility()`)) await click('[aria-label="Open navigation"]');
      return click(`[data-lesson="${value}"]`);
    };
    const reloadLesson = async () => {
      const current = await browser.evaluate(`document.querySelector('[data-lesson][aria-current]').dataset.lesson`);
      await chooseLesson(current);
      await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')&&!document.querySelector('form[aria-label^=Operation] fieldset').disabled`);
    };
    await run({ browser, ui, click, select, chooseLesson, reloadLesson, input, finish, url: `http://127.0.0.1:${port}` });
    assert.deepEqual(browser.errors, [], 'Unexpected browser runtime exceptions');
  } finally {
    if (browser) await browser.close();
    if (server.exitCode === null) {
      if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(server.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
      else process.kill(-server.pid, 'SIGTERM');
    }
  }
}
