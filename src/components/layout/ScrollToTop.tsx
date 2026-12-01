import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

function scrollToHashTarget(targetId: string, behavior: ScrollBehavior): boolean {
  const element = document.getElementById(targetId);
  if (!element) return false;

  const header = document.querySelector('header');
  const headerHeight = header ? header.getBoundingClientRect().height : 76;
  const stickyOffset = headerHeight + 20;
  const targetTop = Math.max(0, element.getBoundingClientRect().top + window.scrollY - stickyOffset);

  window.scrollTo({ top: targetTop, behavior });
  return true;
}

export function ScrollToTop() {
  const { pathname, hash, key } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    const targetId = decodeURIComponent(hash.slice(1)).trim();
    if (!targetId) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = prefersReduced ? 'auto' : 'smooth';

    let rafId = 0;
    let settleTimer = 0;
    let attempts = 0;
    const maxAttempts = 20;

    const tryScroll = () => {
      attempts += 1;
      const found = document.getElementById(targetId);
      if (found) {
        // Brief settle wait lets route transitions and mobile drawer scroll-unlock finish cleanly.
        settleTimer = window.setTimeout(() => {
          scrollToHashTarget(targetId, behavior);
        }, 60);
        return;
      }

      if (attempts < maxAttempts) {
        rafId = window.requestAnimationFrame(tryScroll);
      }
    };

    rafId = window.requestAnimationFrame(tryScroll);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (settleTimer) window.clearTimeout(settleTimer);
    };
  }, [pathname, hash, key]);

  return null;
}
