import { useEffect } from 'react';
import type { SiteLanguage } from '../types/cms';

declare global {
  interface Window {
    google?: {
      translate?: {
        TranslateElement?: {
          new (
            options: {
              pageLanguage: string;
              includedLanguages?: string;
              autoDisplay?: boolean;
            },
            elementId: string
          ): unknown;
          getInstance?: () => unknown;
        };
      };
    };
    __baoHanGoogleTranslateInit?: () => void;
    __baoHanGoogleTranslateInitialized?: boolean;
    __baoHanPendingTranslateLang?: string | null;
  }
}

const SCRIPT_ID = 'baohan-google-translate-script';
const ELEMENT_ID = 'google_translate_element';
const SCRIPT_TIMEOUT_MS = 6500;

const busyListeners = new Set<(busy: boolean) => void>();
const errorListeners = new Set<(failedLang: string) => void>();

let loadTimeoutId: number | null = null;
let pollTimerId: number | null = null;

function emitBusy(busy: boolean): void {
  busyListeners.forEach((fn) => fn(busy));
}

function emitError(failedLang: string): void {
  errorListeners.forEach((fn) => fn(failedLang));
}

function clearTimers(): void {
  if (loadTimeoutId !== null) {
    window.clearTimeout(loadTimeoutId);
    loadTimeoutId = null;
  }
  if (pollTimerId !== null) {
    window.clearTimeout(pollTimerId);
    pollTimerId = null;
  }
}

function isIpOrLocalhost(host: string): boolean {
  if (!host || host === 'localhost' || host === '127.0.0.1' || host === '::1') {
    return true;
  }
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
}

function getCookieDomainCandidates(host: string): string[] {
  if (isIpOrLocalhost(host)) return [];
  const parts = host.split('.').filter(Boolean);
  const domains: string[] = [];
  if (parts.length >= 2) {
    domains.push(`.${host}`);
  }
  // Also include parent domain (e.g. .kpsvn.com for baohanhotel.kpsvn.com) to clear any inherited cookie
  if (parts.length >= 3) {
    domains.push(`.${parts.slice(1).join('.')}`);
  }
  return Array.from(new Set(domains));
}

function clearGoogTransCookie(): void {
  if (typeof document === 'undefined') return;
  const expired = 'expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  document.cookie = `googtrans=; ${expired}`;
  const host = window.location.hostname;
  for (const domain of getCookieDomainCandidates(host)) {
    document.cookie = `googtrans=; ${expired}; domain=${domain}`;
  }
}

function setGoogTransCookie(langCode: string): void {
  if (typeof document === 'undefined') return;
  clearGoogTransCookie();
  if (!langCode || langCode.toLowerCase() === 'vi') {
    return;
  }
  const value = `/vi/${langCode}`;
  document.cookie = `googtrans=${value}; path=/`;
  const host = window.location.hostname;
  if (!isIpOrLocalhost(host) && host.includes('.')) {
    document.cookie = `googtrans=${value}; path=/; domain=.${host}`;
  }
}

function ensureTranslateContainer(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  let el = document.getElementById(ELEMENT_ID);
  if (!el) {
    el = document.createElement('div');
    el.id = ELEMENT_ID;
    el.className = 'notranslate';
    el.setAttribute('aria-hidden', 'true');
    // Keep in layout offscreen (never display:none, which prevents Google Translate combo rendering)
    el.style.position = 'fixed';
    el.style.left = '-9999px';
    el.style.top = '0px';
    el.style.width = '1px';
    el.style.height = '1px';
    el.style.overflow = 'hidden';
    el.style.opacity = '0.01';
    el.style.pointerEvents = 'none';
    document.body.appendChild(el);
  }
  return el;
}

function removeFailedScriptTag(): void {
  const existing = document.getElementById(SCRIPT_ID);
  if (existing) {
    existing.remove();
  }
}

function selectComboLanguage(combo: HTMLSelectElement, target: string): boolean {
  const normalizedTarget = target.toLowerCase();
  const matchedOption = Array.from(combo.options).find(
    (opt) => opt.value.toLowerCase() === normalizedTarget
  );
  if (!matchedOption) return false;

  combo.value = matchedOption.value;
  combo.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

function handleScriptFailure(failedLang: string): void {
  clearTimers();
  removeFailedScriptTag();
  if (!document.querySelector('select.goog-te-combo')) {
    window.__baoHanGoogleTranslateInitialized = false;
  }
  window.__baoHanPendingTranslateLang = null;
  clearGoogTransCookie();
  emitBusy(false);
  emitError(failedLang);
}

function initGoogleTranslateWidget(): void {
  const TranslateElement = window.google?.translate?.TranslateElement;
  if (!TranslateElement) return;

  ensureTranslateContainer();

  const alreadyHasCombo = Boolean(document.querySelector('select.goog-te-combo'));
  const alreadyHasInstance = Boolean(TranslateElement.getInstance?.());
  if (!window.__baoHanGoogleTranslateInitialized && !alreadyHasCombo && !alreadyHasInstance) {
    window.__baoHanGoogleTranslateInitialized = true;
    new TranslateElement(
      {
        pageLanguage: 'vi',
        autoDisplay: false,
      },
      ELEMENT_ID
    );
  }

  const pending = window.__baoHanPendingTranslateLang;
  if (pending && pending.toLowerCase() !== 'vi') {
    waitForComboAndSelect(pending);
  } else {
    clearTimers();
    emitBusy(false);
  }
}

function ensureGoogleTranslateScriptLoaded(targetLang: string): void {
  if (typeof document === 'undefined') return;
  ensureTranslateContainer();
  window.__baoHanGoogleTranslateInit = initGoogleTranslateWidget;

  if (window.google?.translate?.TranslateElement) {
    initGoogleTranslateWidget();
    return;
  }

  emitBusy(true);

  if (loadTimeoutId !== null) {
    window.clearTimeout(loadTimeoutId);
  }
  loadTimeoutId = window.setTimeout(() => {
    const combo = document.querySelector<HTMLSelectElement>('select.goog-te-combo');
    if (!combo || combo.options.length === 0) {
      handleScriptFailure(targetLang);
    }
  }, SCRIPT_TIMEOUT_MS);

  if (!document.getElementById(SCRIPT_ID)) {
    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.src =
      'https://translate.google.com/translate_a/element.js?cb=__baoHanGoogleTranslateInit';
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.onerror = () => {
      handleScriptFailure(targetLang);
    };
    document.head.appendChild(script);
  }
}

function waitForComboAndSelect(target: string): void {
  if (pollTimerId !== null) {
    window.clearTimeout(pollTimerId);
    pollTimerId = null;
  }

  let attempts = 0;
  const triggerCombo = () => {
    if (window.__baoHanPendingTranslateLang !== target) return;

    const combo = document.querySelector<HTMLSelectElement>('select.goog-te-combo');
    if (combo && combo.options.length > 0) {
      if (selectComboLanguage(combo, target)) {
        clearTimers();
        window.__baoHanPendingTranslateLang = null;
        emitBusy(false);
        return;
      }
    }

    attempts += 1;
    if (attempts < 40) {
      pollTimerId = window.setTimeout(triggerCombo, 150);
    } else {
      handleScriptFailure(target);
    }
  };

  triggerCombo();
}

export function getCurrentGoogleTranslateLang(): string {
  if (typeof document === 'undefined') return 'vi';
  const match = document.cookie.match(/(?:^|;\s*)googtrans=([^;]+)/);
  if (!match) return 'vi';
  const decoded = decodeURIComponent(match[1]);
  const parts = decoded.split('/').filter(Boolean);
  return parts[1] || 'vi';
}

export function buildGoogleTranslateWebUrl(targetLang: string): string {
  if (typeof window === 'undefined') return 'https://translate.google.com/';
  const currentUrl = window.location.href;
  return `https://translate.google.com/translate?sl=vi&tl=${encodeURIComponent(targetLang)}&u=${encodeURIComponent(currentUrl)}`;
}

export function applyGoogleTranslateLanguage(langCode: string): void {
  if (typeof document === 'undefined') return;
  const target = langCode.trim() || 'vi';
  setGoogTransCookie(target);

  if (target.toLowerCase() === 'vi') {
    clearTimers();
    window.__baoHanPendingTranslateLang = null;
    emitBusy(false);

    const bannerFrame = document.querySelector<HTMLIFrameElement>(
      'iframe.goog-te-banner-frame, iframe.VIpgJd-ZVi9od-ORHb-OEVmcd'
    );
    try {
      const restoreBtn = bannerFrame?.contentDocument?.querySelector<HTMLElement>(
        '[id$=".restore"], button[id*="restore"]'
      );
      if (restoreBtn) {
        restoreBtn.click();
        return;
      }
    } catch {
      // Cross-origin banner iframe ignored; fall back cleanly
    }

    const combo = document.querySelector<HTMLSelectElement>('select.goog-te-combo');
    if (combo) {
      combo.value = '';
      combo.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (
      document.documentElement.classList.contains('translated-ltr') ||
      document.documentElement.classList.contains('translated-rtl')
    ) {
      window.location.reload();
    }
    return;
  }

  window.__baoHanPendingTranslateLang = target;
  ensureGoogleTranslateScriptLoaded(target);
  waitForComboAndSelect(target);
}

interface GoogleTranslateBridgeProps {
  languages?: SiteLanguage[];
  onScriptError?: (failedLang: string) => void;
  onTranslatingChange?: (busy: boolean) => void;
}

export function GoogleTranslateBridge({
  onScriptError,
  onTranslatingChange,
}: GoogleTranslateBridgeProps) {
  useEffect(() => {
    const handleBusy = (busy: boolean) => {
      onTranslatingChange?.(busy);
    };
    const handleErr = (failedLang: string) => {
      onScriptError?.(failedLang);
    };

    busyListeners.add(handleBusy);
    errorListeners.add(handleErr);

    // Lazy-load: ONLY inject Google Translate script on mount if the visitor already chose a non-Vietnamese language
    const activeLang = getCurrentGoogleTranslateLang();
    if (activeLang && activeLang.toLowerCase() !== 'vi') {
      window.__baoHanPendingTranslateLang = activeLang;
      ensureGoogleTranslateScriptLoaded(activeLang);
    }

    return () => {
      busyListeners.delete(handleBusy);
      errorListeners.delete(handleErr);
    };
  }, [onScriptError, onTranslatingChange]);

  return null;
}
