import { useEffect, type RefObject } from 'react';

/** Optional viewport enhancement: nothing is hidden until a real animation starts. */
export function useContentReveal(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver !== 'function' || typeof MutationObserver !== 'function' || typeof Element.prototype.animate !== 'function') return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const seen = new WeakSet<Element>();
    const observed = new Set<HTMLElement>();
    const active = new Map<HTMLElement, { animations: Animation[]; timeout: number }>();
    const finish = (element: HTMLElement) => {
      const entry = active.get(element);
      if (!entry) return;
      active.delete(element);
      window.clearTimeout(entry.timeout);
      entry.animations.forEach(animation => animation.cancel());
    };
    let observer: IntersectionObserver;
    const onEnter: IntersectionObserverCallback = entries => {
      const entering = entries.filter(entry => entry.isIntersecting && !seen.has(entry.target))
        .map(entry => entry.target as HTMLElement)
        .sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
      entering.forEach((element, index) => {
        seen.add(element);
        observed.delete(element);
        observer.unobserve(element);
        if (motion.matches || !element.isConnected || element.contains(document.activeElement)) return;
        const delay = entering.length > 1 ? Math.min(40 + index * 140, 360) : 0;
        const animations: Animation[] = [];
        try {
          animations.push(element.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: 700, delay, easing: 'ease-in-out', fill: 'backwards',
          }));
          animations.push(element.animate([{ translate: '0 22px' }, { translate: '0 0' }], {
            duration: 1100, delay, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'backwards',
          }));
          // A stalled/cancelled animation must never leave content hidden.
          active.set(element, { animations, timeout: window.setTimeout(() => finish(element), delay + 1250) });
          animations[1].onfinish = () => finish(element);
          animations.forEach(animation => { animation.oncancel = () => finish(element); });
        } catch {
          animations.forEach(animation => animation.cancel());
        }
      });
    };
    try {
      observer = new IntersectionObserver(onEnter, { threshold: 0.05, rootMargin: '0px 0px -30px 0px' });
    } catch { return; }

    const observe = (node: Element) => {
      const candidates = [...(node.matches('[data-reveal]') ? [node] : []), ...node.querySelectorAll('[data-reveal]')];
      candidates.forEach(element => {
        if (!(element instanceof HTMLElement) || seen.has(element) || observed.has(element)) return;
        if (motion.matches) { seen.add(element); return; }
        try { observer.observe(element); observed.add(element); } catch { /* Keep this target visible. */ }
      });
    };
    observe(root);
    let mutations: MutationObserver;
    const onMutation: MutationCallback = records => {
      records.forEach(record => record.addedNodes.forEach(node => {
        if (node instanceof Element) observe(node);
      }));
      observed.forEach(element => {
        if (!element.isConnected) { observer.unobserve(element); observed.delete(element); }
      });
      active.forEach((_, element) => { if (!element.isConnected) finish(element); });
    };
    try {
      mutations = new MutationObserver(onMutation);
      mutations.observe(root, { childList: true, subtree: true });
    } catch {
      observer.disconnect();
      active.forEach((_, element) => finish(element));
      return;
    }
    const revealInteraction = (event: Event) => {
      if (!(event.target instanceof Element)) return;
      for (let element = event.target.closest<HTMLElement>('[data-reveal]'); element && root.contains(element);
        element = element.parentElement?.closest<HTMLElement>('[data-reveal]') ?? null) {
        seen.add(element);
        observed.delete(element);
        observer.unobserve(element);
        finish(element);
      }
    };
    const reduce = () => {
      if (!motion.matches) return;
      active.forEach((_, element) => finish(element));
      observed.forEach(element => { seen.add(element); observer.unobserve(element); });
      observed.clear();
    };
    root.addEventListener('focusin', revealInteraction);
    root.addEventListener('pointerdown', revealInteraction, true);
    motion.addEventListener('change', reduce);
    return () => {
      observer.disconnect();
      mutations.disconnect();
      root.removeEventListener('focusin', revealInteraction);
      root.removeEventListener('pointerdown', revealInteraction, true);
      motion.removeEventListener('change', reduce);
      active.forEach((_, element) => finish(element));
    };
  }, [rootRef]);
}
