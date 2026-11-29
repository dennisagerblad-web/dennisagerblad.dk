import { stopTimelineMotion } from './timeline-ui.js?v=20261129-timeline-popup-flow';

const pages = new Map([
  ['/performance/bol-mig-i-mit-numsehul/', 'Bol Mig I Mit Numsehul'],
  ['/video/danmark-har-talent/', 'Dennis Agerblad Band i Danmark har talent'],
  ['/video/koebenhavns-vaerste-trash-drag/', 'Københavns værste trashdrag'],
  ['/kunst/trashdrag/', 'Trashdrag på Listaskálin'],
  ['/musik/sproghoved-malhovd/', 'Sproghoved / Málhøvd'],
]);
const closeMessage = 'dennis-close-landing';

if (window.parent !== window && pages.has(location.pathname)) {
  const requestClose = () => window.parent.postMessage({ type: closeMessage }, location.origin);
  for (const back of document.querySelectorAll('a.back, body > header > a')) {
    back.addEventListener('click', event => {
      event.preventDefault();
      requestClose();
    });
  }
  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    requestClose();
  });
  document.addEventListener('click', event => {
    const anchor = event.target.closest('a[href^="#"]');
    const target = anchor && document.getElementById(anchor.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: 'smooth' });
  });
  for (const link of document.querySelectorAll('a[href^="https://www.youtube.com/"]')) {
    link.target = '_blank';
    link.rel = 'noopener';
  }
} else {
  const root = document.getElementById('root');
  if (root) installLandingPages(root);
}

function installLandingPages(root) {
  function installExhibitionLink() {
    const paragraph = root.querySelector('.section-5 .calendar-biography p:nth-child(4)');
    if (!paragraph || paragraph.querySelector('[data-trashdrag-link]')) return;
    const link = document.createElement('a');
    link.href = '/kunst/trashdrag/';
    link.textContent = 'Trashdrag på Listaskálin';
    link.dataset.trashdragLink = '';
    link.style.cssText = 'color:inherit;text-decoration:underline;text-underline-offset:3px';
    paragraph.append(' ', link);
  }
  new MutationObserver(installExhibitionLink).observe(root, { childList: true, subtree: true });
  installExhibitionLink();

  let panel;
  function close() {
    if (!panel) return;
    const { dialog, opener, restore, scrollRestoration } = panel;
    panel = null;
    dialog.close();
    dialog.remove();
    opener.focus({ preventScroll: true });
    if (restore) {
      restore();
      requestAnimationFrame(restore);
      history.scrollRestoration = scrollRestoration;
    }
  }
  function back() {
    if (panel && history.state?.dennisLandingPanel) history.back();
    else close();
  }

  document.addEventListener('click', event => {
    const opener = event.target.closest('a[href]');
    if (event.defaultPrevented || !opener || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const url = new URL(opener.href);
    const title = url.origin === location.origin && pages.get(url.pathname);
    if (!title) return;
    event.preventDefault();
    if (panel) return;

    const fromTimeline = !!opener.closest('.section-5');
    const section = fromTimeline ? 'Tidslinjen' : (opener.closest('.section-1') ? 'Video' : 'siden');
    const restore = timelineReturn(opener);
    const scrollRestoration = history.scrollRestoration;
    if (restore) {
      history.scrollRestoration = 'manual';
      // A year selected before scrolling to the opener is no longer the reading position.
      if (location.hash.startsWith('#timeline-')) history.replaceState(history.state, '', location.pathname + location.search);
    }
    const dialog = document.createElement('dialog');
    dialog.className = 'landing-page-dialog';
    if (fromTimeline && url.pathname === '/video/koebenhavns-vaerste-trash-drag/') dialog.classList.add('timeline-landing-popup');
    dialog.setAttribute('aria-label', title);
    const frame = document.createElement('iframe');
    frame.title = `${title} – tilbage til ${section}`;
    frame.allow = 'fullscreen; autoplay; encrypted-media; picture-in-picture';
    const childUrl = new URL(url);
    childUrl.searchParams.set('from', section);
    frame.src = childUrl.href;
    panel = { dialog, frame, opener, restore, scrollRestoration };
    dialog.addEventListener('cancel', event => { event.preventDefault(); back(); });
    dialog.addEventListener('click', event => { if (event.target === dialog) back(); });
    history.pushState({ ...history.state, dennisLandingPanel: true }, '', url.href);
    dialog.append(frame);
    document.body.append(dialog);
    dialog.showModal();
  }, true);
  window.addEventListener('message', event => {
    if (event.origin === location.origin && event.source === panel?.frame.contentWindow && event.data?.type === closeMessage) back();
  });
  window.addEventListener('popstate', event => { if (!event.state?.dennisLandingPanel) close(); });
}

function timelineReturn(opener) {
  const scroller = opener.closest('.section-5 .archive-scroll');
  if (!scroller) return null;
  stopTimelineMotion();
  const anchor = opener.closest('.life-event') || opener;
  const controls = scroller.querySelector('.timeline-controls');
  const offset = anchor.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
  return () => {
    if (!anchor.isConnected || !scroller.isConnected) return;
    const bounds = scroller.getBoundingClientRect();
    const minimum = Math.max(0, (controls?.getBoundingClientRect().bottom || bounds.top) - bounds.top) + 12;
    const target = offset >= minimum && offset < bounds.height - 32 ? offset : minimum;
    scroller.scrollTo({ top: scroller.scrollTop + anchor.getBoundingClientRect().top - bounds.top - target, behavior: 'instant' });
  };
}
