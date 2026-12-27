(() => {
  'use strict';

  // Do not load analytics on development, preview or privacy-opt-out visits.
  const win = window;
  const doc = document;
  const live = win.location.protocol === 'https:' && win.location.hostname === 'macallan.space';
  const optedOut = () => win.navigator.globalPrivacyControl === true
    || win.navigator.doNotTrack === '1' || win.doNotTrack === '1';
  if (!live || optedOut()) return;

  const id = 'G-6VC2ZYYH4Q';
  const dataLayer = win.dataLayer = win.dataLayer || [];
  const gtag = win.gtag = function () { dataLayer.push(arguments); };
  // Preserve referral origin without forwarding paths, fragments, or parameters.
  let referrer = '';
  try {
    const parsed = new URL(doc.referrer);
    if (['http:', 'https:'].includes(parsed.protocol)) referrer = parsed.origin;
  } catch { /* direct visit */ }

  gtag('js', new Date());
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied'
  });
  gtag('config', id, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    page_location: win.location.origin + win.location.pathname,
    page_referrer: referrer,
    send_page_view: true
  });

  const tag = doc.createElement('script');
  tag.async = true;
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  doc.head.appendChild(tag);

  const sent = new Set();
  const projects = new Set(['dailyvoice', 'tavern', 'ai-review', 'workout', 'coverletter', 'soccer']);
  const sections = new Set(['about', 'work', 'ai', 'flagship', 'projects', 'contact']);
  const actions = new Set(['email', 'linkedin', 'github', 'project_github', 'say_hi', 'browse_work']);
  const scrollThresholds = [25, 50, 75, 90];
  function once(name, key, params) {
    const token = name + ':' + key;
    if (optedOut() || sent.has(token)) return;
    sent.add(token);
    gtag('event', name, params);
  }

  win.portfolioAnalytics = Object.freeze({
    projectExpanded(project) {
      if (projects.has(project)) once('project_expand', project, { project_id: project });
    },
    action(action) {
      if (actions.has(action)) once('portfolio_action', action, { action_id: action });
      // The native GA4 file_download event is the sole resume-click signal.
    },
    observeSections(root) {
      if (!('IntersectionObserver' in win)) return;
      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          const section = entry.target.closest('section')?.id;
          if (sections.has(section)) once('section_view', section, { section_id: section });
          observer.unobserve(entry.target);
        });
      }, { threshold: 0.5 });
      sections.forEach(section => {
        // Observe headings: long work/project sections may never be 50% visible.
        const heading = root.querySelector('#' + section + ' h2');
        if (heading) observer.observe(heading);
      });
    }
  });

  let scheduled = false;
  win.addEventListener('scroll', () => {
    if (scheduled) return;
    scheduled = true;
    win.requestAnimationFrame(() => {
      scheduled = false;
      const maxScroll = doc.documentElement.scrollHeight - win.innerHeight;
      if (maxScroll <= 0 || win.scrollY <= 0) return;
      const percent = 100 * win.scrollY / maxScroll;
      scrollThresholds.forEach(depth => {
        if (percent >= depth) once('portfolio_scroll', depth, { depth_percent: depth });
      });
    });
  }, { passive: true });
})();
