import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { importSidepanelEntrypoint, setupRequiredDomContractTest } from './sidepanel.shared.js';

it('側邊欄的標題、空狀態和具名按鈕應隱藏裝飾 SVG', () => {
  const html = readFileSync('pages/sidepanel/sidepanel.html', 'utf8');
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const icons = [
    doc.querySelector('.sidebar-title svg'),
    doc.querySelector('#start-highlight-button svg'),
    doc.querySelector('#sync-button svg'),
    doc.querySelector('#open-notion-button svg'),
    doc.querySelector('#empty-state svg'),
    doc.querySelector('#highlight-card-template').content.querySelector('.delete-button svg'),
    doc.querySelector('#page-card-template').content.querySelector('.page-open-button svg'),
    doc.querySelector('#page-card-template').content.querySelector('.page-delete-button svg'),
  ];

  expect(icons.map(icon => icon?.getAttribute('aria-hidden'))).toEqual(
    Array.from({ length: icons.length }, () => 'true')
  );
});

describe('Required DOM contract', () => {
  beforeEach(() => {
    setupRequiredDomContractTest();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('缺少開始標註按鈕時應立即失敗，避免以不完整 DOM 啟動 sidepanel', async () => {
    const originalAddEventListener = document.addEventListener.bind(document);
    let domContentLoadedHandler;

    const addEventListenerSpy = jest
      .spyOn(document, 'addEventListener')
      .mockImplementation((eventName, listener, options) => {
        if (eventName === 'DOMContentLoaded') {
          domContentLoadedHandler = listener;
          return;
        }
        return originalAddEventListener(eventName, listener, options);
      });

    try {
      await importSidepanelEntrypoint();

      expect(typeof domContentLoadedHandler).toBe('function');
      await expect(domContentLoadedHandler()).rejects.toThrow(
        '[SidePanel] 缺少必要的 DOM 元素：startHighlightButton'
      );

      expect(chrome.tabs.onActivated.addListener).not.toHaveBeenCalled();
    } finally {
      addEventListenerSpy.mockRestore();
    }
  });
});
