# PWindows website theme

Shared Jekyll layouts, includes, translations, styles, scripts, and production assets used by the PWindows Website and Shop.

## Consumer setup

Add `pwindows-theme` from `https://github.com/PWindows/website-common.git`, set `theme: pwindows-theme`, and enable `jekyll-polyglot`. Consumer repositories own their content, site-specific data, favicons, and `assets/css/extra.css` / `assets/js/extra.js` overrides.

Retained source assets remain under `assets/extra/`. They are excluded from the gem manifest, and the theme's `post_read` hook removes theme-owned retained assets from Git-theme builds. Only production-ready assets are written to generated sites.

The complete Alibaba PuHuiTi CJK WOFF2 files are intentionally retained as a compatibility and localization exception. Their payload is accepted until a multilingual, reproducible subsetting pipeline is available.

Consumers may provide `_data/site_meta.yml`, keyed by locale, with `name`, `tagline`, `page_titles`, and `descriptions`. Missing active-locale values fall back to the default locale before the shared translation catalog.


## Regression checks

`tools/browser` contains the pinned Playwright suite. Run `npm ci` in that directory and `npm exec -- playwright install chromium` once. Build both consumers, then run:

```sh
WEBSITE_SITE_DIR=/absolute/path/to/Website/_site SHOP_SITE_DIR=/absolute/path/to/Shop/_site npm --prefix tools/browser test
```

Set `BROWSER_SITE=website` or `BROWSER_SITE=shop` to test one consumer. Theme CI builds each consumer with the candidate theme and runs shared browser cases; consumer CI runs the full relevant suite. Test tools and dependencies are excluded from the gem and generated websites.

Metadata resolves each field from active-locale consumer metadata, active shared translations, default-locale metadata/translations, and then page/config defaults. Article titles and summaries remain article-specific. Shared runtime labels come from the localized `ui` catalog through escaped body data attributes. English content fallback remains explicit and does not change the language of translated child controls.

Release theme repairs as a verified Git revision, then update both consumers' pins together. Preserve Website publishing from main and redesign and Shop publishing from main. Keep checkout and server prelaunch defaults unchanged.
