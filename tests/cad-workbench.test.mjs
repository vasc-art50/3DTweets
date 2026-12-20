import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../src/scripts/tools/cad-workbench.ts', import.meta.url), 'utf8');
const script = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

function setup(stored = null) {
  class Element {
    constructor(dataset = {}) {
      this.dataset = dataset;
      this.attributes = new Map();
      this.children = [];
      this.style = {};
      this.hidden = false;
      this.isConnected = true;
      this.clientLeft = 0;
      this.clientTop = 0;
      const classes = new Set();
      this.classList = {
        contains: (name) => classes.has(name),
        toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name),
      };
      this.rect = { left: 0, top: 0, width: 280, height: 200 };
    }
    contains(target) { return this === target || this.children.some((child) => child.contains(target)); }
    closest(selector) {
      if (selector.startsWith('button,')) return this.interactive ? this : null;
      return Object.keys(this.dataset).some((key) => ['cadDockPosition', 'cadTab', 'cadDialogOpen', 'cadDialogClose'].includes(key)) ? this : null;
    }
    setAttribute(name, value) { this.attributes.set(name, value); }
    hasAttribute(name) {
      const key = name.replace(/^data-/, '').replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
      return Object.hasOwn(this.dataset, key) || this.attributes.has(name);
    }
    getBoundingClientRect() {
      return { ...this.rect, left: Number.parseFloat(this.style.left) || this.rect.left, top: Number.parseFloat(this.style.top) || this.rect.top };
    }
    focus() { this.focused = true; }
    setPointerCapture(id) { this.captured = id; }
    hasPointerCapture(id) { return this.captured === id; }
    releasePointerCapture() { this.captured = null; }
  }
  class HTMLElement extends Element {}

  const content = new HTMLElement();
  const viewport = new HTMLElement();
  viewport.rect = { left: 0, top: 0, width: 500, height: 400 };
  const metrics = new HTMLElement();
  const dialog = new HTMLElement();
  dialog.rect = { left: 12, top: 12, width: 280, height: 200 };
  const header = new HTMLElement();
  dialog.children = [header];
  dialog.querySelector = () => header;
  const right = new HTMLElement({ cadDockPosition: 'right' });
  const bottom = new HTMLElement({ cadDockPosition: 'bottom' });
  const hide = new HTMLElement({ cadDockPosition: 'hidden' });
  const hideFromMetrics = new HTMLElement({ cadDockPosition: 'hidden' });
  metrics.children = [hideFromMetrics];
  const open = new HTMLElement({ cadDialogOpen: '' });
  const close = new HTMLElement({ cadDialogClose: '' });
  const mount = new HTMLElement({ cadTab: 'mount' });
  const params = new HTMLElement({ cadTab: 'params' });
  const mountPanel = new HTMLElement({ cadPanel: 'mount' });
  const paramsPanel = new HTMLElement({ cadPanel: 'params' });
  const root = new HTMLElement();
  root.children = [content, viewport, metrics, dialog, right, bottom, hide, open, close, mount, params, mountPanel, paramsPanel];
  const elements = {
    '.aw-cad-content': content,
    '.aw-cad-viewport': viewport,
    '.aw-cad-metrics': metrics,
    '.aw-cad-dialog': dialog,
    '[data-cad-tab]': mount,
    '[data-cad-dock-position="hidden"]': hide,
  };
  const lists = {
    '[data-cad-dock-position]': [right, bottom, hide, hideFromMetrics],
    '[data-cad-tab]': [mount, params],
    '[data-cad-panel]': [mountPanel, paramsPanel],
    '[data-cad-dialog-open]': [open],
  };
  root.querySelector = (selector) => selector === '[data-cad-tab][aria-selected="true"]'
    ? [mount, params].find((tab) => tab.attributes.get('aria-selected') === 'true') ?? null
    : elements[selector];
  root.querySelectorAll = (selector) => lists[selector] ?? [];
  const listeners = new Map();
  const document = {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
  };
  const media = { desktop: true, floating: true, tablet: false };
  const tabletListeners = new Set();
  const tabletQuery = {
    get matches() { return media.tablet; },
    addEventListener: (_type, listener) => tabletListeners.add(listener),
    removeEventListener: (_type, listener) => tabletListeners.delete(listener),
  };
  const storage = new Map(stored === null ? [] : [['cad-test', stored]]);
  const window = {
    matchMedia: (query) => query.includes('max-width: 1023px')
      ? tabletQuery
      : { get matches() { return query.includes('1024') ? media.desktop : media.floating; } },
    localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
  };
  let observer;
  class ResizeObserver {
    constructor(callback) { this.callback = callback; observer = this; }
    observe(target) { this.target = target; }
    disconnect() { this.disconnected = true; }
  }
  const exports = {};
  vm.runInNewContext(script, { exports, document, window, Element, HTMLElement, ResizeObserver, console });
  let resizeCount = 0;
  const init = () => exports.initCadWorkbench(root, { storageKey: 'cad-test', onResize: () => { resizeCount++; } });
  const emit = (type, target, props = {}) => {
    const event = { target, pointerId: 1, pointerType: 'mouse', button: 0, clientX: 0, clientY: 0, preventDefault() {}, ...props };
    for (const listener of [...(listeners.get(type) ?? [])]) listener(event);
  };
  const setTablet = (enabled) => {
    media.tablet = enabled;
    for (const listener of tabletListeners) listener();
  };
  return { init, emit, listeners, tabletListeners, setTablet, observer: () => observer, resizeCount: () => resizeCount, media, storage, root, content, viewport, metrics, dialog, header, right, bottom, hide, hideFromMetrics, open, close, mount, params, mountPanel, paramsPanel };
}

test('restores, changes and persists dock placement and observes the viewport', () => {
  const ui = setup('bottom');
  ui.init();
  assert.equal(ui.content.classList.contains('dock-bottom'), true);
  assert.equal(ui.metrics.classList.contains('is-bottom'), true);
  assert.equal(ui.observer().target, ui.viewport);
  ui.emit('click', ui.right);
  assert.equal(ui.storage.get('cad-test'), 'right');
  assert.equal(ui.right.attributes.get('aria-pressed'), 'true');
  assert.equal(ui.metrics.classList.contains('is-right'), true);
  ui.observer().callback();
  assert.equal(ui.resizeCount(), 2);
});

test('hides and restores metrics, persists the choice, and moves focus out of the hidden panel', () => {
  const ui = setup('right');
  ui.init();
  ui.emit('click', ui.hideFromMetrics);
  assert.equal(ui.metrics.hidden, true);
  assert.equal(ui.content.classList.contains('dock-hidden'), true);
  assert.equal(ui.hide.attributes.get('aria-pressed'), 'true');
  assert.equal(ui.storage.get('cad-test'), 'hidden');
  assert.equal(ui.hide.focused, true);
  assert.equal(ui.resizeCount(), 1);
  ui.emit('click', ui.bottom);
  assert.equal(ui.metrics.hidden, false);
  assert.equal(ui.metrics.classList.contains('is-bottom'), true);
  assert.equal(ui.storage.get('cad-test'), 'bottom');

  const restored = setup('hidden');
  restored.media.tablet = true;
  restored.init();
  assert.equal(restored.metrics.hidden, true);
  restored.setTablet(false);
  assert.equal(restored.metrics.hidden, true);
  restored.emit('click', restored.right);
  assert.equal(restored.metrics.hidden, false);
  assert.equal(restored.metrics.classList.contains('is-right'), true);
});

test('clicking the active position hides metrics and either position restores them', () => {
  const ui = setup('right');
  ui.init();
  ui.emit('click', ui.right);
  assert.equal(ui.metrics.hidden, true);
  assert.equal(ui.right.attributes.get('aria-pressed'), 'false');
  assert.equal(ui.storage.get('cad-test'), 'hidden');
  ui.emit('click', ui.bottom);
  assert.equal(ui.metrics.classList.contains('is-bottom'), true);
  ui.emit('click', ui.bottom);
  assert.equal(ui.metrics.hidden, true);
  ui.emit('click', ui.right);
  assert.equal(ui.metrics.classList.contains('is-right'), true);
  assert.equal(ui.resizeCount(), 4);
});

test('defaults to bottom on tablets while preserving an explicit dock choice', () => {
  const ui = setup();
  ui.media.tablet = true;
  ui.init();
  assert.equal(ui.metrics.classList.contains('is-bottom'), true);
  ui.setTablet(false);
  assert.equal(ui.metrics.classList.contains('is-right'), true);
  ui.setTablet(true);
  assert.equal(ui.metrics.classList.contains('is-bottom'), true);
  ui.emit('click', ui.right);
  ui.setTablet(false);
  ui.setTablet(true);
  assert.equal(ui.metrics.classList.contains('is-right'), true);

  const saved = setup('right');
  saved.media.tablet = true;
  saved.init();
  assert.equal(saved.metrics.classList.contains('is-right'), true);
});

test('switches tabs and panels, and restores focus after closing the dialog', () => {
  const ui = setup();
  ui.init();
  assert.equal(ui.mountPanel.hidden, false);
  assert.equal(ui.paramsPanel.hidden, true);
  ui.emit('keydown', ui.mount, { key: 'ArrowRight' });
  assert.equal(ui.params.attributes.get('aria-selected'), 'true');
  assert.equal(ui.paramsPanel.hidden, false);
  assert.equal(ui.mountPanel.hidden, true);
  ui.emit('click', ui.open);
  ui.emit('click', ui.close);
  assert.equal(ui.dialog.hidden, true);
  assert.equal(ui.open.attributes.get('aria-expanded'), 'false');
  assert.equal(ui.open.focused, true);
});

test('opening a named dialog panel selects its tab', () => {
  const ui = setup();
  ui.open.dataset.cadDialogOpen = 'params';
  ui.init();
  ui.emit('click', ui.close);
  ui.emit('click', ui.open);
  assert.equal(ui.dialog.hidden, false);
  assert.equal(ui.params.attributes.get('aria-selected'), 'true');
  assert.equal(ui.paramsPanel.hidden, false);
  assert.equal(ui.mountPanel.hidden, true);
});

test('a dialog toggle opens its named tab before toggling the dialog closed and open', () => {
  const ui = setup();
  ui.open.dataset.cadDialogOpen = 'params';
  ui.open.dataset.cadDialogToggle = '';
  ui.init();
  ui.emit('click', ui.open);
  assert.equal(ui.dialog.hidden, false);
  assert.equal(ui.paramsPanel.hidden, false);
  ui.emit('click', ui.open);
  assert.equal(ui.dialog.hidden, true);
  assert.equal(ui.open.attributes.get('aria-expanded'), 'false');
  ui.emit('click', ui.open);
  assert.equal(ui.dialog.hidden, false);
  assert.equal(ui.paramsPanel.hidden, false);
  assert.equal(ui.open.attributes.get('aria-expanded'), 'true');
});

test('clamps mouse drags and ignores touch and tablet drags', () => {
  const ui = setup();
  ui.init();
  ui.emit('pointerdown', ui.header, { pointerType: 'touch' });
  assert.equal(ui.header.captured, undefined);
  ui.media.desktop = false;
  ui.emit('pointerdown', ui.header);
  assert.equal(ui.header.captured, undefined);
  ui.media.desktop = true;
  ui.emit('pointerdown', ui.header);
  assert.equal(ui.header.captured, 1);
  ui.emit('pointermove', ui.header, { clientX: 1000, clientY: 1000 });
  assert.equal(ui.dialog.style.left, '220px');
  assert.equal(ui.dialog.style.top, '200px');
  ui.emit('pointerup', ui.header);
  assert.equal(ui.header.captured, null);
});

test('leaves a docked panel in normal flow without clamping or dragging', () => {
  const ui = setup();
  ui.dialog.dataset.cadDocked = '';
  ui.init();
  ui.emit('pointerdown', ui.header);
  ui.emit('pointermove', ui.header, { clientX: 100, clientY: 100 });
  ui.observer().callback();
  assert.equal(ui.header.captured, undefined);
  assert.equal(ui.dialog.style.left, undefined);
  assert.equal(ui.dialog.style.maxWidth, undefined);
});

test('cleans up listeners and observer on swap, explicit destroy and reinitialization', () => {
  const ui = setup();
  const firstDestroy = ui.init();
  const firstObserver = ui.observer();
  const destroy = ui.init();
  assert.equal(firstObserver.disconnected, true);
  assert.equal(ui.listeners.get('click').size, 1);
  firstDestroy();
  ui.emit('astro:before-swap', ui.root);
  assert.equal(ui.observer().disconnected, true);
  assert.equal(ui.listeners.get('click').size, 0);
  assert.equal(ui.tabletListeners.size, 0);
  destroy();
});
