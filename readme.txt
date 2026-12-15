=== Instaread Audio Player — Text-to-Speech & Article-to-Audio ===
Contributors: instaread
Tags: text to speech, audio player, accessibility, text to audio, tts
Requires at least: 5.0
Tested up to: 7.1
Stable tag: 1.3.8
Requires PHP: 7.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Convert articles, blog posts, and pages into natural-sounding audio. Improves accessibility and supports optional audio advertising.

== Description ==

Trusted by 200+ brands and creators, Instaread Audio Player converts your WordPress articles, blog posts, and pages into natural-sounding audio and embeds an audio player on your content. The plugin is provided at no cost to publishers; Instaread operates on an ad-supported model, where revenue is generated through optional audio advertising and shared with the publisher.

The plugin is intended for publishers who want to add an audio version of their text content to improve accessibility and offer an alternative way to consume articles.

= Features =

* Automatic text-to-speech conversion for posts, pages, and custom post types
* Embedded audio player with waveform visualizer
* Color and style customization to match your site's branding
* Voice library with multiple natural-sounding voices; voice cloning available on request
* Site-specific pronunciation dictionary for proper nouns and brand names
* Analytics dashboard with listener metrics
* Audio podcast feed generation for distribution to podcast platforms
* Playlist support for serialized content
* Subscribe-to-listen flow for paywalled content
* Optional ad suppression for logged-in subscribers
* Works with standard WordPress themes
* Compatible with major page builders (Elementor, Divi, Beaver Builder, Gutenberg)
* Mobile-responsive player layout
* Asynchronous player loading — does not block page rendering

= How It Works =

1. Install and activate the Instaread Audio Player plugin
2. Connect your site through the onboarding wizard
3. Choose your voice, customize the player appearance, and add the required ads.txt lines
4. Submit your site for approval
5. Once approved, your articles are converted to audio and the player appears on every post

= Who Is This For? =

* News publishers who want to offer an audio version of their articles
* Bloggers who want to make content accessible to audio-first audiences
* Content-heavy websites looking to add audio without a separate production pipeline
* Magazine and media sites that want an audio version of their archive

= Pricing and Monetization =

The plugin is provided at no cost to publishers. Instaread's revenue comes from optional audio advertising played within the audio stream; publishers receive a share of that revenue.

== Installation ==

1. Upload the `instaread-audio-player` folder to the `/wp-content/plugins/` directory, or install directly through the WordPress plugin installer by searching for "Instaread Audio Player"
2. Activate the plugin through the 'Plugins' menu in WordPress
3. Go to **Instaread** in the WordPress admin sidebar — you will see the setup wizard
4. Fill in your **Website Name**, **Homepage URL**, and **Email Address**
5. Select one or more **voices** from the voice library (American English voices are pre-selected by default — you can preview any voice before choosing)
6. Choose your **Player Design** (Acoustic Player is recommended), set your **Player Color**, and customize the player label
7. Set the **Player Position** — "Default Position" places the player above article content automatically; "Custom Position" lets you target a specific CSS selector
8. Configure **Manage Posts** — choose to enable audio on all posts, filter by date range, or exclude specific categories/URLs
9. Click **Submit for Approval** — your settings are sent to Instaread for review
10. **Add the ads.txt lines** shown on the confirmation page to your domain's `/ads.txt` file (this is required before your account can be approved)
11. Once Instaread approves your site, audio is generated for your articles automatically and the player appears on every post

= Minimum Requirements =

* WordPress 5.0 or higher
* PHP 7.0 or higher
* An active internet connection (audio is generated via Instaread's cloud service)

== Frequently Asked Questions ==

= Why does the player show "Audio coming soon" on my posts? =

After submitting the registration form, a player placeholder appears on all your posts immediately. The placeholder changes to a fully playable audio player once Instaread approves your site and generates the audio files — this typically happens within a few hours of submission. No additional steps are needed on your end after submission.

= How much does the plugin cost? =

The plugin is provided at no cost to publishers. Instaread generates revenue through optional audio advertising and shares a portion with the publisher.

= Do I need an API key or external account? =

The plugin handles onboarding for you. Simply install, activate, and follow the setup wizard to connect your site.

= What voices are available? =

Instaread offers a library of natural-sounding AI voices across multiple languages and accents. Voice cloning is also available on request.

= How quickly are articles converted to audio? =

New content is typically converted within minutes of publishing. When you first install the plugin, your existing article archive is also converted.

= Will this slow down my website? =

The audio player loads asynchronously after the page has rendered, so it does not block page rendering.

= Does Instaread work with my theme? =

The player is designed to work with standard WordPress themes, including themes built with Elementor, Divi, Beaver Builder, and the default block editor.

= Can I customize the player's appearance? =

Yes. You can change colors, select from multiple player styles, and position the player where you want on the page.

= I have paywalled content. Can I restrict audio access? =

Yes. Instaread offers a "Subscribe to Listen" feature that restricts audio playback to subscribers or logged-in users.

= Can I suppress ads for paying subscribers? =

Yes. Audio ads can be suppressed for logged-in subscribers so they get an ad-free listening experience.

= Who owns the audio files? =

You do. Instaread stores and serves the files, but you retain full ownership. If you cancel the service, your audio files are deleted from our servers.

= Do you use my content to train AI models? =

No. You retain all intellectual property rights. Instaread does not use your content to train AI or machine learning models.

= Does this help with accessibility compliance? =

Adding an audio version of your articles can help meet WCAG and ADA accessibility guidelines by providing an alternative way to consume content for users with visual impairments or reading difficulties.

= Can I distribute my audio as a podcast? =

Yes. Instaread can generate a podcast RSS feed from your audio content, allowing you to distribute it to Apple Podcasts, Spotify, Google Podcasts, and other platforms.

= Do you provide analytics? =

Yes. You get access to a detailed analytics dashboard with listener counts, play duration, geographic data, and more.

== Screenshots ==

1. Trusted by 200+ brands and creators — 100M+ plays and 5M+ audio articles delivered.
2. Free to use, with a new audio-ad revenue stream and longer time-on-page from engaged listeners.
3. Customize the player's color, shape, and layout to match your brand in seconds.
4. Track plays, completion rate, revenue, and engagement from one dashboard.
5. After activating the plugin, find Instaread in your WordPress admin sidebar.
6. Step 1 — enter your website name, homepage URL, and contact email.
7. Pick from the voice library and preview any voice before selecting.
8. Tune the player design, color, label, and waveform style to match your site.
9. Choose where the player appears and which posts include audio, then click Connect to Instaread.

== External Services ==

Instaread Audio Player connects to external services operated by Instaread (https://instaread.co).
By installing this plugin, you agree to the Instaread Terms of Service and Privacy Policy.

This plugin connects to Instaread's external audio service. Instaread's hosted service performs article-to-audio processing, audio hosting, player delivery, ad serving, analytics, and revenue-share reporting. These functions are not performed locally by the WordPress plugin.

When enabled by the site administrator, the plugin may send article URLs, article text, site domain, and basic playback/ad event data to Instaread for the purpose of generating audio, serving the audio player, measuring usage, and supporting ad monetization.

Use of the Instaread service is subject to Instaread's Terms of Use (https://instaread.co/terms) and Privacy Policy (https://instaread.co/privacy).

Instaread does not use your content to train AI models. You retain all intellectual property rights.

== Changelog ==

= 1.3.8 =
* The audio player's loading indicator now stays centered within the reserved player space while the player initializes, removing a brief upward shift when an article is first viewed.

= 1.3.7 =
* Adds a new Slim Player design, available on request. Existing player designs, settings and colours are unaffected.

= 1.3.6 =
* Page-cache refreshes now apply gradually across a wider range of site setups, and continue correctly if a refresh is interrupted part-way. Adds an optional wp-config.php setting (INSTAREAD_DISABLE_PAGE_CACHE_FLUSH) for sites that prefer to manage cache refreshes themselves.

= 1.3.5 =
* Page-cache refreshes after a settings change are now applied gradually on all sites and at a gentler pace, so sites on constrained hosting are never asked to rebuild many pages at once.

= 1.3.4 =
* New sites now start with our standard English voices pre-selected during setup. The full voice library is still available and any voice can be added or removed at any time. Existing voice selections are not affected.

= 1.3.3 =
* Improved how cached pages are refreshed after a settings change. On larger sites the refresh is now spread out gradually rather than happening all at once, which keeps server load steady, and it now refreshes only the pages the player appears on. Several changes made in quick succession are combined into a single refresh.

= 1.3.2 =
* New: "Exclude Page Classes" in Manage Posts lets you turn the player off on a whole type of page — for example hub or landing pages that only link out to other pages. Pages do not have categories or tags, so this is how a page type is excluded.

= 1.3.1 =
* Internal: the plugin now reports its own version when it notifies Instaread about a post update, so update status can be confirmed more reliably. No setting changes required.

= 1.3.0 =
* Added support for scheduled posts, so audio stays in sync when a post goes live on its scheduled date. No setting changes required.

= 1.2.39 =
* The voice picker now matches voices reliably regardless of how a voice's details are capitalised, so every available voice appears when you filter by gender or accent.

= 1.2.38 =
* Improves compatibility with a wider range of server configurations. If an optional PHP component is unavailable on your host, the player now positions itself using a built-in fallback instead of affecting how the page renders.

= 1.2.37 =
* You can now set the font size of the player label and the "Sponsored By" text, with separate sizes for mobile and desktop and a live preview as you adjust them.

= 1.2.36 =
* Editing an already-published item now refreshes its audio reliably from the block editor, and covers every content type you have the player enabled on.

= 1.2.35 =
* Improves placement accuracy when the player is set to appear at a specific spot in your posts, such as directly below the article's lead image.

= 1.2.34 =
* Improves audio refresh for edits to older posts, so an update to an article published a while ago is picked up like a recent one.

= 1.2.33 =
* Updating an already-published post now refreshes its audio automatically, so listeners hear your latest edits.

= 1.2.32 =
* Posts removed from your Content Coverage settings are now also removed from the audio playlist, so listeners no longer see articles you've excluded.

= 1.2.31 =
* Improves how the audio player sits within your article layout, removing extra spacing some themes added above and below it, and gives the player disclaimer a consistent look that matches the player itself.

= 1.2.30 =
* Improves how the player loads on sites that use performance plugins to delay or defer JavaScript, so it appears reliably on mobile instead of waiting for the reader to tap the screen.

= 1.2.29 =
* Fixes an issue where the audio player could stay blank on sites that preload scripts, by making the player script's loading behaviour consistent across hosting and optimization setups.

= 1.2.28 =
* The ads.txt check now also looks beside your WordPress install, so sites that keep ads.txt in a subdirectory are read correctly instead of reported as empty.

= 1.2.27 =
* Ads Configuration: you can now check your site's live ads.txt against the entries we provide, with any differences listed line by line. Use the existing Copy or Download buttons to update the file.

= 1.2.26 =
* Internal: improved compatibility of the audio player script with site performance and script-delay tools, so the player begins loading with the page instead of waiting for visitor interaction. No setting changes required.

= 1.2.25 =
* Improved WordPress admin performance when updating previously published posts. Article notifications to Instaread are now sent in the background instead of waiting for a response.

= 1.2.24 =
* Fixes tag search in Content Coverage so it finds every tag on your site, not just your most-used ones. Searching now queries your site directly as you type, which matters for smaller tags such as a curated series.

= 1.2.23 =
* Adds a search box to the category and tag pickers in Content Coverage, so you can find an entry without scrolling long lists. Large sites now load the pickers faster, and clickable controls show the correct cursor throughout the dashboard.

= 1.2.22 =
* Content Coverage now supports tags. Under "Enable On Specific Posts" and "Disable On Specific Posts" you can pick tags alongside categories and URLs — useful when a series spans several categories. Your most-used tags are listed first, with post counts.

= 1.2.21 =
* Player designs that require account setup are now shown as unavailable in the Player Design list until they are enabled for your account, with guidance on how to request them. Also improves how publication dates are read on some themes.

= 1.2.20 =
* Internal: improved player-injection compatibility so the audio player renders reliably across a wider range of themes, including sites where an internal safeguard previously prevented the player from appearing on some article layouts. No configuration changes required.

= 1.2.19 =
* Internal: hardened the plugin's REST API. All administration endpoints now require an authenticated WordPress administrator session, and a deprecated callback route has been removed. No visible changes to the audio player or dashboard.

= 1.2.18 =
* Internal: updated tested-up-to metadata to align with the latest WordPress release. No functional changes.

= 1.2.17 =
* Internal: improved compatibility of the audio player injection with a wider range of themes and content-rendering plugins, so the player renders reliably on more single-post layouts.

= 1.2.16 =
* Improved Content Coverage: the Enable On Content Types list is now the single place to control where the audio player appears, with quick actions to enable everywhere or turn the player off site-wide. Also improved ads.txt verification so files managed by third-party services are recognised correctly.

= 1.2.15 =
* Internal: improved compatibility with sites using inline newsletter or popup blocks so the audio player renders only in the article body.

= 1.2.14 =
* Adds two ad-free player design options to the picker (Compact Player (Ad-Free) and Acoustic Player (Ad-Free)) for sites choosing to remove the visual ad slot; the audio pre-roll remains toggleable. Also improves the design-picker responsiveness so a design change applies on the first click, and adds clearer selected-state indicators inside the picker menu.

= 1.2.13 =
* The Enable On Content Types section now groups your site's content types into Primary, More, and Advanced sections so sites with many custom post types stay readable, with a warning label on framework and template content types to avoid accidental enabling.

= 1.2.12 =
* Improved reliability of the Enable On Content Types selection so custom post-type and Page toggles persist across the plugin's periodic sync.

= 1.2.11 =
* New setting to enable Instaread on Pages and other content types alongside Posts. The Manage Content section now includes an "Enable On Content Types" checkbox row where you can tick each content type your site publishes; the player and audio generation activate only on the ticked types. Your home page and blog archive pages are always excluded to keep listing pages clean. The existing "Enable On All Posts", "Specific Posts", and "Disable On Specific Posts" options automatically update their wording to reflect whichever content types you enabled — for example, ticking both Posts and Pages changes the label to "Enable On All Posts and Pages". No configuration changes required for existing sites — the previous "Posts only" behavior is preserved by default.

= 1.2.10 =
* Improved reliability of player placement on themes and page builders that render the article content more than once per page. In those setups, the audio player could occasionally appear twice on a single article; it now renders once regardless of how many times the theme re-renders the content. No configuration changes required — existing settings and manually-placed shortcodes are preserved.

= 1.2.9 =
* Player defaults refreshed: Player Color and initial waveform now default to deep navy (#134BA4), unplayed waveform to a lighter shade of the same hue (#89A5D2). Two-tone look on fresh installs. Auto-derive keeps waveforms tinted from your Player Color when you pick your brand. Show-advanced-settings toggle now shows a pointer cursor.

= 1.2.8 =
* Refreshed the Compact player look. The seekbar is now a full-width dynamic waveform (previously a thin range-input slider), matching the visual language of the Acoustic and Compact-Acoustic designs. Colors are driven by your existing Initial Waveform Color and Unplayed Waveform Color — no configuration changes needed. Existing customer settings and live embeds are unaffected; the change is visible in the plugin's Player Preview and in the compact design going forward.

= 1.2.7 =
* "View Ads.txt Content" button on the setup Submitted page now opens an in-page modal showing your ads.txt lines with a one-click Copy button. Previously the button redirected to the plugin landing page and flashed a "session expired" error, giving you no way to see or copy the content you needed to add. No navigation, no error toast — the modal stays on the current page so you can copy the lines and paste them into your ads.txt without losing setup context.

= 1.2.6 =
* Your dashboard now shows the current server-side value for the "Show floating player" toggle, the player background color, and the site slug. Previously these three could stay out of sync with the Instaread admin's settings until you toggled them yourself, and clicking Save could overwrite server-side changes made on your behalf.

= 1.2.5 =
* Your dashboard now reflects the current server-side configuration the moment you open it, so the settings you see always match what Instaread is serving. Previously, if an Instaread admin toggled a setting on your behalf, your dashboard could keep showing a stale value until your browser reloaded and clicking Save would overwrite the admin's change.
* Includes a matching backend fix that preserves fields your dashboard didn't touch. When you save one setting, unrelated fields (ads.txt content, voice rules, whitelist domains, etc.) now stay exactly as they were — even if the save only carried a subset of your configuration.

= 1.2.4 =
* Config changes now reflect on your site within seconds instead of hours. When you edit player position, color, or any other setting from the Instaread dashboard (or your own WordPress admin), the plugin automatically clears your page cache — WP Rocket, LiteSpeed, W3 Total Cache, WP Super Cache, NitroPack, and SiteGround Optimizer are all supported.
* Partial admin saves no longer overwrite unrelated settings. If you save a single change (e.g. just the player label), other fields you didn't touch — colors, waveform, disclaimer, voice selection — are preserved exactly as they were.

= 1.2.3 =
* Player Configuration now shows just the essentials by default — Player Design, Player Color, Player Label, Show "Powered by Instaread", Show audio player on posts, Show floating player. Waveform colors, timestamps color, ad text/colors, and the disclaimer settings collapse under a new "Advanced settings" toggle so first-time admins aren't overwhelmed.
* Readme cleanup: removed the "Configuration Guide" section since the Installation section already walks through the same steps.
* Minor spacing fix on the Disclaimer text color picker.

= 1.2.2 =
* Admin: the Instaread menu icon and plugin row now display at full color for easier identification on the Plugins and admin menu screens.

= 1.2.1 =
* Refreshed the Instaread icon in the WordPress admin sidebar so it's easier to spot at a glance.
* Safe upgrade. No configuration changes required; existing settings are preserved.

= 1.2.0 =
* Notifies the Instaread team the moment you activate the plugin so we can proactively help if you have questions during setup, and again if the plugin is later deactivated. No personal reader data is sent — only your site URL, WordPress admin email, and versions, so we know who to reach out to.
* Internal improvement: the plugin no longer inlines its layout-reservation styles on sites that haven't completed "Connect to Instaread" yet, keeping the page a little cleaner during the setup window.
* Safe upgrade. No configuration changes required; existing settings are preserved.

= 1.1.1 =
* Manage Posts sections now make clear you can pick just categories, just URLs, or both — sections are combined, and either alone is enough to control which posts get the player. Helpful when the posts you want are scattered across many categories.
* Refreshed the helper text under each section so the multi-select behavior (add one category or URL at a time; leave a section empty if you don't need it) is easier to follow.
* Safe upgrade. Existing configurations are preserved unchanged.

= 1.1.0 =
* New "Enable On Specific Posts" mode in Manage Posts: choose the categories or specific URLs where the audio player should appear. Everything outside your selection stays silent, so you can launch the player on part of your site without touching the rest.
* Manage Posts options are now ordered from broadest to narrowest reach: Enable On All Posts, Enable On All Posts Published (date range), Enable On Specific Posts (new), Disable On Specific Posts.
* Safe upgrade. Existing configurations are preserved unchanged.

= 1.0.14 =
* The post-setup screen now explains what happens during and after approval, so you know exactly when the audio player becomes visible on your posts.
* If you turn "Show audio player on posts" off before connecting to Instaread, the setup screen now acknowledges that readers see nothing during setup and confirms we will automatically turn the toggle back on once your site is approved.
* Safe upgrade. Copy-only change, no behavior changes.

= 1.0.13 =
* Improved compatibility with WordPress installations where the core files live in a subdirectory (for example WordPress hosted inside a `/wp/` folder alongside other applications). The admin dashboard now reliably talks to the plugin regardless of the site's URL structure.

= 1.0.12 =
* Reduces the delay between Instaread approving your site and the audio player appearing. Previously the plugin had to wait for its next hourly sync cycle to notice approval; now Instaread notifies your site directly at the moment of approval so the player becomes visible within seconds.

= 1.0.11 =
* The audio player now activates automatically the moment Instaread approves your site — no manual toggle needed. Existing sites where the toggle was inadvertently disabled during setup are re-enabled on their next hourly sync after approval.
* Improves compatibility with popular performance, CDN, and asset-rewriting plugins (WP Rocket, Autoptimize, W3 Total Cache, LiteSpeed Cache, SiteGround Optimizer, Hummingbird, NitroPack, Swift Performance, and others) so the audio player loads reliably regardless of which optimizer is active.
* On plugin update, automatically clears the minified-JavaScript caches kept by those optimizers so the new player version is picked up without manual cache flushing.
* Future updates of this plugin are now installed automatically on your site, so reliability and compatibility improvements arrive without manual action.
* The plugin's diagnostic script now loads whenever the plugin is configured, so Instaread can detect and resolve site-specific compatibility issues even when the visible player is temporarily hidden.
* Renamed the "Show 'Audio coming soon'" toggle to "Show audio player on posts" for clarity. Behavior is unchanged for existing installs.

= 1.0.10 =
* Improves compatibility with popular performance, CDN, and asset-rewriting plugins (WP Rocket, Autoptimize, W3 Total Cache, LiteSpeed Cache, SiteGround Optimizer, Hummingbird, NitroPack, Swift Performance, and others) so the audio player loads reliably regardless of which optimizer is active.
* On plugin update, automatically clears the minified-JavaScript caches kept by those optimizers so the new player version is picked up without manual cache flushing.
* Future updates of this plugin are now installed automatically on your site, so reliability and compatibility improvements arrive without manual action.

= 1.0.9 =
* Internal: improved compatibility of the audio player script with third-party site optimization and asset-rewriting tools, so the player loads reliably across more hosting and CDN configurations. No setting changes required.

= 1.0.8 =
* Initial and Unplayed waveform colors now auto-derive from the Player Color as a lighter shade, so the waveform stays on-brand without extra setup. You can still pick either waveform color manually to override; once you do, future Player Color changes will not overwrite it.

= 1.0.7 =
* Fix: the "Show floating player" toggle introduced in 1.0.6 read as off after upgrading because the saved settings file didn't yet carry the new value. The plugin now persists the toggle through its settings store and defaults it to on for any partner who didn't have it set, matching the documented behavior.

= 1.0.6 =
* Added "Show floating player" toggle in Player Configuration. On by default; turn it off to disable the floating mini-player that follows readers as they scroll. The setting syncs to Instaread's external service on save.

= 1.0.5 =
* readme.txt: refreshed the Description opening line; condensed several sections; added a Screenshots section showing the admin setup, voice selection, player configuration, and analytics dashboards. No code changes.
* Added public-page assets (banner and screenshots) so the plugin listing is no longer placeholder art.

= 1.0.4 =
* Internal release tooling improvements. No user-facing changes.

= 1.0.3 =
* Front-end script loading: the partner JavaScript is now enqueued once in the document head (when the site administrator enables "Show Audio coming soon") instead of being emitted inline alongside each post-content slot. The post-only <instaread-player> element continues to be injected only on single posts via the_content; non-post pages receive the script but no player markup.
* Player slot is now lighter: the per-post coordination script and placeholder loader are removed because the partner JavaScript renders its own loader and audio iframe inside the <instaread-player> element. The reserved per-design slot height (added in 1.0.2) continues to prevent cumulative layout shift while the partner script downloads.
* External Services readme section trimmed: the endpoint URLs and short purpose lines are kept for transparency, while per-endpoint payload examples and the data-sent bullet list were removed.

= 1.0.2 =
* Clarified that the plugin is not Trialware/Serviceware: there is no license key check, no paid unlock, and no local plugin feature is disabled behind a payment, trial, quota, or license. The plugin connects to Instaread's external service, which performs the core functionality (article-to-audio processing, audio hosting, player delivery, ad serving, revenue-share reporting) outside of WordPress.
* Removed "Submit for approval" wording that could imply local plugin functionality is locked; the call-to-action is now "Connect to Instaread".
* Removed payment, revenue-share, and marketplace-style terms from the plugin settings screen.
* External services: added an "External Service Disclosure" section to readme.txt and an in-dashboard authorization notice describing what data is sent to Instaread and why. No new endpoints were added.
* Front-end injection is now fully admin-controlled: the partner script, wrapper markup, and player element are injected only when the site administrator enables the "Show Audio coming soon" setting; otherwise post content is returned unchanged.
* Layout stability: when shown, the player slot reserves a fixed per-design min-height (responsive desktop/mobile) to avoid cumulative layout shift; the per-post loader script is emitted inline alongside its slot for reliable loading.
* Voice selection: removed promotional tier/pricing wording from the admin UI.

= 1.0.1 =
* Distribution: include the unminified React/TypeScript source (react-app/src/, vite.config.ts, package.json, tsconfig.json) alongside the compiled bundle, so the plugin ships with a human-readable counterpart to the minified admin asset.
* Documentation: added a "Source Code" section to readme.txt with the build command and pointers to the source files.
* External services: disclosed the voice-metadata lookup endpoint (api.instaread.co /v1/wordpress/admin/voices/{id}) used when administrators select voices in the dashboard.
* Admin: load the React admin bundle as an ES module so the dashboard mounts correctly across modern browsers (resolves "Loading Instaread admin…" never disappearing on some sites).
* Admin: surface a clear error notice if the bundled assets are missing, instead of leaving an indefinite loading state.
* PHP 8.1+ compatibility: cast nullable post fields before string functions (strtotime, trim, preg_split, rtrim) to silence deprecation notices under WP_DEBUG.
* Hardened API response handling in voice sync against non-array payloads (array_merge type errors).
* Defensive guards around DOMXPath query results in custom-position injection.

= 1.0.0 =
* Initial release
* Automatic article-to-audio conversion
* Customizable embedded audio player with waveform visualizer
* Voice selection and voice cloning support
* Audio ad monetization with publisher revenue share
* Archive conversion on activation
* Analytics dashboard
* WCAG/ADA accessibility support
* Compatible with major page builders and themes

== Upgrade Notice ==

= 1.3.8 =
Visual refinement to the player's loading state. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.3.7 =
Adds an optional new player design. Safe upgrade; no configuration changes required and existing settings are preserved.

= 1.3.6 =
Improves how cached pages are refreshed on sites with limited server resources. Safe upgrade; no configuration changes required and existing settings are preserved.

= 1.3.5 =
Improves how cached pages are refreshed on sites with limited server resources. Safe upgrade; no configuration changes required and existing settings are preserved.

= 1.3.4 =
Affects only the voices pre-selected on the initial setup screen. Safe upgrade; your existing voice selections and settings are preserved.

= 1.3.3 =
Recommended for sites using a page-caching layer, particularly larger sites. Safe upgrade; your existing settings are preserved and no configuration changes are required.

= 1.3.2 =
Adds an optional "Exclude Page Classes" setting for turning the player off on specific page types. Safe upgrade; your existing settings are preserved.

= 1.3.1 =
Routine maintenance update. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.3.0 =
Adds support for scheduled posts. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.2.39 =
Recommended if you are choosing voices. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.2.38 =
Recommended for all sites. Improves resilience to server configuration changes. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.2.37 =
Adds font size controls for the player label and advertisement text. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.2.36 =
Edits to published items now refresh their audio from the block editor and across all enabled content types. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.2.35 =
Improves placement accuracy for custom player positions. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.2.34 =
Improves audio refresh for edits to older posts. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.2.33 =
Edits to already-published posts now refresh their audio automatically. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.2.32 =
Keeps the audio playlist in sync with your Content Coverage settings. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.2.31 =
Refines player spacing and disclaimer styling within your article layout. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.2.30 =
Improves player loading on sites using script-delay performance features, particularly on mobile. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.2.29 =
Recommended if your player area appears blank. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.2.28 =
Improves the ads.txt check for sites running WordPress in a subdirectory. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.2.27 =
Adds an ads.txt check to the Ads Configuration tab. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.2.26 =
Improves player loading reliability on sites using performance optimization plugins. Safe upgrade; existing settings are preserved.

= 1.2.25 =
Recommended for all sites. Safe upgrade; existing settings are preserved and no configuration changes are required.

= 1.2.24 =
Safe upgrade; no configuration changes required. Existing settings are preserved.

= 1.2.23 =
Safe upgrade; no configuration changes required. Existing settings are preserved.

= 1.2.22 =
Safe upgrade; no configuration changes required. Existing settings are preserved.

= 1.2.21 =
Safe upgrade; no configuration changes required. Existing settings are preserved.

= 1.2.20 =
Safe upgrade; no configuration changes required. Existing settings are preserved.

= 1.2.19 =
Safe upgrade; no configuration changes required. Existing settings are preserved.

= 1.2.18 =
Safe upgrade; no configuration changes required. Existing settings are preserved.

= 1.2.17 =
Safe upgrade; no configuration changes required. Existing settings are preserved.

= 1.2.16 =
Safe upgrade; no configuration changes required. Existing settings are preserved.

= 1.2.15 =
Safe upgrade; no configuration changes required. Existing settings are preserved.

= 1.2.14 =
Safe upgrade; no configuration changes required. Existing settings are preserved and no partner will see a design change unless the admin explicitly picks one of the new options.

= 1.2.13 =
Safe upgrade; no configuration changes required. Existing settings are preserved.

= 1.2.12 =
Safe upgrade; no configuration changes required. Existing settings are preserved.

= 1.2.11 =
Safe upgrade. Existing settings are preserved and the previous Posts-only behavior stays unchanged unless you tick additional content types in the new Manage Content section.

= 1.2.10 =
Safe upgrade. Existing settings are preserved and no configuration changes are required.

= 1.2.9 =
New color defaults on fresh installs only. Existing configurations preserved.

= 1.2.8 =
Refreshed Compact player visual — full-width waveform seekbar. Safe upgrade; no configuration changes required.

= 1.2.7 =
"View Ads.txt Content" button on the setup page now opens an in-page modal with your ads.txt lines + Copy button instead of a broken redirect. Safe upgrade; no configuration changes.

= 1.2.6 =
Additional dashboard fields (floating-player toggle, player background color, publication slug) now stay in sync with the current server-side configuration. Safe upgrade; existing settings are preserved.

= 1.2.5 =
Dashboard now shows the current server-side configuration on open so what you see always matches what's live, and saves no longer overwrite fields your form didn't include. Safe upgrade; existing settings are preserved.

= 1.2.4 =
Config changes now clear popular page caches (WP Rocket, LiteSpeed, W3TC, WP Super Cache, NitroPack, SiteGround) automatically so visitors see updates in seconds. Partial admin saves also stop overwriting unrelated fields. Safe upgrade; existing settings are preserved.

= 1.2.3 =
Simplified Player Configuration screen — advanced color/waveform/disclaimer options now hidden behind a toggle. Safe upgrade; every existing setting is preserved.

= 1.2.2 =
Minor admin interface polish. Safe upgrade; no configuration changes required and existing settings are preserved.

= 1.2.1 =
Refreshed Instaread sidebar icon in the WordPress admin. Safe upgrade; existing settings are preserved.

= 1.2.0 =
Lets the Instaread team know when you activate or deactivate the plugin so we can help promptly. Safe upgrade; existing settings are preserved.

= 1.1.1 =
Clarifies the Manage Posts UI so you can target posts by category only, URL only, or both. Safe upgrade; existing settings are preserved.

= 1.1.0 =
Adds a new "Enable On Specific Posts" mode so you can turn the audio player on for just a few categories or URLs. Safe upgrade; existing settings are preserved.

= 1.0.14 =
Clearer post-setup messaging so you know what happens between connecting and going live. Safe upgrade; no configuration changes required.

= 1.0.13 =
Fixes a setup issue on WordPress sites where the core files live in a subdirectory. Safe upgrade; no configuration changes required.

= 1.0.12 =
Enables instant player activation on approval. Safe upgrade; no configuration changes required.

= 1.0.11 =
Improves setup experience: the player automatically appears once your site is approved. Also improves compatibility with popular caching and optimization plugins. Safe upgrade; existing customizations preserved.

= 1.0.10 =
Improves player loading reliability across popular caching and optimization plugins, and enables automatic updates for future releases. Safe upgrade; no configuration changes required.

= 1.0.9 =
Compatibility improvements for the audio player script across hosting and CDN setups. Safe upgrade; no configuration changes required.

= 1.0.8 =
Waveform colors auto-derive from your Player Color. Safe upgrade; existing manually-picked colors are preserved.

= 1.0.7 =
Fixes the Show floating player toggle reading as off after upgrade. Recommended for everyone on 1.0.6.

= 1.0.6 =
Adds a Show floating player toggle in Player Configuration (on by default). No breaking changes.

= 1.0.5 =
readme.txt refresh + public-page banner and screenshots. No code changes.

= 1.0.4 =
No user-facing changes. Safe to skip.

= 1.0.3 =
Front-end script now loads from the document head and the player slot is simplified; layout-shift protection from 1.0.2 is preserved. No new external endpoints.

= 1.0.2 =
Clarifies the plugin is not Trialware/Serviceware (no license/paywall on local features), makes front-end injection admin-controlled, and adds external-service disclosure. No new external endpoints.

= 1.0.1 =
Fixes the admin dashboard failing to load on some sites and silences PHP 8.1+ deprecation notices under WP_DEBUG.

= 1.0.0 =
Initial release of Instaread Audio Player. Adds article-to-audio conversion with an embedded player on your posts.
