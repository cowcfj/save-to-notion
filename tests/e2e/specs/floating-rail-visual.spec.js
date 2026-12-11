import { test, expect } from '../fixtures.js';

const HOST = '[id^="notion-floating-rail-host-"][data-rail-owner="true"]';
const URL = 'https://example.com/rail-visual';
const COLORS = ['yellow', 'green', 'blue', 'red'];
const IMAGE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320"><rect width="320" height="320" fill="#a93a6a"/><circle cx="200" cy="90" r="120" fill="#eab54c"/><path d="M0 320V40L320 320Z" fill="#287e91"/></svg>')}`;

async function mountRail({ page, context, extensionId: _extensionId }, scheme, background) {
  await page.setViewportSize({ width: 1000, height: 720 });
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'no-preference' });
  await page.route('https://example.com/**', route =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><title>Rail visual fixture</title></head><body><main></main></body></html>',
    })
  );
  await page.goto(URL);
  await page.evaluate(
    ({ background, image }) => {
      document.body.style.cssText = 'margin:0; min-height:100vh; font:16px/1.5 system-ui;';
      document.body.style.background = background === 'dark' ? '#15171c' : '#ffffff';
      if (background === 'image') {
        document.body.style.backgroundImage = `url("${image}")`;
      }
      if (background === 'text') {
        document.querySelector('main').textContent =
          '密集文章內容 Reading notes and highlights. '.repeat(600);
      }
    },
    { background, image: IMAGE }
  );
  const worker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const tabId = await worker.evaluate(async url => {
    await chrome.storage.sync.clear();
    await chrome.storage.local.clear();
    await chrome.storage.sync.set({
      floatingRailEnabled: true,
      floatingRailSize: 'large',
      floatingRailPosition: 'middle',
    });
    const tabs = await chrome.tabs.query({ url });
    await chrome.scripting.executeScript({
      target: { tabId: tabs[0].id },
      files: ['dist/content.bundle.js'],
    });
    return tabs[0].id;
  }, URL);
  const host = page.locator(HOST);
  await expect(host).toBeVisible({ timeout: 15_000 });
  await host.locator('.rail-trigger').hover();
  await expect(host.locator('.rail-trigger')).toHaveAttribute('aria-expanded', 'true');
  return { host, worker, tabId };
}

async function setScene(worker, tabId, scene) {
  await worker.evaluate(
    async ({ tabId, scene }) => {
      await chrome.scripting.executeScript({
        target: { tabId },
        func: scene => {
          const rail = globalThis.HighlighterV2.rail;
          rail.setColor(scene.color || 'yellow');
          if (scene.active) {
            rail.activateHighlighting();
          } else {
            rail.deactivateHighlighting();
          }
          if (scene.error) {
            const tooltip = rail.container.querySelector('.rail-error-tooltip');
            rail._playSaveFailAnimation(
              { saveBtn: rail.elements.saveBtn, errorTooltip: tooltip },
              scene.error
            );
          }
        },
        args: [scene],
      });
    },
    { tabId, scene }
  );
}

async function capture(page, info, name) {
  const path = info.outputPath(`${name}.png`);
  const { width, height } = page.viewportSize();
  await page.screenshot({
    path,
    animations: 'disabled',
    clip: { x: Math.max(0, width - 400), y: 0, width: Math.min(400, width), height },
  });
  await info.attach(name, { path, contentType: 'image/png' });
}

async function expectInViewport(locator, page) {
  const bounds = await locator.boundingBox();
  const viewport = page.viewportSize();
  expect(bounds).not.toBeNull();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.y).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height);
}

// 從 Chromium 實際合成後的像素取樣，涵蓋半透明 Rail 與任意背景。
async function measureControlContrast(page, host, info) {
  const screenshot = await page.screenshot({ animations: 'disabled', scale: 'css' });
  const button = await host.locator('[data-action="highlight"]').boundingBox();
  const dot = await host.locator('.color-indicator').boundingBox();
  // eslint-disable-next-line unicorn/prefer-uint8array-base64 -- CI Node 24 尚未提供 Uint8Array.toBase64。
  const pixels = screenshot.toString('base64');
  const ratios = await page.evaluate(
    async ({ pixels, button, dot }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${pixels}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      const luminance = (x, y) => {
        const rgb = [...ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data].slice(0, 3);
        const linear = rgb.map(value => {
          const s = value / 255;
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
        return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
      };
      const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const midY = button.y + button.height / 2;
      return {
        controlOutside: contrast(luminance(button.x, midY), luminance(button.x - 2, midY)),
        controlInside: contrast(luminance(button.x, midY), luminance(button.x + 3, midY)),
        dot: contrast(
          luminance(dot.x, dot.y + dot.height / 2),
          luminance(dot.x + 4, dot.y + dot.height / 2)
        ),
      };
    },
    { pixels, button, dot }
  );
  await info.attach('composited-contrast', {
    body: JSON.stringify(ratios),
    contentType: 'application/json',
  });
  expect(ratios.controlOutside).toBeGreaterThanOrEqual(3);
  expect(ratios.controlInside).toBeGreaterThanOrEqual(3);
  expect(ratios.dot).toBeGreaterThanOrEqual(3);
}

test('centered palette in 200px viewport keeps toggle clickable', async ({
  page,
  context,
  extensionId,
}) => {
  const { host, worker, tabId } = await mountRail({ page, context, extensionId }, 'light', 'white');
  await page.setViewportSize({ width: 200, height: 500 });
  await worker.evaluate(async tabId => {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        globalThis.HighlighterV2.rail._applyPosition({ top: 130, right: 80 });
      },
    });
  }, tabId);
  await host.locator('.rail-trigger').hover();
  const toggle = host.locator('[data-action="highlight"]');
  await toggle.hover();
  await expectInViewport(host.getByRole('radiogroup'), page);
  await toggle.click({ timeout: 2000 });
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  for (const color of COLORS) {
    await host.locator(`[data-color="${color}"]`).click();
    await expect(host.locator(`[data-color="${color}"]`)).toHaveAttribute('aria-checked', 'true');
  }
});

test('dismissed rail recalculates popovers after resize and reveal', async ({
  page,
  context,
  extensionId,
}) => {
  const { host, worker, tabId } = await mountRail({ page, context, extensionId }, 'light', 'white');
  await worker.evaluate(async tabId => {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: () => globalThis.HighlighterV2.rail.dismiss(),
    });
  }, tabId);
  await expect(host).toBeHidden();
  await page.setViewportSize({ width: 360, height: 500 });
  await worker.evaluate(() => chrome.storage.sync.set({ floatingRailPosition: 'top' }));
  await expect(host).toHaveCSS('--rail-top', '25%');
  await worker.evaluate(async tabId => {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: () => globalThis.HighlighterV2.rail.undismiss(),
    });
  }, tabId);
  await expect(host).toHaveAttribute('data-popover-side', 'left');
  const toggle = host.locator('[data-action="highlight"]');
  await toggle.hover();
  await expectInViewport(host.getByRole('radiogroup'), page);
  await toggle.click({ timeout: 2000 });
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
});

test('long error remains open while crossing gap and scrolling', async ({
  page,
  context,
  extensionId,
}) => {
  const { host, worker, tabId } = await mountRail({ page, context, extensionId }, 'light', 'white');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 360, height: 360 });
  await host.locator('.rail-trigger').hover();
  const save = host.locator('[data-action="save"]');
  await save.hover();
  await setScene(worker, tabId, { error: '無法保存網頁，請檢查網路連線後再試一次。'.repeat(100) });
  const tooltip = host.getByRole('alert');
  const button = await save.boundingBox();
  const box = await tooltip.boundingBox();
  await page.mouse.move((button.x + box.x + box.width) / 2, button.y + button.height / 2);
  await expect(host.locator('.rail-trigger')).toHaveAttribute('aria-expanded', 'true');
  await tooltip.hover();
  await page.mouse.wheel(0, 180);
  await expect.poll(() => tooltip.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  await expect
    .poll(() => tooltip.getAttribute('class'), { timeout: 5000 })
    .not.toContain('visible');
  await expect(tooltip).toHaveCSS('opacity', '1');
  await expect(host.locator('.rail-trigger')).toHaveAttribute('aria-expanded', 'true');
});

for (const scheme of ['light', 'dark']) {
  test(`${scheme}-drag-left-popovers-keep-toggle-operable`, async ({
    page,
    context,
    extensionId,
  }, info) => {
    const { host } = await mountRail({ page, context, extensionId }, scheme, 'white');
    const trigger = host.locator('.rail-trigger');
    await trigger.hover();
    await page.mouse.down();
    await expect(host).toHaveAttribute('data-dragging', 'true');
    await page.mouse.move(25, 150);
    await page.mouse.up();
    await trigger.hover();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const toggle = host.locator('[data-action="highlight"]');
    await toggle.hover();
    await expectInViewport(host.getByRole('radiogroup'), page);
    const canHitToggle = await toggle.evaluate(el => {
      const box = el.getBoundingClientRect();
      return (
        el
          .getRootNode()
          .elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
          ?.closest('[data-action="highlight"]') === el
      );
    });
    expect(canHitToggle).toBe(true);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await host.locator('[data-action="save"]').hover();
    const labelLeft = await host.locator('[data-action="save"]').evaluate(el => {
      const box = el.getBoundingClientRect();
      const css = getComputedStyle(el, '::after');
      return css.right === 'auto'
        ? box.right + Number.parseFloat(css.left) - box.width
        : box.right - Number.parseFloat(css.right) - Number.parseFloat(css.width);
    });
    expect(labelLeft).toBeGreaterThanOrEqual(0);
    await page.screenshot({
      path: info.outputPath(`${scheme}-left-edge.png`),
      animations: 'disabled',
    });
  });
  for (const background of ['white', 'dark', 'image', 'text']) {
    test(`${scheme}-${background}-yellow-large`, async ({ page, context, extensionId }, info) => {
      const { host, worker, tabId } = await mountRail(
        { page, context, extensionId },
        scheme,
        background
      );
      await setScene(worker, tabId, { color: 'yellow', active: false });
      await host.locator('[data-action="highlight"]').hover();
      await expect(host.getByRole('radiogroup')).toHaveClass(/visible/);
      await expect(host.getByRole('radio')).toHaveCount(4);
      await expect(host.locator('[data-action="highlight"]')).toHaveAttribute(
        'aria-pressed',
        'false'
      );
      await capture(page, info, `${scheme}-${background}-yellow-inactive-large`);
      await measureControlContrast(page, host, info);
      await host.locator('[data-action="highlight"]').click();
      await expect(host.locator('[data-action="highlight"]')).toHaveAttribute(
        'aria-pressed',
        'true'
      );
      await capture(page, info, `${scheme}-${background}-yellow-active-large`);
      await info.attach('environment', {
        body: JSON.stringify({
          browser: page.context().browser()?.version(),
          platform: process.platform,
          viewport: page.viewportSize(),
          scheme,
          size: 'large',
          devicePixelRatio: await page.evaluate(() => devicePixelRatio),
          browserZoom: 'default (100%)',
        }),
        contentType: 'application/json',
      });
    });
  }

  for (const size of ['large', 'small']) {
    test(`${scheme}-white-colors-${size}-focus-reduced-motion`, async ({
      page,
      context,
      extensionId,
    }, info) => {
      const { host, worker } = await mountRail({ page, context, extensionId }, scheme, 'white');
      await worker.evaluate(size => chrome.storage.sync.set({ floatingRailSize: size }), size);
      await expect(host.locator('[data-action="highlight"]')).toHaveCSS(
        'width',
        size === 'small' ? '28px' : '34px'
      );
      await page.emulateMedia({ reducedMotion: 'reduce' });
      for (const color of COLORS) {
        await host.locator('[data-action="highlight"]').hover();
        await host.locator(`[data-color="${color}"]`).click();
        await expect(host.locator(`[data-color="${color}"]`)).toHaveAttribute(
          'aria-checked',
          'true'
        );
        await host.locator('[data-action="highlight"]').focus();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Shift+Tab');
        await expect(host.locator('[data-action="highlight"]')).toHaveCSS('outline-style', 'solid');
        await expectInViewport(host.getByRole('radiogroup'), page);
        await capture(page, info, `${scheme}-white-${color}-inactive-${size}-focus`);
        await measureControlContrast(page, host, info);
        await host.locator('[data-action="highlight"]').click();
        await expect(host.locator('[data-action="highlight"]')).toHaveAttribute(
          'aria-pressed',
          'true'
        );
        const check = await host.locator('.color-indicator').evaluate(el => ({
          display: getComputedStyle(el, '::before').display,
          color: getComputedStyle(el, '::before').borderColor,
          background: getComputedStyle(el).backgroundColor,
        }));
        expect(check.display).toBe('block');
        expect(check.color).toBe('rgb(30, 41, 59)');
        if (color === 'blue') {
          expect(check.background).toBe('rgb(204, 231, 255)');
        }
        await info.attach(`${color}-checkmark`, {
          body: JSON.stringify(check),
          contentType: 'application/json',
        });
        await expect(host.locator('.color-indicator')).toHaveCSS('transition-duration', '0s');
        await capture(page, info, `${scheme}-white-${color}-active-${size}`);
        await host.locator('[data-action="highlight"]').click();
        await expect(host.locator('[data-action="highlight"]')).toHaveAttribute(
          'aria-pressed',
          'false'
        );
      }
    });
  }

  test(`${scheme}-long-error-viewport-edge`, async ({ page, context, extensionId }, info) => {
    const { host, worker, tabId } = await mountRail(
      { page, context, extensionId },
      scheme,
      'white'
    );
    await page.setViewportSize({ width: 360, height: 360 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await worker.evaluate(() => chrome.storage.sync.set({ floatingRailPosition: 'top' }));
    await setScene(worker, tabId, { error: '無法保存網頁，請檢查網路連線後再試一次。'.repeat(8) });
    const tooltip = host.getByRole('alert');
    await expect(tooltip).toHaveClass(/visible/);
    await capture(page, info, `${scheme}-long-error-top`);
    await expectInViewport(tooltip, page);
    await tooltip.evaluate(el => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const text = range.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      if (
        text.left < box.left ||
        text.right > box.right ||
        text.top < box.top ||
        text.bottom > box.bottom
      ) {
        throw new Error('錯誤文字超出 tooltip');
      }
    });
    await worker.evaluate(() => chrome.storage.sync.set({ floatingRailPosition: 'bottom' }));
    await expect(host).toHaveCSS('--rail-top', '75%');
    await expectInViewport(tooltip, page);
    await capture(page, info, `${scheme}-long-error-bottom`);
    await host.locator('.rail-trigger').hover();
    await expect(host.locator('.rail-trigger')).toHaveAttribute('aria-expanded', 'true');
    await host.locator('[data-action="highlight"]').hover();
    await expectInViewport(host.getByRole('radiogroup'), page);
    await page.setViewportSize({ width: 320, height: 320 });
    await expectInViewport(host.getByRole('radiogroup'), page);
  });
}
