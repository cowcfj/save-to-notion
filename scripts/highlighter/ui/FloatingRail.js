/**
 * Floating Rail 主控制器
 *
 * 整合 state、UI、runtime，管理 Shadow DOM lifecycle 與事件綁定。
 * 作為 content script UI adapter，不自行推論 business state。
 */

import { FloatingRailStateManager, RailStates } from './FloatingRailState.js';
import { injectRailStylesIntoShadowRoot } from './styles/floatingRailStyles.js';
import { createFloatingRailContainer } from './components/FloatingRailContainer.js';
import {
  getRailElements,
  applyRailState,
  applySaveActionVisibility,
  applySelectedColor,
  applyHighlightActive,
  showColorPalette,
  hideColorPalette,
  positionRailPopover,
} from './FloatingRailUI.js';
import {
  checkPageStatus,
  savePageFromRail,
  syncHighlights,
  openSidePanel,
} from './FloatingRailRuntime.js';
import { sanitizeApiError } from '../../utils/ApiErrorSanitizer.js';
import { ErrorHandler } from '../../utils/ErrorHandler.js';
import Logger from '../../utils/Logger.js';
import { HIGHLIGHT_ERROR_CODES } from '../../config/messages/errorMessages.js';
import { HIGHLIGHTER_MESSAGES } from '../../config/messages/highlighterMessages.js';
import {
  playLaunchAnimation,
  playFireworkAnimation,
  playFailAnimation,
} from './FloatingRailAnimations.js';
import { RAIL_INSTANCE_ID } from './floatingRailInstance.js';

const RAIL_HOST_ID = `notion-floating-rail-host-${RAIL_INSTANCE_ID}`;
const RAIL_HOST_OWNER_ATTR = 'data-rail-owner';
const RAIL_HOST_OWNER_VALUE = 'true';
const escapeCssIdent = globalThis.CSS?.escape ?? (value => value);
const RAIL_OWNED_HOST_SELECTOR = `#${escapeCssIdent(RAIL_HOST_ID)}[${RAIL_HOST_OWNER_ATTR}="${RAIL_HOST_OWNER_VALUE}"]`;
const RAIL_POSITION_STORAGE_KEY = `notion-floating-rail-position-${RAIL_INSTANCE_ID}`;
const RAIL_EDGE_MARGIN_PX = 8;
const RAIL_DRAG_LONG_PRESS_MS = 280;
const RAIL_DRAG_MOVE_THRESHOLD_PX = 2;

const RAIL_POSITION_TO_TOP = {
  top: '25%',
  middle: '50%',
  bottom: '75%',
};

const RAIL_SIZE_TO_DIMENSIONS = {
  large: { btn: '34px', triggerIcon: '22px', actionIcon: '18px' },
  small: { btn: '28px', triggerIcon: '18px', actionIcon: '14px' },
};

const RAIL_POSITION_DEFAULT = 'middle';
const RAIL_SIZE_DEFAULT = 'large';
const RAIL_DISPLAY_SETTING_KEYS = ['floatingRailPosition', 'floatingRailSize'];

const RAIL_SAVE_ERROR_LOOKUP = {
  PAGE_DELETED: {
    message: HIGHLIGHTER_MESSAGES.POPUP.DELETED_PAGE,
    shouldRefresh: true,
  },
  PAGE_DELETION_PENDING: {
    message: HIGHLIGHTER_MESSAGES.POPUP.DELETION_PENDING,
    shouldRefresh: false,
  },
};

export class FloatingRail {
  constructor(manager) {
    if (!manager) {
      throw new Error('HighlightManager is required');
    }

    this.manager = manager;
    this.stateManager = new FloatingRailStateManager();
    this._initialized = false;
    this._eventsBound = false;
    this._destroyed = false;
    this._pageStatus = null;
    this._dragState = null;
    this._dragPointerCapture = null;
    this._deleteShortcutHandler = null;
    this._dragActivationTimer = null;
    this._dragCleanup = null;
    this._appendHostListener = null;
    this._isSaving = false;

    this._initializeHost();
    this._initializeContainer();
    this.elements = getRailElements(this.container);
    this._restorePosition();
  }

  _initializeHost() {
    const existingHost = document.querySelector(RAIL_OWNED_HOST_SELECTOR);

    if (existingHost) {
      this.host = existingHost;
      this.shadowRoot = this.host.shadowRoot || this.host.attachShadow({ mode: 'open' });
    } else {
      this.host = document.createElement('div');
      this.host.id = RAIL_HOST_ID;
      this.host.setAttribute(RAIL_HOST_OWNER_ATTR, RAIL_HOST_OWNER_VALUE);
      this.shadowRoot = this.host.attachShadow({ mode: 'open' });
      this._appendHostToBody();
    }

    injectRailStylesIntoShadowRoot(this.shadowRoot);
    this.host.dataset.railStylesInjected = 'true';
  }

  _appendHostToBody() {
    const appendHost = () => {
      this._appendHostListener = null;
      if (this._destroyed || !document.body) {
        return;
      }
      document.body.append(this.host);
      this._positionVisiblePopovers();
    };

    if (document.body) {
      appendHost();
    } else {
      this._appendHostListener = appendHost;
      document.addEventListener('DOMContentLoaded', this._appendHostListener, { once: true });
    }
  }

  _initializeContainer() {
    this.shadowRoot.querySelectorAll('.rail-container').forEach(container => container.remove());
    this.container = createFloatingRailContainer({
      selectedColor: this.stateManager.selectedColor,
    });
    this.shadowRoot.append(this.container);
  }

  async initialize() {
    if (this._destroyed || this._initialized) {
      return;
    }

    await this._loadDisplaySettings();
    this._listenToDisplaySettingsChanges();
    this._applyInitialState();

    if (this._destroyed) {
      return;
    }
    this._bindEvents();
    this._initialized = true;
    this._refreshPageStatus().catch(error => {
      const sanitizedError = sanitizeApiError(error, 'rail_check_page_status_background');
      Logger.warn('[FloatingRail] 背景頁面狀態刷新失敗', {
        action: 'initialize',
        operation: 'refreshPageStatusInBackground',
        sanitizedError,
      });
    });
  }

  async _loadDisplaySettings() {
    try {
      const stored = await chrome.storage.sync.get(['floatingRailPosition', 'floatingRailSize']);
      this._applyDisplaySettings({
        position: stored.floatingRailPosition,
        size: stored.floatingRailSize,
      });
    } catch (error) {
      const sanitizedError = sanitizeApiError(error, 'rail_load_display_settings');
      Logger.warn('[FloatingRail] 無法讀取顯示設定', {
        action: 'initialize',
        operation: 'loadDisplaySettings',
        sanitizedError,
      });
      this._applyDisplaySettings({});
    }
  }

  _applyInitialState() {
    this.stateManager.initialize();

    if (this.stateManager.isDismissed) {
      this.hide();
    }

    applyRailState(this.container, this.stateManager.currentState);
    applySelectedColor(this.container, this.stateManager.selectedColor);
    applyHighlightActive(
      this.elements.highlightBtn,
      this.stateManager.currentState === RailStates.HIGHLIGHTING
    );

    if (
      this.stateManager.currentState === RailStates.HIGHLIGHTING &&
      this.manager.startHighlighting
    ) {
      this.manager.startHighlighting(this.stateManager.selectedColor);
    }
  }

  show() {
    if (this.stateManager.isDismissed) {
      return;
    }
    this.host.style.display = 'block';
    if (this.stateManager.currentState === RailStates.COLLAPSED) {
      this.expand();
    }
    this._positionVisiblePopovers();
  }

  hide() {
    this.host.style.display = 'none';
  }

  dismiss() {
    if (this.stateManager.isHighlighting) {
      this.deactivateHighlighting();
    }
    this.stateManager.dismiss();
    this.hide();
  }

  undismiss() {
    this.stateManager.undismiss();
    this.show();
  }

  collapse() {
    this.stateManager.currentState = RailStates.COLLAPSED;
    applyRailState(this.container, RailStates.COLLAPSED);
    hideColorPalette(this.elements.colorPalette);
  }

  expand() {
    this.stateManager.currentState = RailStates.EXPANDED;
    applyRailState(this.container, RailStates.EXPANDED);
  }

  activateHighlighting() {
    this.stateManager.currentState = RailStates.HIGHLIGHTING;
    applyRailState(this.container, RailStates.HIGHLIGHTING);
    applyHighlightActive(this.elements.highlightBtn, true);

    if (this.manager.startHighlighting) {
      this.manager.startHighlighting(this.stateManager.selectedColor);
    }
  }

  deactivateHighlighting() {
    this.stateManager.currentState = RailStates.EXPANDED;
    applyRailState(this.container, RailStates.EXPANDED);
    applyHighlightActive(this.elements.highlightBtn, false);

    if (this.manager.stopHighlighting) {
      this.manager.stopHighlighting();
    }
  }

  setColor(colorName) {
    this.stateManager.selectedColor = colorName;
    applySelectedColor(this.container, colorName);

    if (this.stateManager.isHighlighting && this.manager.setHighlightColor) {
      this.manager.setHighlightColor(colorName);
    }
  }

  async _refreshPageStatus() {
    if (this._destroyed) {
      return;
    }
    try {
      const pageStatus = await checkPageStatus();
      if (this._destroyed) {
        return;
      }
      this._pageStatus = pageStatus;
      if (this._pageStatus) {
        applySaveActionVisibility(this.elements.saveBtn, this._pageStatus);
      }
    } catch (error) {
      const sanitizedError = sanitizeApiError(error, 'rail_check_page_status');
      Logger.warn('[FloatingRail] 無法取得頁面狀態', {
        action: '_refreshPageStatus',
        operation: 'checkPageStatus',
        sanitizedError,
      });
    }
  }

  _bindEvents() {
    if (this._eventsBound) {
      return;
    }

    const { trigger, closeBtn, saveBtn, highlightBtn, highlightToggle, manageBtn, colorPalette } =
      this.elements;

    this._bindTriggerEvents(closeBtn, trigger);
    this._bindContainerEvents(colorPalette);
    this._bindActionEvents({ saveBtn, highlightToggle, highlightBtn, colorPalette, manageBtn });
    this._bindDocumentDeleteShortcut();
    this._popoverResizeListener = () => this._positionVisiblePopovers();
    globalThis.addEventListener('resize', this._popoverResizeListener);

    this._eventsBound = true;
  }

  _bindTriggerEvents(closeBtn, trigger) {
    if (closeBtn) {
      closeBtn.addEventListener('click', event => this._handleCloseClick(event));
    }

    if (trigger) {
      this._bindDragEvents(trigger);
      trigger.addEventListener('click', () => this._handleTriggerClick());
    }
  }

  _bindContainerEvents(colorPalette) {
    this.container.addEventListener('mouseenter', () => {
      if (this.stateManager.currentState === RailStates.COLLAPSED) {
        this.expand();
      }
    });

    this.container.addEventListener('mouseleave', () => {
      if (this._dragState) {
        return;
      }
      if (this.stateManager.currentState === RailStates.EXPANDED) {
        this.collapse();
      }
      hideColorPalette(colorPalette);
    });

    this.container.addEventListener('focusin', () => {
      if (this.stateManager.currentState === RailStates.COLLAPSED) {
        this.expand();
      }
    });

    this.container.addEventListener('focusout', event => {
      if (
        !this.container.contains(event.relatedTarget) &&
        this.stateManager.currentState === RailStates.EXPANDED
      ) {
        this.collapse();
      }
    });
  }

  _bindActionEvents({ saveBtn, highlightToggle, highlightBtn, colorPalette, manageBtn }) {
    if (saveBtn) {
      saveBtn.addEventListener('click', () => this._handleSaveSync());
    }

    if (highlightToggle) {
      highlightToggle.addEventListener('click', () => this._toggleHighlighting());
    }

    if (highlightBtn) {
      highlightBtn.addEventListener('mouseenter', () => showColorPalette(colorPalette));
      highlightBtn.addEventListener('focusin', () => showColorPalette(colorPalette));
    }

    if (colorPalette) {
      colorPalette.addEventListener('click', event => this._handleColorPaletteClick(event));
    }

    if (manageBtn) {
      manageBtn.addEventListener('click', () => this._handleManage());
    }
  }

  _bindDocumentDeleteShortcut() {
    if (!this._deleteShortcutHandler && this.manager.handleDocumentClick) {
      this._deleteShortcutHandler = event => {
        this.manager.handleDocumentClick(event);
      };
      document.addEventListener('click', this._deleteShortcutHandler);
    }
  }

  _handleCloseClick(event) {
    event.stopPropagation();
    this.dismiss();
  }

  _handleTriggerClick() {
    if (this._suppressNextTriggerClick) {
      this._suppressNextTriggerClick = false;
      return;
    }
    if (this.stateManager.currentState === RailStates.COLLAPSED) {
      this.expand();
    } else {
      this.collapse();
    }
  }

  _toggleHighlighting() {
    if (this.stateManager.isHighlighting) {
      this.deactivateHighlighting();
    } else {
      this.activateHighlighting();
    }
  }

  _handleColorPaletteClick(event) {
    event.stopPropagation();
    const swatch = event.target.closest('.color-swatch');
    if (swatch?.dataset.color) {
      this.setColor(swatch.dataset.color);
    }
  }

  _bindDragEvents(trigger) {
    trigger.addEventListener('pointerdown', event => {
      if (event.button !== undefined && event.button !== 0) {
        return;
      }

      this._clearDragArtifacts();

      const currentPosition = this._readCurrentPosition(event);
      this._dragState = {
        startX: event.clientX,
        startY: event.clientY,
        top: currentPosition.top,
        right: currentPosition.right,
        moved: false,
        active: false,
      };
      this._setDragPointerCapture(trigger, event);
      this._dragActivationTimer = globalThis.setTimeout(() => {
        if (!this._dragState) {
          return;
        }
        this._dragState.active = true;
        this.host.dataset.dragging = 'true';
        trigger.setAttribute('aria-pressed', 'true');
      }, RAIL_DRAG_LONG_PRESS_MS);

      const onMove = moveEvent => this._handleDragMove(moveEvent);
      const onEnd = () => this._handleDragEnd();

      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', onEnd);
      document.addEventListener('pointercancel', onEnd);
      this._dragCleanup = () => {
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onEnd);
        document.removeEventListener('pointercancel', onEnd);
      };
    });
  }

  _handleDragMove(moveEvent) {
    if (!this._dragState?.active) {
      return;
    }

    const deltaX = moveEvent.clientX - this._dragState.startX;
    const deltaY = moveEvent.clientY - this._dragState.startY;
    if (FloatingRail._isDragMoveBeyondThreshold(deltaX, deltaY)) {
      this._dragState.moved = true;
    }

    if (moveEvent.cancelable) {
      moveEvent.preventDefault();
    }

    this._applyPosition({
      top: this._dragState.top + deltaY,
      right: this._dragState.right - deltaX,
    });
  }

  _handleDragEnd() {
    const wasDragging = this._dragState?.active;
    const moved = this._dragState?.moved;
    if (wasDragging) {
      this._suppressNextTriggerClick = true;
    }
    if (moved) {
      this._persistPosition();
    }
    this._clearDragArtifacts();
  }

  _setDragPointerCapture(trigger, event) {
    const pointerId = event.pointerId;
    if (!Number.isInteger(pointerId) || typeof trigger.setPointerCapture !== 'function') {
      return;
    }

    try {
      trigger.setPointerCapture(pointerId);
      this._dragPointerCapture = { trigger, pointerId };
    } catch {
      this._dragPointerCapture = null;
    }
  }

  _releaseDragPointerCapture() {
    const capture = this._dragPointerCapture;
    this._dragPointerCapture = null;
    if (!capture || typeof capture.trigger.releasePointerCapture !== 'function') {
      return;
    }

    try {
      if (!FloatingRail._hasActivePointerCapture(capture)) {
        return;
      }
      capture.trigger.releasePointerCapture(capture.pointerId);
    } catch {
      // Pointer capture can already be gone after browser-level cancellation.
    }
  }

  _clearDragArtifacts() {
    if (this._dragActivationTimer !== null) {
      globalThis.clearTimeout(this._dragActivationTimer);
      this._dragActivationTimer = null;
    }
    this._releaseDragPointerCapture();
    if (this._dragCleanup) {
      this._dragCleanup();
      this._dragCleanup = null;
    }
    const trigger = this.elements?.trigger;
    if (trigger) {
      trigger.setAttribute('aria-pressed', 'false');
    }
    if (this.host) {
      delete this.host.dataset.dragging;
    }
    this._dragState = null;
  }

  _readCurrentPosition(event) {
    const storedPosition = this._readStoredPosition();
    if (storedPosition) {
      return storedPosition;
    }

    const viewportWidth = FloatingRail._getViewportWidth();
    const rectPosition = this._readRectPosition(viewportWidth);
    if (rectPosition) {
      return rectPosition;
    }

    return FloatingRail._getPointerPosition(event, viewportWidth);
  }

  _readStoredPosition() {
    const storedTop = Number.parseFloat(this.host.style.top);
    const storedRight = Number.parseFloat(this.host.style.right);
    if (Number.isFinite(storedTop) && Number.isFinite(storedRight)) {
      return { top: storedTop, right: storedRight };
    }

    return null;
  }

  _readRectPosition(viewportWidth) {
    const rect = this.host.getBoundingClientRect?.();
    if (!FloatingRail._hasRectSize(rect)) {
      return null;
    }

    return {
      top: rect.top,
      right: Math.max(RAIL_EDGE_MARGIN_PX, viewportWidth - rect.right),
    };
  }

  _restorePosition() {
    try {
      const rawPosition = globalThis.sessionStorage?.getItem(RAIL_POSITION_STORAGE_KEY);
      if (!rawPosition) {
        return;
      }
      const position = JSON.parse(rawPosition);
      this._applyPosition(position);
    } catch (error) {
      const sanitizedError = sanitizeApiError(error, 'rail_restore_position');
      Logger.warn('[FloatingRail] 無法讀取位置狀態', {
        action: '_restorePosition',
        operation: 'parseStoredPosition',
        sanitizedError,
      });
    }
  }

  _applyDisplaySettings({ position, size } = {}) {
    const top = RAIL_POSITION_TO_TOP[position] ?? RAIL_POSITION_TO_TOP[RAIL_POSITION_DEFAULT];
    const dims = RAIL_SIZE_TO_DIMENSIONS[size] ?? RAIL_SIZE_TO_DIMENSIONS[RAIL_SIZE_DEFAULT];
    this.host.style.setProperty('--rail-top', top);
    this.host.style.setProperty('--rail-btn-size', dims.btn);
    this.host.style.setProperty('--rail-trigger-icon-size', dims.triggerIcon);
    this.host.style.setProperty('--rail-action-icon-size', dims.actionIcon);
    this._positionVisiblePopovers();
  }

  _positionVisiblePopovers() {
    const bounds = this.host.getBoundingClientRect();
    const spaceOnLeft = bounds.left;
    const spaceOnRight = globalThis.innerWidth - bounds.right;
    this.host.dataset.popoverSide = spaceOnRight > spaceOnLeft ? 'right' : 'left';
    this.host.style.setProperty(
      '--rail-popover-max-width',
      `${Math.max(0, Math.max(spaceOnLeft, spaceOnRight) - 16)}px`
    );
    const popovers =
      this.container?.querySelectorAll('.color-palette.visible, .rail-error-tooltip.visible') || [];
    for (const popover of popovers) {
      positionRailPopover(popover);
    }
  }

  _listenToDisplaySettingsChanges() {
    this._displaySettingsChangeListener = async (changes, areaName) => {
      if (!this._isDisplaySettingChange(changes, areaName)) {
        return;
      }
      try {
        const stored = await chrome.storage.sync.get(['floatingRailPosition', 'floatingRailSize']);
        this._applyDisplaySettings({
          position: stored.floatingRailPosition,
          size: stored.floatingRailSize,
        });
      } catch (error) {
        const sanitizedError = sanitizeApiError(error, 'rail_reload_display_settings');
        Logger.warn('[FloatingRail] 無法重新載入顯示設定', {
          action: '_listenToDisplaySettingsChanges',
          operation: 'reloadDisplaySettings',
          sanitizedError,
        });
      }
    };
    globalThis.chrome?.storage?.onChanged?.addListener?.(this._displaySettingsChangeListener);
  }

  _isDisplaySettingChange(changes, areaName) {
    if (areaName !== 'sync') {
      return false;
    }
    if (!changes || typeof changes !== 'object') {
      return false;
    }
    return RAIL_DISPLAY_SETTING_KEYS.some(key => key in changes);
  }

  _applyPosition(position) {
    const viewportHeight = globalThis.innerHeight || document.documentElement.clientHeight || 0;
    const viewportWidth = globalThis.innerWidth || document.documentElement.clientWidth || 0;
    const maxTop = Math.max(RAIL_EDGE_MARGIN_PX, viewportHeight - RAIL_EDGE_MARGIN_PX);
    const maxRight = Math.max(RAIL_EDGE_MARGIN_PX, viewportWidth - RAIL_EDGE_MARGIN_PX);
    const top = FloatingRail._clampNumber(position?.top, RAIL_EDGE_MARGIN_PX, maxTop);
    const right = FloatingRail._clampNumber(position?.right, RAIL_EDGE_MARGIN_PX, maxRight);

    this.host.style.top = `${top}px`;
    this.host.style.right = `${right}px`;
    this.host.style.transform = 'none';
    this._positionVisiblePopovers();
  }

  _persistPosition() {
    try {
      globalThis.sessionStorage?.setItem(
        RAIL_POSITION_STORAGE_KEY,
        JSON.stringify({
          top: Number.parseFloat(this.host.style.top),
          right: Number.parseFloat(this.host.style.right),
        })
      );
    } catch (error) {
      const sanitizedError = sanitizeApiError(error, 'rail_persist_position');
      Logger.warn('[FloatingRail] 無法保存位置狀態', {
        action: '_persistPosition',
        operation: 'writeStoredPosition',
        sanitizedError,
      });
    }
  }

  static _clampNumber(value, min, max) {
    const number = Number(value);
    if (!Number.isFinite(number)) {
      return min;
    }
    return Math.min(Math.max(number, min), max);
  }

  static _getViewportWidth() {
    return globalThis.innerWidth || document.documentElement.clientWidth || 0;
  }

  static _getPointerPosition(event, viewportWidth) {
    return {
      top: event.clientY,
      right: Math.max(RAIL_EDGE_MARGIN_PX, viewportWidth - event.clientX),
    };
  }

  static _hasRectSize(rect) {
    if (!rect) {
      return false;
    }
    return [rect.width, rect.height].some(size => size > 0);
  }

  static _isDragMoveBeyondThreshold(deltaX, deltaY) {
    return [deltaX, deltaY].some(delta => Math.abs(delta) > RAIL_DRAG_MOVE_THRESHOLD_PX);
  }

  static _hasActivePointerCapture({ trigger, pointerId }) {
    if (typeof trigger.hasPointerCapture !== 'function') {
      return true;
    }
    return trigger.hasPointerCapture(pointerId);
  }

  static _isSuccessfulSaveResponse(response) {
    return response?.success === true;
  }

  static _hasSaveFailTarget({ saveBtn, errorTooltip }) {
    return [saveBtn, errorTooltip].every(Boolean);
  }

  async _handleSaveSync() {
    if (this._isSaving) {
      return;
    }

    const uiContext = this._createSaveUiContext();
    this._setSaveInProgress(uiContext.saveBtn, true);
    const operation = this._getSaveOperation();
    try {
      const response = await this._executeSaveOrSync(operation);

      const handled = await this._handleSaveErrorResponse(response, uiContext);
      if (handled) {
        return;
      }
      await this._handleSaveSuccess(uiContext);
    } catch (error) {
      await this._handleSaveSyncCatch(error, operation, uiContext);
    } finally {
      this._setSaveInProgress(uiContext.saveBtn, false);
    }
  }

  _createSaveUiContext() {
    const { saveBtn } = this.elements;
    return {
      saveBtn,
      errorTooltip: this.container.querySelector('.rail-error-tooltip'),
      launchAnim: this._startSaveLaunchAnimation(saveBtn),
    };
  }

  _startSaveLaunchAnimation(saveBtn) {
    if (!saveBtn) {
      return null;
    }
    return playLaunchAnimation(saveBtn);
  }

  _setSaveInProgress(saveBtn, isSaving) {
    this._isSaving = isSaving;
    if (saveBtn) {
      saveBtn.disabled = isSaving;
    }
  }

  _getSaveOperation() {
    return this._pageStatus?.isSaved ? 'syncHighlights' : 'savePageFromRail';
  }

  async _handleSaveSuccess(uiContext) {
    uiContext.launchAnim?.cancel();
    if (uiContext.saveBtn) {
      await playFireworkAnimation(uiContext.saveBtn);
    }
    await this._refreshPageStatus();
  }

  async _handleSaveSyncCatch(error, operation, uiContext) {
    uiContext.launchAnim?.cancel();
    const sanitizedError = sanitizeApiError(error, 'rail_save_sync');
    const formattedError = ErrorHandler.formatUserMessage(sanitizedError);
    const failMessage = sanitizedError === 'UNKNOWN_ERROR' ? undefined : formattedError;
    await this._playSaveFailAnimation(uiContext, failMessage);
    Logger.warn('[FloatingRail] 保存/同步失敗', {
      action: '_handleSaveSync',
      operation,
      sanitizedError: formattedError,
    });
  }

  async _executeSaveOrSync(operation) {
    if (operation === 'syncHighlights') {
      const highlights = this.manager.collectHighlightsForNotion?.() || [];
      return syncHighlights(highlights);
    }
    return savePageFromRail();
  }

  async _handleSaveErrorResponse(response, uiContext) {
    if (FloatingRail._isSuccessfulSaveResponse(response)) {
      return false;
    }

    const errorCode = response?.errorCode;
    if (errorCode === HIGHLIGHT_ERROR_CODES.DELETE_INCOMPLETE) {
      return false;
    }

    const errorConfig = RAIL_SAVE_ERROR_LOOKUP[errorCode];
    if (errorConfig) {
      await this._handleConfiguredSaveError(errorConfig, uiContext);
      return true;
    }

    throw new Error(response?.error || 'sync_failed');
  }

  async _handleConfiguredSaveError(errorConfig, uiContext) {
    uiContext.launchAnim?.cancel();
    await this._playSaveFailAnimation(uiContext, errorConfig.message);
    if (errorConfig.shouldRefresh) {
      await this._refreshPageStatus();
    }
  }

  async _playSaveFailAnimation(uiContext, message) {
    if (!FloatingRail._hasSaveFailTarget(uiContext)) {
      return;
    }
    const animation =
      message === undefined
        ? playFailAnimation(uiContext.saveBtn, uiContext.errorTooltip)
        : playFailAnimation(uiContext.saveBtn, uiContext.errorTooltip, message);
    positionRailPopover(uiContext.errorTooltip);
    await animation;
  }

  async _handleManage() {
    try {
      await openSidePanel();
    } catch (error) {
      const sanitizedError = sanitizeApiError(error, 'rail_open_side_panel');
      Logger.warn('[FloatingRail] 開啟 Side Panel 失敗', {
        action: '_handleManage',
        operation: 'openSidePanel',
        sanitizedError,
      });
    }
  }

  destroy() {
    this._destroyed = true;
    this._clearDragArtifacts();
    this._removeAppendHostListener();
    this._removeDeleteShortcutHandler();
    this._removeDisplaySettingsChangeListener();
    globalThis.removeEventListener('resize', this._popoverResizeListener);
    this._popoverResizeListener = null;
    this._removeHost();
    this._initialized = false;
    this._eventsBound = false;
  }

  _removeAppendHostListener() {
    if (this._appendHostListener) {
      document.removeEventListener('DOMContentLoaded', this._appendHostListener);
      this._appendHostListener = null;
    }
  }

  _removeDeleteShortcutHandler() {
    if (this._deleteShortcutHandler) {
      document.removeEventListener('click', this._deleteShortcutHandler);
      this._deleteShortcutHandler = null;
    }
  }

  _removeDisplaySettingsChangeListener() {
    if (this._displaySettingsChangeListener) {
      globalThis.chrome?.storage?.onChanged?.removeListener?.(this._displaySettingsChangeListener);
      this._displaySettingsChangeListener = null;
    }
  }

  _removeHost() {
    // 所有 listeners 綁定在 shadow DOM 內部元素，host 移除後隨 GC 回收
    if (this.host?.parentNode) {
      this.host.remove();
    }
  }
}
