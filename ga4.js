/* GA4 Standard: basic consent mode, no Google request before opt-in. */
(() => {
  'use strict';
  if (window.SiteStatistics) return;
  const script = document.currentScript;
  const measurementId = script?.dataset.measurementId;
  const site = script?.dataset.site;
  const preview = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (!/^G-[A-Z0-9]+$/.test(measurementId || '') || !/^[a-z0-9.-]+\.dk$/.test(site || '')) return;
  if (!preview && (location.protocol !== 'https:' || ![site, 'www.' + site].includes(location.hostname))) return;
  const analyticsAllowed = !navigator.globalPrivacyControl && navigator.doNotTrack !== '1';
  const consentCookie = `statistics-choice-${site.replaceAll('.', '-')}`;
  const consentMaxAge = 400 * 24 * 60 * 60;
  const consentScope = preview ? '' : `; Domain=${site}; Secure`;
  let consent = false, started = false, banner, preferenceButton, lastFocus, scrollOverflow, closingByChoice = false;
  const cleanUrl = (raw, base = location.href) => {
    if (!raw) return '';
    try {
      const url = new URL(raw, base);
      if (!['http:', 'https:'].includes(url.protocol)) return '';
      const route = url.searchParams.get('path');
      if (site === 'dunst.dk' && url.origin === location.origin && /\/archive\.html$/.test(url.pathname) &&
          route && /^\/dunst\/[a-z0-9_./-]+\.html?$/i.test(route) && !route.includes('..')) return url.origin + route;
      return url.origin + url.pathname;
    } catch { return ''; }
  };
  function readConsent() {
    const prefix = consentCookie + '=';
    const saved = document.cookie.split(';').map(value => value.trim()).find(value => value.startsWith(prefix));
    const choice = saved?.slice(prefix.length);
    return choice === 'granted' || choice === 'denied' ? choice : null;
  }
  function canSend() { return consent && analyticsAllowed; }
  function track(name, params = {}) {
    if (!canSend()) return;
    const data = {send_to: measurementId, ...params};
    if (preview) { window.dispatchEvent(new CustomEvent('statistics-preview', {detail:{name, params:data}})); return; }
    window.gtag?.('event', name, data);
  }
  function clearCookies() {
    const domains = ['', location.hostname, '.' + location.hostname.replace(/^www\./, '')];
    for (const item of document.cookie.split(';')) {
      const name = item.split('=')[0].trim();
      if (!/^_ga(?:_|$)|^_gid$|^_gat/.test(name)) continue;
      for (const domain of domains) document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax${domain ? '; domain='+domain : ''}`;
    }
  }
  function start() {
    if (started || !canSend()) return;
    started = true;
    if (preview) { track('page_view', {page_location:cleanUrl(location.href), page_title:document.title}); return; }
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function(){ window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {analytics_storage:'denied', ad_storage:'denied', ad_user_data:'denied', ad_personalization:'denied'});
    window.gtag('consent', 'update', {analytics_storage:'granted', ad_storage:'denied', ad_user_data:'denied', ad_personalization:'denied'});
    window.gtag('js', new Date());
    window.gtag('config', measurementId, {page_location:cleanUrl(location.href), page_referrer:cleanUrl(document.referrer), allow_google_signals:false, allow_ad_personalization_signals:false, cookie_flags:'SameSite=Lax;Secure'});
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(measurementId);
    document.head.append(tag);
  }
  function choose(choice) {
    const hadConsent = consent;
    consent = choice === 'granted' && analyticsAllowed;
    document.cookie = `${consentCookie}=${choice}; Max-Age=${consentMaxAge}; Path=/; SameSite=Lax${consentScope}`;
    closingByChoice = true;
    banner.close();
    document.documentElement.style.overflow = scrollOverflow;
    preferenceButton.hidden = false;
    if (consent && !hadConsent) {
      window['ga-disable-' + measurementId] = false;
      if (started) {
        if (!preview) window.gtag?.('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
        track('page_view', {page_location:cleanUrl(location.href), page_title:document.title});
      } else start();
    }
    else if (!consent) {
      if (started && !preview) {
        window['ga-disable-' + measurementId] = true;
        window.gtag?.('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
      }
      clearCookies();
    }
    if (lastFocus?.isConnected) lastFocus.focus({preventScroll:true});
    lastFocus = null;
    if (consent && !hadConsent) recordOpenFrames();
  }
  function show() {
    if (banner.open) return;
    lastFocus = banner.getRootNode().activeElement ?? document.activeElement;
    preferenceButton.hidden = true;
    scrollOverflow = document.documentElement.style.overflow;
    banner.showModal();
    document.documentElement.style.overflow = 'hidden';
    banner.querySelector('h2').focus({preventScroll:true});
  }
  function attachInteractions(doc) {
    doc.addEventListener('click', event => {
      const target = event.target?.nodeType === 1 ? event.target : null;
      const control = target?.closest('a,button,[role="button"],summary');
      if (!control || control.closest('[data-statistics-ignore],form') || control.matches('[disabled]')) return;
      if (control.closest('.menu-activist,.pispis-layout,.pispis-preview')) return;
      const href = control.getAttribute('href');
      const url = href ? cleanUrl(href, doc.baseURI) : '';
      const contact = /^(mailto|tel):/i.test(href || '');
      if (url && /\/pispis(?:[/.]|$)/i.test(new URL(url).pathname)) return;
      const publicControl = control.closest('.face-menu,.timeline-groups,#full-menu,.tunga-menu');
      const label = contact ? 'Kontakt' : publicControl
        ? (control.getAttribute('aria-label') || control.textContent || '').trim().replace(/\s+/g,' ').slice(0,100)
        : '';
      if (!url && !label) return;
      let destination = url || label;
      if (url) {
        const link = new URL(url);
        if (link.origin === location.origin) {
          const fragment = new URL(href, doc.baseURI).hash;
          destination = link.pathname + (/^#[a-z][a-z0-9_-]{0,59}$/i.test(fragment) ? fragment : '');
        }
      }
      const clickDestination = destination.slice(0,100);
      track('select_content', {
        content_type:contact ? 'contact' : url ? 'link' : 'menu',
        content_id:clickDestination,
        click_destination:clickDestination,
        page_location:cleanUrl(doc.location.href)
      });
    }, {capture:true});
    doc.addEventListener('play', event => {
      if (!['VIDEO','AUDIO'].includes(event.target?.tagName)) return;
      track(event.target.tagName === 'VIDEO' ? 'video_start' : 'audio_start', {content_id:cleanUrl(event.target.currentSrc),page_location:cleanUrl(doc.location.href)});
    }, {capture:true});
  }
  // The top document handles same-origin frames, including frames loaded before this script.
  try { if (window !== window.top && window.top.location.origin === location.origin) return; } catch { return; }
  const frameDocuments = new Map();
  function recordOpenFrames() {
    for (const [frame, doc] of frameDocuments) {
      if (!frame.isConnected || frame.contentDocument !== doc) { frameDocuments.delete(frame); continue; }
      track('page_view',{page_location:cleanUrl(doc.location.href),page_title:doc.title});
    }
  }
  function init() {
    if (!document.body || document.body.tagName === 'FRAMESET' || !analyticsAllowed) return;
    window.SiteStatistics = { showPreferences: show };
    // Section entry pages can return to the homepage without reloading the document.
    document.head.insertAdjacentHTML('beforeend', `<style>
      body:not(:has(#root > .ship:not(.has-section))) > #site-statistics-consent {
        --cookie-settings-display: none;
      }
    </style>`);
    const host = document.createElement('div');
    host.dataset.statisticsIgnore = '';
    host.id = 'site-statistics-consent';
    document.body.append(host);
    const root=host.attachShadow({mode:'open'});
    root.innerHTML = `<style>

      :host {
        all: initial;
        display: block;
        position: relative;
        z-index: 2147483000;
        font: 16px/1.5 Arial, sans-serif;
      }
      * { box-sizing: border-box; }
      [hidden] { display: none !important; }
      dialog {
        width: min(680px, calc(100vw - 32px));
        max-height: calc(100dvh - 32px);
        padding: 0;
        border: 0;
        border-radius: 16px;
        overflow: auto;
        color: #fff;
        background: #c8102e;
        box-shadow: 0 24px 80px rgba(0, 0, 0, .35);
        font: inherit;
      }
      dialog::backdrop { background: rgba(0, 0, 0, .72); }
      .content { padding: clamp(28px, 5vw, 48px); }
      h2 { margin: 0 0 22px; font-size: clamp(30px, 5vw, 42px); line-height: 1.1; }
      h2:focus { outline: none; }
      p { margin: 0 0 14px; font-size: clamp(17px, 2vw, 19px); }
      dialog a { color: inherit; text-decoration: underline; text-underline-offset: 3px; }
      .actions {
        display: flex;
        gap: 14px;
        padding: 24px clamp(28px, 5vw, 48px);
        border-top: 1px solid rgba(255, 255, 255, .35);
      }
      button { font: inherit; cursor: pointer; }
      .actions button {
        flex: 1;
        min-height: 54px;
        padding: 12px 18px;
        border: 0;
        border-radius: 999px;
        font-size: 16px;
        font-weight: 700;
      }
      .actions [data-choice="granted"] { color: #9d0c26; background: #fff; }
      .actions [data-choice="denied"] { color: #ededed; background: #686868; }
      .actions button:hover { filter: brightness(.94); }
      :is(button, a):focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
      @media (max-width: 520px) {
        .actions { flex-direction: column; gap: 10px; padding-top: 18px; }
        .actions button { width: 100%; }
      }
      .settings {
        display: var(--cookie-settings-display, block);
        position: fixed;
        inset: auto auto calc(8px + env(safe-area-inset-bottom)) calc(clamp(102px, 10vw, 140px) + env(safe-area-inset-left));
        min-height: 44px;
        padding: 0 4px;
        border: 0;
        color: #ff575f;
        background: transparent;
        font-size: 14px;
        text-decoration: underline;
      }
      .settings:focus-visible { outline-color: currentColor; }
    </style><dialog aria-modal="true" aria-labelledby="cookie-title" aria-describedby="cookie-copy">
      <div class="content">
        <h2 id="cookie-title" tabindex="-1">Cookies</h2>
        <div id="cookie-copy">
          <p>Jeg vil gerne se, hvordan folk klikker sig rundt på siden.</p>
          <p>Du kan ændre dit valg under Cookies nederst på forsiden.</p>
          <a href="https://policies.google.com/technologies/partner-sites?hl=da" target="_blank" rel="noopener noreferrer">Sådan behandler Google oplysninger</a>
        </div>
      </div>
      <div class="actions">
        <button type="button" data-choice="denied">Afvis Cookies</button>
        <button type="button" data-choice="granted">Accepter Cookies</button>
      </div>
    </dialog><button type="button" class="settings" hidden>Cookies</button>`;
    banner = root.querySelector('dialog');
    preferenceButton = root.querySelector('.settings');
    const [purpose, settingsHelp] = banner.querySelectorAll('#cookie-copy p');
    const policy = banner.querySelector('#cookie-copy a');
    const [reject, accept] = banner.querySelectorAll('.actions button');
    const danishCopy = [purpose, settingsHelp, policy, reject, accept].map(node => node.textContent);
    const englishCopy = [
      'I would like to see how people navigate the website.',
      'You can change your choice under Cookies at the bottom of the homepage.',
      'How Google uses information',
      'Reject cookies',
      'Accept cookies',
    ];
    function setCookieLanguage(language) {
      const english = language === 'en';
      host.lang = english ? 'en' : 'da';
      [purpose, settingsHelp, policy, reject, accept].forEach((node, index) => {
        node.textContent = (english ? englishCopy : danishCopy)[index];
      });
      policy.href = `https://policies.google.com/technologies/partner-sites?hl=${host.lang}`;
    }
    setCookieLanguage(window.DennisLanguage?.current || document.documentElement.lang);
    window.addEventListener('dennis-language-change', event => setCookieLanguage(event.detail.language));
    root.querySelectorAll('[data-choice]').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.choice)));
    preferenceButton.addEventListener('click', show);
    banner.addEventListener('cancel', event => event.preventDefault());
    root.addEventListener('keydown', event => { if (event.key === 'Escape' && banner.open) event.preventDefault(); }, true);
    banner.addEventListener('close', () => {
      if (!closingByChoice) { banner.showModal(); banner.querySelector('h2').focus({preventScroll:true}); }
      closingByChoice = false;
    });
    const choice=readConsent();
    consent=choice==='granted';
    start();
    const showForReview = preview && new URLSearchParams(location.search).get('cookie-preview') === '1';
    if (!choice || showForReview) show();
    else preferenceButton.hidden = false;
    attachInteractions(document);
    const seenFrames = new WeakSet();
    function attachFrame(frame) {
      try {
        const doc = frame.contentDocument;
        if (!doc || seenFrames.has(doc) || frame.contentWindow.location.origin !== location.origin) return;
        seenFrames.add(doc);
        attachInteractions(doc);
        // The embedded menu is navigation. Only content documents count as pages.
        if (!/\/tunga_menu\.html$/i.test(doc.location.pathname)) {
          frameDocuments.set(frame, doc);
          track('page_view',{page_location:cleanUrl(doc.location.href),page_title:doc.title});
        }
        doc.addEventListener('load',event=>{if (event.target?.tagName==='IFRAME') attachFrame(event.target);},true);
        doc.querySelectorAll('iframe').forEach(attachFrame);
      } catch {}
    }
    if (site === 'tungamusik.dk') {
      document.addEventListener('load',event=>{if(event.target?.tagName==='IFRAME') attachFrame(event.target);},true);
      document.querySelectorAll('iframe').forEach(attachFrame);
    }
    let previousPopup='';
    const observeContent=()=>{
      const popup=document.querySelector('.timeline-overlay .timeline-popup,.video-overlay [role="dialog"],.literature-overlay [role="dialog"]');
      const title=popup?.getAttribute('aria-label') || popup?.querySelector('h1,h2,h3')?.textContent || '';
      const date=popup?.querySelector('time[datetime],.timeline-popup-date[datetime]')?.getAttribute('datetime') || '';
      const key=popup ? title+'|'+date : '';
      if (key && key!==previousPopup) track('view_content',{content_type:'popup',content_id:key.slice(0,100),page_location:cleanUrl(location.href)});
      previousPopup=key;
    };
    let observerTimer;
    if (site === 'dennisagerblad.dk') {
      new MutationObserver(()=>{clearTimeout(observerTimer);observerTimer=setTimeout(observeContent,150);}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','aria-label','datetime']});
    }
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
