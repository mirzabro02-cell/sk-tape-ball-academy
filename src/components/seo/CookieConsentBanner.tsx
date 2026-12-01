import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

const CONSENT_KEY = 'sk_academy_optional_analytics_consent';
const OPEN_SETTINGS_EVENT = 'sk-academy:open-cookie-settings';
type ConsentChoice = 'accepted' | 'rejected';

declare global {
  interface Window {
    dataLayer?: unknown[][];
    gtag?: (...args: unknown[]) => void;
  }
}

function clearGoogleAnalyticsCookies() {
  document.cookie.split(';').forEach((cookie) => {
    const name = cookie.split('=')[0]?.trim();
    if (!name || !name.startsWith('_ga')) return;
    document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax`;
  });
}

export function CookieConsentBanner() {
  const { pathname } = useLocation();
  const [choice, setChoice] = useState<ConsentChoice | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    let savedChoice: string | null = null;
    try {
      savedChoice = window.localStorage.getItem(CONSENT_KEY);
    } catch {
      savedChoice = null;
    }
    if (savedChoice === 'accepted' || savedChoice === 'rejected') {
      setChoice(savedChoice);
      setIsVisible(false);
    } else {
      setIsVisible(true);
    }
  }, []);

  useEffect(() => {
    const openSettings = () => setIsVisible(true);
    window.addEventListener(OPEN_SETTINGS_EVENT, openSettings);
    return () => window.removeEventListener(OPEN_SETTINGS_EVENT, openSettings);
  }, []);

  useEffect(() => {
    const measurementId = import.meta.env.VITE_GA_MEASUREMENT_ID?.trim();
    if (
      choice !== 'accepted' ||
      !measurementId ||
      !/^G-[A-Z0-9]+$/i.test(measurementId) ||
      document.querySelector('script[data-sk-academy-analytics]')
    ) {
      return;
    }

    window.dataLayer = window.dataLayer ?? [];
    window.gtag = window.gtag ?? ((...args: unknown[]) => window.dataLayer?.push(args));
    window.gtag('js', new Date());
    window.gtag('config', measurementId, { send_page_view: false });

    const script = document.createElement('script');
    script.async = true;
    script.dataset.skAcademyAnalytics = 'true';
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    document.head.appendChild(script);
  }, [choice]);

  useEffect(() => {
    if (choice !== 'accepted' || pathname.startsWith('/sk-portal')) return;
    window.gtag?.('event', 'page_view', { page_path: pathname });
  }, [choice, pathname]);

  function saveChoice(nextChoice: ConsentChoice) {
    try {
      window.localStorage.setItem(CONSENT_KEY, nextChoice);
    } catch {
      // Keep this choice for the current page session if browser storage is unavailable.
    }

    if (nextChoice === 'rejected') {
      window.gtag?.('consent', 'update', { analytics_storage: 'denied' });
      document.querySelector('script[data-sk-academy-analytics]')?.remove();
      clearGoogleAnalyticsCookies();
      window.gtag = undefined;
      window.dataLayer = undefined;
    }

    setChoice(nextChoice);
    setIsVisible(false);
  }

  if (!isVisible || pathname.startsWith('/sk-portal')) return null;

  return (
    <aside
      aria-label="Cookie and analytics preferences"
      className="fixed inset-x-3 bottom-3 z-[80] mx-auto max-w-4xl rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-[0_18px_55px_-18px_rgba(7,21,44,0.42)] dark:border-white/15 dark:bg-[#0F213B] sm:inset-x-6 sm:bottom-6 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-5"
    >
      <div className="mb-4 min-w-0 sm:mb-0">
        <h2 className="text-sm font-bold text-[#07152C] dark:text-white">Cookie settings</h2>
        <p className="mt-1 text-xs leading-relaxed text-[#475569] dark:text-[#B8C7DF]">
          Essential browser storage supports sign-in and preferences. Optional traffic analytics, if
          configured, load only after you accept.
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <button
          type="button"
          onClick={() => saveChoice('rejected')}
          className="min-h-10 rounded-[10px] border border-[#CBD5E1] px-3.5 text-xs font-semibold text-[#07152C] transition-colors hover:bg-[#F4F6FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B6508] dark:border-white/20 dark:text-white dark:hover:bg-white/5"
        >
          Reject Optional
        </button>
        <button
          type="button"
          onClick={() => saveChoice('accepted')}
          className="min-h-10 rounded-[10px] bg-[#D5A83C] px-4 text-xs font-bold text-[#07152C] transition-colors hover:bg-[#E4BC54] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B6508]"
        >
          Accept All
        </button>
      </div>
    </aside>
  );
}

export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT));
}
