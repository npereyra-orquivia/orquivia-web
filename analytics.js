// Load the Google tag only after an affirmative analytics choice.
(() => {
  'use strict';

  const banner = document.querySelector('[data-analytics-consent]');
  const preferences = document.querySelector('[data-analytics-preferences]');
  const measurementId = banner?.dataset.measurementId;
  if (!/^G-[A-Z0-9]+$/.test(measurementId || '') || location.origin !== 'https://orquivia.com') return;

  const storageKey = 'orquiviaAnalyticsConsent';
  const maxAge = 180 * 24 * 60 * 60;
  const disableKey = 'ga-disable-' + measurementId;
  let choice;
  let analyticsStarted = false;
  let openedFromPreferences = false;

  const storedChoice = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved?.expires > Date.now() && ['granted', 'denied'].includes(saved.choice)) {
        return saved.choice;
      }
    } catch {
      // Analytics also works with a page-only choice if browser storage is unavailable.
    }
    return null;
  };

  const deleteAnalyticsCookies = () => {
    for (const name of ['_ga', '_ga_' + measurementId.slice(2)]) {
      const expired = name + '=; Max-Age=0; Path=/; Secure';
      document.cookie = expired;
      document.cookie = expired + '; Domain=orquivia.com';
    }
  };

  const pageInfo = () => {
    const address = new URL(location.href);
    const source = address.searchParams.get('utm_source')?.toLowerCase();
    const aiSources = new Set([
      'chatgpt.com', 'chatgpt', 'perplexity.ai', 'perplexity', 'copilot.microsoft.com',
      'copilot', 'claude.ai', 'claude', 'gemini.google.com', 'gemini', 'chat.deepseek.com',
    ]);
    address.search = '';
    address.hash = '';
    if (aiSources.has(source)) {
      address.searchParams.set('utm_source', source === 'chatgpt' ? 'chatgpt.com' : source);
      address.searchParams.set('utm_medium', 'referral');
    }

    let referrer = '';
    if (document.referrer) {
      const previous = new URL(document.referrer);
      if (['https:', 'http:'].includes(previous.protocol)) {
        referrer = previous.origin;
      }
    }

    return { page_location: address.href, page_referrer: referrer };
  };

  const startAnalytics = () => {
    if (analyticsStarted) return;
    analyticsStarted = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };

    const consent = {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    };
    window.gtag('consent', 'default', { ...consent, analytics_storage: 'denied' });
    window.gtag('consent', 'update', consent);
    window.gtag('js', new Date());
    window.gtag('config', measurementId, {
      ...pageInfo(),
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_expires: maxAge,
      cookie_update: false,
    });

    const tag = document.createElement('script');
    tag.async = true;
    tag.referrerPolicy = 'origin';
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
    document.head.append(tag);
  };

  const applyChoice = value => {
    choice = value;
    window[disableKey] = value !== 'granted';
    if (value === 'granted') startAnalytics();
    else deleteAnalyticsCookies();
    banner.hidden = value !== null;
  };

  banner.querySelectorAll('[data-analytics-choice]').forEach(button => {
    button.addEventListener('click', () => {
      const selected = button.dataset.analyticsChoice;
      try {
        localStorage.setItem(storageKey, JSON.stringify({
          choice: selected,
          expires: Date.now() + maxAge * 1000,
        }));
      } catch {
        // The visitor's decision still applies to this page.
      }
      applyChoice(selected);
      if (openedFromPreferences) preferences.focus({ preventScroll: true });
      openedFromPreferences = false;
    });
  });

  preferences.hidden = false;
  preferences.addEventListener('click', () => {
    openedFromPreferences = true;
    banner.hidden = false;
    banner.querySelector('[data-analytics-choice="denied"]').focus({ preventScroll: true });
  });
  banner.addEventListener('keydown', event => {
    if (event.key === 'Escape' && openedFromPreferences && choice !== null) {
      banner.hidden = true;
      preferences.focus({ preventScroll: true });
      openedFromPreferences = false;
    }
  });

  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) applyChoice(storedChoice());
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) applyChoice(storedChoice());
  });
  applyChoice(storedChoice());
})();
