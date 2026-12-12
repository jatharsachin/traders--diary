import { useLayoutEffect, useRef } from 'react';

const glide = 'cubic-bezier(.3, 0, .2, 1)';
const enabled = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// One delegated listener, at most one read/write per frame, no React updates.
export function installMotion() {
  let frame = 0;
  function follow(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLElement>('button.btn, button.tdp-btn');
    if (!button || !enabled()) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (!button.isConnected) return;
      const rect = button.getBoundingClientRect();
      button.style.setProperty('--shine-x', (event.clientX - rect.left) + 'px');
      button.style.setProperty('--shine-y', (event.clientY - rect.top) + 'px');
    });
  }
  // Native picker keys (including Escape and type-ahead) belong to the picker,
  // not the surrounding dialog or the app's window-level shortcuts.
  function protectPicker(event: KeyboardEvent) {
    if (event.target instanceof Element && event.target.closest('select:open')) {
      event.stopPropagation();
    }
  }
  if (CSS.supports('selector(select:open)')) document.addEventListener('keydown', protectPicker, true);
  document.addEventListener('pointermove', follow, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    document.removeEventListener('keydown', protectPicker, true);
    document.removeEventListener('pointermove', follow);
  };
}

// One persistent track glides between tabs, including across rows on mobile.
export function positionDashboardTab(button: HTMLButtonElement | null) {
  const group = button?.parentElement;
  if (!button || !group || typeof ResizeObserver === 'undefined') return;
  function position() {
    if (!button || !group) return;
    group.style.setProperty('--tab-x', button.offsetLeft + 'px');
    group.style.setProperty('--tab-y', button.offsetTop + 'px');
    group.style.setProperty('--tab-width', button.offsetWidth + 'px');
    group.style.setProperty('--tab-height', button.offsetHeight + 'px');
  }
  group.classList.add('tab-track');
  position();
  const observer = new ResizeObserver(position);
  observer.observe(group);
  group.querySelectorAll('button').forEach(tab => observer.observe(tab));
  return () => observer.disconnect();
}

// Only the selected button receives this ref. Animate the backing, leaving labels in place.
const previous = new WeakMap<HTMLElement, HTMLElement>();
export function slideSelection(button: HTMLButtonElement | null) {
  const group = button?.parentElement;
  if (!button || !group) return;
  const old = previous.get(group);
  previous.set(group, button);
  if (!old || old === button || old.parentElement !== group || !enabled()) return;
  const a = old.getBoundingClientRect();
  const b = button.getBoundingClientRect();
  if (!a.width || !b.width) return;
  button.style.setProperty('--from-x', (a.left - b.left) + 'px');
  button.style.setProperty('--from-y', (a.top - b.top) + 'px');
  button.style.setProperty('--from-width', a.width + 'px');
  // Reuse each control's own fill, including profit/loss and neutral filters.
  const fill = button.style.backgroundColor || button.style.background;
  if (fill) button.style.setProperty('--pill-fill', fill);
  if (button.style.color) button.style.setProperty('--pill-ink', button.style.color);
  button.classList.add('motion-slide');
  const clear = () => {
    button.classList.remove('motion-slide');
    for (const key of ['--pill-fill', '--pill-ink', '--from-x', '--from-y', '--from-width']) {
      button.style.removeProperty(key);
    }
  };
  const timer = window.setTimeout(clear, 275);
  return () => { clearTimeout(timer); clear(); };
}

export function revealTheme(button: HTMLElement, apply: () => void) {
  if (!enabled() || !document.startViewTransition || document.documentElement.classList.contains('theme-reveal')) {
    apply();
    return;
  }
  const { left, top, width, height } = button.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const root = document.documentElement;
  root.style.setProperty('--reveal-center', x + 'px ' + y + 'px');
  root.style.setProperty('--reveal-radius', Math.ceil(radius) + 'px');
  root.classList.add('theme-reveal');
  const transition = document.startViewTransition(apply);
  void transition.ready.catch(() => { /* Skipped if the tab becomes hidden. */ });
  const clear = () => {
    root.classList.remove('theme-reveal');
    root.style.removeProperty('--reveal-center');
    root.style.removeProperty('--reveal-radius');
  };
  void transition.finished.then(clear, clear);
}

// React 19 ref cleanup. The actual unmount stays synchronous. Only the inert,
// detached visual survives briefly, without a second mounted form or any timers in React.
function exitRef(kind: 'dialog' | 'toast' | 'menu') {
  return (node: HTMLDivElement | null) => {
    if (!node) return;
    return () => {
      if (!enabled() || !node.isConnected || !node.animate || document.hidden) return;
      const rect = node.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const zIndex = getComputedStyle(node).zIndex;
      queueMicrotask(() => {
        if (node.isConnected || node.querySelector('iframe, video, audio, object, embed')) return;
        const layer = document.createElement('div');
        layer.inert = true;
        layer.className = 'motion-exit';
        Object.assign(layer.style, {
          left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px',
          height: rect.height + 'px', zIndex: kind === 'toast' ? '999999' : zIndex,
        });
        layer.append(node);
        document.body.append(layer);
        const target = kind === 'dialog' ? node.firstElementChild : node;
        const timing = { duration: 165, easing: 'cubic-bezier(.4,0,.7,.3)', fill: 'forwards' as const };
        target?.animate([{ scale: '1' }, { scale: kind === 'menu' ? '.87' : '.955',
          translate: kind === 'toast' ? '0 -18px' : '0 5px' }], timing);
        const fade = layer.animate([{ opacity: 1 }, { opacity: 0 }], timing);
        fade.onfinish = fade.oncancel = () => layer.remove();
      });
    };
  };
}
export const exitDialog = exitRef('dialog');
export const exitMenu = exitRef('menu');
export const exitToast = exitRef('toast');

export function useRefreshMotion(filter: string) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!enabled()) return;
    const animation = ref.current?.animate?.([{ opacity: .68, translate: '0 4px' }, { opacity: 1, translate: 'none' }],
      { duration: 270, easing: 'ease-out' });
    return () => animation?.cancel();
  }, [filter]);
  return ref;
}

// Capture positions before the reorder, then invert the displacement before paint.
export function useWidgetMotion(layout: unknown) {
  const head = useRef<HTMLDivElement>(null);
  const before = useRef(new Map<Element, number>());
  function capture() {
    before.current.clear();
    if (!enabled()) return;
    const root = head.current?.parentElement;
    root?.querySelectorAll('.widget-editor > .widget-line, [data-widget] > *').forEach(el => {
      before.current.set(el, el.getBoundingClientRect().top);
    });
  }
  useLayoutEffect(() => {
    const animations: Animation[] = [];
    before.current.forEach((top, el) => {
      if (!el.isConnected) return;
      const dy = top - el.getBoundingClientRect().top;
      if (dy) animations.push(el.animate([{ translate: '0 ' + dy + 'px' }, { translate: 'none' }],
        { duration: 320, easing: glide }));
    });
    before.current.clear();
    return () => animations.forEach(animation => animation.cancel());
  }, [layout]);
  return { head, capture };
}
