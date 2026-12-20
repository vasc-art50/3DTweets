/**
 * Future CAD tools can initialize this helper on an .aw-cad-shell with the
 * documented data-cad-* controls, a unique storageKey and an onResize callback.
 * Add data-cad-docked to a dialog that must remain in normal layout flow.
 * Call the returned destroy function when disposing the tool; it also cleans up
 * automatically on astro:before-swap.
 */
export interface CadWorkbenchOptions {
  storageKey: string;
  onResize: () => void;
}

type DockPosition = 'right' | 'bottom' | 'hidden';

const instances = new WeakMap<HTMLElement, () => void>();

export function initCadWorkbench(rootEl: HTMLElement, options: CadWorkbenchOptions): () => void {
  if (!options.storageKey.trim()) throw new Error('CAD workbench requires a non-empty storageKey.');

  const content = rootEl.querySelector<HTMLElement>('.aw-cad-content');
  const viewport = rootEl.querySelector<HTMLElement>('.aw-cad-viewport');
  const metrics = rootEl.querySelector<HTMLElement>('.aw-cad-metrics');
  const dialog = rootEl.querySelector<HTMLElement>('.aw-cad-dialog');
  const header = dialog?.querySelector<HTMLElement>('.aw-cad-dialog-header');
  if (!content || !viewport || !metrics || !dialog || !header) {
    throw new Error('CAD workbench requires content, viewport, metrics, dialog and dialog header elements.');
  }

  instances.get(rootEl)?.();
  const desktop = window.matchMedia('(min-width: 1024px)');
  const floating = window.matchMedia('(min-width: 768px)');
  const tablet = window.matchMedia('(min-width: 768px) and (max-width: 1023px)');
  let opener: HTMLElement | null = null;
  let drag: { pointerId: number; x: number; y: number; left: number; top: number } | null = null;
  let destroyed = false;
  let currentPosition: DockPosition = 'right';

  const stopDrag = () => {
    if (!drag) return;
    const pointerId = drag.pointerId;
    drag = null;
    if (header.hasPointerCapture(pointerId)) header.releasePointerCapture(pointerId);
  };

  const clampDialog = () => {
    if (dialog.hasAttribute('data-cad-docked')) return;
    if (!floating.matches) {
      stopDrag();
      dialog.style.maxWidth = '';
      dialog.style.maxHeight = '';
      return;
    }

    const bounds = viewport.getBoundingClientRect();
    dialog.style.maxWidth = `${Math.max(0, bounds.width - 24)}px`;
    dialog.style.maxHeight = `${Math.max(0, bounds.height - 24)}px`;
    if (dialog.hidden || !dialog.style.left || !dialog.style.top) return;

    const parent = content.getBoundingClientRect();
    const rect = dialog.getBoundingClientRect();
    const minLeft = bounds.left - parent.left - content.clientLeft;
    const minTop = bounds.top - parent.top - content.clientTop;
    const left = Math.min(Math.max(rect.left - parent.left - content.clientLeft, minLeft), minLeft + Math.max(0, bounds.width - rect.width));
    const top = Math.min(Math.max(rect.top - parent.top - content.clientTop, minTop), minTop + Math.max(0, bounds.height - rect.height));
    dialog.style.left = `${left}px`;
    dialog.style.top = `${top}px`;
  };

  const setDockPosition = (position: DockPosition, persist: boolean) => {
    currentPosition = position;
    content.classList.toggle('dock-right', position === 'right');
    content.classList.toggle('dock-bottom', position === 'bottom');
    content.classList.toggle('dock-hidden', position === 'hidden');
    metrics.classList.toggle('is-right', position === 'right');
    metrics.classList.toggle('is-bottom', position === 'bottom');
    metrics.hidden = position === 'hidden';
    rootEl.querySelectorAll<HTMLElement>('[data-cad-dock-position]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.cadDockPosition === position));
    });
    if (persist) {
      try {
        window.localStorage.setItem(options.storageKey, position);
      } catch (error) {
        console.warn('CAD workbench could not save the dock position.', error);
      }
    }
    clampDialog();
    if (persist) options.onResize();
  };

  const defaultPosition: DockPosition = content.classList.contains('dock-bottom') ? 'bottom' : 'right';
  let initialPosition: DockPosition = tablet.matches ? 'bottom' : defaultPosition;
  let hasSavedPosition = false;
  try {
    const stored = window.localStorage.getItem(options.storageKey);
    if (stored === 'right' || stored === 'bottom' || stored === 'hidden') {
      initialPosition = stored;
      hasSavedPosition = true;
    }
    else if (stored !== null) console.warn('CAD workbench ignored an invalid saved dock position.', stored);
  } catch (error) {
    console.warn('CAD workbench could not read the dock position.', error);
  }
  setDockPosition(initialPosition, false);

  const onTabletChange = () => {
    if (!hasSavedPosition) {
      setDockPosition(tablet.matches ? 'bottom' : defaultPosition, false);
      options.onResize();
    }
  };
  tablet.addEventListener('change', onTabletChange);

  const selectTab = (name: string) => {
    const tabs = Array.from(rootEl.querySelectorAll<HTMLElement>('[data-cad-tab]'));
    if (!tabs.some((tab) => tab.dataset.cadTab === name)) return;
    tabs.forEach((tab) => {
      const selected = tab.dataset.cadTab === name;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    rootEl.querySelectorAll<HTMLElement>('[data-cad-panel]').forEach((panel) => {
      panel.hidden = panel.dataset.cadPanel !== name;
    });
  };

  const initialTab = rootEl.querySelector<HTMLElement>('[data-cad-tab][aria-selected="true"]')
    ?? rootEl.querySelector<HTMLElement>('[data-cad-tab]');
  if (initialTab?.dataset.cadTab) selectTab(initialTab.dataset.cadTab);

  const setDialogOpen = (open: boolean) => {
    dialog.hidden = !open;
    rootEl.querySelectorAll<HTMLElement>('[data-cad-dialog-open]').forEach((button) => {
      button.setAttribute('aria-expanded', String(open));
    });
    if (open) clampDialog();
    else {
      stopDrag();
      if (opener?.isConnected) opener.focus();
      opener = null;
    }
  };
  setDialogOpen(!dialog.hidden);

  const onClick = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    const target = event.target.closest<HTMLElement>(
      '[data-cad-dock-position], [data-cad-tab], [data-cad-dialog-open], [data-cad-dialog-close]',
    );
    if (!target || !rootEl.contains(target)) return;
    const position = target.dataset.cadDockPosition;
    if (position === 'right' || position === 'bottom' || position === 'hidden') {
      const nextPosition = position !== 'hidden' && currentPosition === position ? 'hidden' : position;
      const restoreFocus = nextPosition === 'hidden' && metrics.contains(target)
        ? Array.from(rootEl.querySelectorAll<HTMLElement>('[data-cad-dock-position]'))
          .find((button) => button.dataset.cadDockPosition === position && !metrics.contains(button))
        : null;
      hasSavedPosition = true;
      setDockPosition(nextPosition, true);
      restoreFocus?.focus();
    }
    else if (target.hasAttribute('data-cad-dialog-open')) {
      opener = target;
      const tab = target.dataset.cadDialogOpen;
      const selectedTab = rootEl.querySelector<HTMLElement>('[data-cad-tab][aria-selected="true"]');
      if (target.hasAttribute('data-cad-dialog-toggle') && !dialog.hidden && selectedTab?.dataset.cadTab === tab) {
        setDialogOpen(false);
      } else {
        if (tab) selectTab(tab);
        setDialogOpen(true);
      }
    } else if (target.dataset.cadTab) selectTab(target.dataset.cadTab);
    else if (target.hasAttribute('data-cad-dialog-close')) setDialogOpen(false);
  };

  const onPointerDown = (event: PointerEvent) => {
    if (dialog.hasAttribute('data-cad-docked') || !desktop.matches || event.pointerType !== 'mouse' || event.button !== 0 || drag || dialog.hidden) return;
    if (!(event.target instanceof Element) || !header.contains(event.target)) return;
    if (event.target.closest('button, a, input, select, textarea, [data-cad-no-drag]')) return;
    const parent = content.getBoundingClientRect();
    const rect = dialog.getBoundingClientRect();
    drag = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: rect.left - parent.left - content.clientLeft,
      top: rect.top - parent.top - content.clientTop,
    };
    header.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  const onPointerMove = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (!desktop.matches) {
      stopDrag();
      return;
    }
    dialog.style.left = `${drag.left + event.clientX - drag.x}px`;
    dialog.style.top = `${drag.top + event.clientY - drag.y}px`;
    clampDialog();
  };

  const onPointerEnd = (event: PointerEvent) => {
    if (drag?.pointerId === event.pointerId) stopDrag();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!(event.target instanceof HTMLElement) || !rootEl.contains(event.target)) return;
    if (!event.target.hasAttribute('data-cad-tab')) return;
    const tabs = Array.from(rootEl.querySelectorAll<HTMLElement>('[data-cad-tab]'));
    const index = tabs.indexOf(event.target);
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;
    const tab = tabs[next];
    if (tab?.dataset.cadTab) {
      event.preventDefault();
      selectTab(tab.dataset.cadTab);
      tab.focus();
    }
  };

  const observer = new ResizeObserver(() => {
    clampDialog();
    options.onResize();
  });
  observer.observe(viewport);
  document.addEventListener('click', onClick);
  document.addEventListener('pointerdown', onPointerDown);
  document.addEventListener('pointermove', onPointerMove);
  document.addEventListener('pointerup', onPointerEnd);
  document.addEventListener('pointercancel', onPointerEnd);
  document.addEventListener('lostpointercapture', onPointerEnd);
  document.addEventListener('keydown', onKeyDown);

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    stopDrag();
    observer.disconnect();
    tablet.removeEventListener('change', onTabletChange);
    document.removeEventListener('click', onClick);
    document.removeEventListener('pointerdown', onPointerDown);
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerEnd);
    document.removeEventListener('pointercancel', onPointerEnd);
    document.removeEventListener('lostpointercapture', onPointerEnd);
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('astro:before-swap', destroy);
    if (instances.get(rootEl) === destroy) instances.delete(rootEl);
  };
  instances.set(rootEl, destroy);
  document.addEventListener('astro:before-swap', destroy);
  return destroy;
}
