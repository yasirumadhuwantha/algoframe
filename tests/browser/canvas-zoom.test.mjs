import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './session.mjs';

test('ctrl+wheel zooms canvas instead of page while keeping canvas frame width and height fixed', { timeout: 90000 }, async () => withApp(async ({ browser, ui, chooseLesson }) => {
  await chooseLesson('dynamic_array');
  await ui(`document.querySelector('[aria-label="Algorithm visualization"]')?.textContent.includes('COMPLETED')`);

  const before = await browser.evaluate(`(() => {
    const stage = document.querySelector('[data-canvas-stage]');
    const r = stage.getBoundingClientRect();
    return {
      width: r.width,
      height: r.height,
      zoom: Number(stage.dataset.zoom),
      dpr: window.devicePixelRatio,
      scrollY: window.scrollY
    };
  })()`);

  assert.equal(before.zoom, 1);
  assert.ok(before.height >= 480, `Expected enough canvas height (>=480), got ${before.height}`);

  // Dispatch Ctrl + MouseWheel inside the canvas to zoom in
  const center = await browser.evaluate(`(() => {
    const r = document.querySelector('[data-canvas-stage]').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);

  await browser.call('Input.dispatchMouseEvent', {
    type: 'mouseWheel',
    x: center.x,
    y: center.y,
    deltaX: 0,
    deltaY: -120,
    modifiers: 2 // Ctrl
  });

  await ui(`Number(document.querySelector('[data-canvas-stage]').dataset.zoom) > 1.05`, 'Ctrl+wheel up inside canvas must zoom in the canvas');

  const zoomedIn = await browser.evaluate(`(() => {
    const stage = document.querySelector('[data-canvas-stage]');
    const r = stage.getBoundingClientRect();
    return {
      width: r.width,
      height: r.height,
      zoom: Number(stage.dataset.zoom),
      dpr: window.devicePixelRatio,
      scrollY: window.scrollY
    };
  })()`);

  assert.equal(zoomedIn.dpr, before.dpr, 'Website zoom (devicePixelRatio) must not change');
  assert.ok(Math.abs(zoomedIn.width - before.width) < 1, `Canvas frame width changed from ${before.width} to ${zoomedIn.width}`);
  assert.ok(Math.abs(zoomedIn.height - before.height) < 1, `Canvas frame height changed from ${before.height} to ${zoomedIn.height}`);

  // Dispatch Ctrl + MouseWheel down to zoom out
  await browser.call('Input.dispatchMouseEvent', {
    type: 'mouseWheel',
    x: center.x,
    y: center.y,
    deltaX: 0,
    deltaY: 240,
    modifiers: 2 // Ctrl
  });

  await ui(`Number(document.querySelector('[data-canvas-stage]').dataset.zoom) < 1`, 'Ctrl+wheel down inside canvas must zoom out the canvas');

  const zoomedOut = await browser.evaluate(`(() => {
    const stage = document.querySelector('[data-canvas-stage]');
    const r = stage.getBoundingClientRect();
    return { width: r.width, height: r.height, zoom: Number(stage.dataset.zoom) };
  })()`);

  assert.ok(Math.abs(zoomedOut.width - before.width) < 1, `Canvas frame width changed on zoom out from ${before.width} to ${zoomedOut.width}`);
  assert.ok(Math.abs(zoomedOut.height - before.height) < 1, `Canvas frame height changed on zoom out from ${before.height} to ${zoomedOut.height}`);
}));
