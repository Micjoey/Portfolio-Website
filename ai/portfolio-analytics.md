# Portfolio analytics conversion funnel

The live portfolio uses the existing GA4 property and directly loads the GA4 measurement ID in analytics.js. The original UA tag is removed. Preview/local hosts, Global Privacy Control and Do Not Track visitors do not load the analytics tag. Google Signals, ad personalization, and ad consent storage/data options are disabled. The page location excludes query and fragment; referrer is reduced to its HTTP(S) origin. No custom events read link URLs, visitor IDs, form values or other visitor data. GA4 standard collection still applies; a site-specific consent/notice mechanism, if required, is a separate configuration and review.

## GA4 reporting
- Acquisition: session source / medium, sessions, engaged sessions.
- Engagement: section_view (section_id), project_expand (project_id), portfolio_scroll (depth_percent). Each is counted once for each allowed value per page load.
- Intent: portfolio_action (action_id: browse_work, say_hi, email, linkedin, github, project_github). These are clicks, not proof of a message, external-site visit or project use.
- Resume: GA4 enhanced measurement native file_download filtered to the current portfolio résumé file (file_name / file_extension). Do not additionally count a custom résumé click. This measures links clicked, not confirmed PDF reads/download completions; direct PDF visits are not recorded by page JavaScript.

Register event-scoped custom dimensions for section_id, project_id and action_id; register depth_percent as an event-scoped dimension or custom metric as appropriate for the intended aggregation (threshold values are categorical). In an open funnel, use session start, any engagement event, then intent events or file_download; filter the latter to the résumé file. Use distinct users or sessions as denominators, not raw event sums. Report separate résumé-click and contact/GitHub/LinkedIn-click outcomes and source / medium, avoiding double-counting. Named custom dimensions populate prospectively; older traffic cannot reconstruct prior interactions. Do not turn on outbound click, form, video, site-search, enhanced scroll or ads tracking merely for these reports.

## Testing
Run the browser regression against the actual entry point with Playwright installed, e.g. `NODE_PATH=$(npm root -g) node --test scripts/analytics.test.cjs`. It intercepts every URL, substitutes a mock tag and serves local files, so no live GA4 calls are generated. It checks once-only events, URL stripping, user privacy signals, preview suppression and the original résumé link. Native GA4 collection and reporting must be verified after approved deployment from real traffic; no historical reconstruction or synthetic live event is implied.
