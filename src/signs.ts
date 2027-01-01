/**
 * What betrays a website: a line for each sign, with its kind, its name and the texts that show it. A new sign is a new line; the engine reads the list when it
 * starts (engine/site), and nothing is compiled.
 *
 * Plain text stands for itself. `(a|b|)` is one of the texts between the bars, here also none. `{path:0-60}` is a run of up to 60 letters of one kind, as
 * long as it goes; `{small}` is one such letter, `{word:1-}` one or more. The kinds: digit, small (a-z), code (A-Z, 0-9), hex (0-9, a-f), version and number
 * (digits and dots), word (letters, digits, _), dash (word and -), path (dash and . /), file (path and @), open (all but < >), quoted (all but < > "). What stands
 * in a run of `version` is told behind the name. `{edge}` is the place where a word begins; `{bar}`, `{left}` and `{brace}` are the signs | ( and { themselves. In
 * front of it all: `~` when capitals do not matter, `^` when nothing may stand before, `{blank}` when a blank has to. At the end: `$` when nothing may follow. Of
 * several places in a page the first one counts, or the first that tells the version, and what stands there is what the finding shows.
 *
 * [page]: in the tags, comments, scripts and styles of a page and in the policy it comes with, not in what it tells its readers and not in where its links lead.
 * A sign is found by its first four letters, so those have to be plain ones; three are enough when a run follows. [headers]: behind the name stands the header, and
 * with no text behind it, it is enough that the header came. [cookies]: their names. Then the public name records: [mx] who takes the domain's mail, [ns] who
 * answers for its names, [alias] where its name leads to, [sends] who may send mail in its name, [proof] the accounts it has proven to be its own, by a text it had
 * to put up for everybody to see (one that is not in here is named by its own words). From [headers] on, all but the cookies, capitals do not matter. [folders]:
 * looked for like the signs of a page, but every different one is a finding, named after the last run in it; [names] says what people call it.
 */
export const SIGNS = `
[page]
# what the front end is made of
framework | Next.js | /_next/static/{path:0-60} | id="__NEXT_DATA__" | self.__next_f
framework | Nuxt | /_nuxt/{path:0-40} | id="__NUXT_DATA__" | window.__NUXT__
framework | Astro | <astro-island | data-astro-{dash:0-30} | /_astro/{path:0-40}
framework | Gatsby | id="___gatsby"
framework | SvelteKit | /_app/immutable/{path:0-40} | __sveltekit_{word:1-12}
framework | Svelte | class="{quoted:0-300}svelte-{word:5-8}
framework | Remix | __remixContext
framework | React Router | __reactRouterContext
framework | TanStack Start | $_TSR | tsr-stream-barrier
framework | Angular | ng-version="{version:1-12}"
framework | AngularJS | angularjs/{version:3-10}/ | /angular(.min|).js | ng-app="
framework | Qwik | <html{open:0-300}q:container
framework | Ember | name="{dash:1-40}/config/environment"
framework | Solid | data-hk="
framework | Preact | /preact{file:0-40}.js | preact@{version:3-12}
framework | Ruby on Rails | name="csrf-param" content="authenticity_token"
framework | Phoenix LiveView | data-phx-(main|session|static)
framework | Laravel Livewire | wire:id=" | /livewire/livewire{path:0-20}
framework | Inertia.js | data-page="{brace}&quot;component
framework | Stimulus | data-action="{quoted:0-120}->{dash:1-40}# | data-action="{quoted:0-120}-&gt;{dash:1-40}# | data-action='{quoted:0-120}-&gt;{dash:1-40}# | data-action='{quoted:0-120}->{dash:1-40}#
framework | Turbo | <turbo-(frame|stream) | data-turbo-{dash:1-20}
framework | htmx | htmx.org@{version:3-12} | {blank}hx-(get|post|boost)=" | htmx(.min|).js
framework | Alpine.js | alpinejs@{version:3-12} | alpinejs | {blank}x-data="
framework | Vue | /vue@{version:3-12} | /vue/{version:3-12}/ | {blank}data-v-{hex:8-8} | data-server-rendered="true" | /vue(.min|.global|.runtime|)(.prod|).js
framework | React | react-dom@{version:3-12} | react-dom/{version:3-12}/ | data-reactroot | react-dom{file:0-40}.js | data-react-helmet= | $Sreact. | __react_component_tooltip | data-rh="true" | data-reactid=
framework | Blazor | _framework/blazor
framework | ASP.NET | id="__VIEWSTATE" | /WebResource.axd | /ScriptResource.axd
framework | Tailwind CSS | cdn.tailwindcss.com | --tw-{dash:1-30} | class="{quoted:0-400}{edge}(sm|md|lg):{small}{dash:0-}
framework | Bootstrap | bootstrap@{version:3-12} | bootstrap/{version:3-12}/ | bootstrap(.bundle|)(.min|).(js|css)?ver={version:3-12} | bootstrap(.bundle|)(.min|).(js|css)
framework | Foundation | foundation(.min|).(js|css)
framework | UIkit | uikit(.min|).(js|css)
framework | Material UI | Mui(Box|Button|ButtonBase|Grid|Typography|SvgIcon|Paper|Container|Stack|Link|IconButton)-root
framework | Ant Design | class="{quoted:0-200}{edge}ant-(btn|layout|row|menu|col)
framework | Chakra UI | chakra-ui- | class="{quoted:0-200}{edge}chakra-
framework | Mantine | class="{quoted:0-200}{edge}mantine-
framework | Radix UI | data-radix- | id="radix-
framework | Headless UI | headlessui-
framework | styled-components | data-styled="
framework | Emotion | data-emotion="
framework | webpack | webpackChunk{word:0-30}
framework | Turbopack | turbopack-{hex:4-20} | TURBOPACK
framework | Vite | /@vite/client | /assets/index-{dash:6-12}.js
library | jQuery | ~jquery(-|@|/){version:3-12} | ~jquery(.min|.slim.min|.slim|).js?(v|ver|version)={version:3-12} | ~jquery{file:0-30}.js | require{left}['jquery'
library | jQuery UI | jquery-ui/{version:3-12} | jquery-ui-{version:3-12} | jquery-ui(.min|).(js|css) | jquery/ui/core
library | jQuery Migrate | jquery-migrate(-|@){version:3-12} | jquery-migrate(.min|).js?ver={version:3-12} | jquery-migrate
library | Swiper | swiper@{version:1-12} | /swiper/{version:3-12}/ | swiper-bundle(.min|).(js|css) | /swiper(.min|).(js|css)
library | Slick | slick-carousel@{version:3-12} | slick-carousel/{version:3-12}/ | /slick(.min|-theme|).(js|css)
library | Owl Carousel | owl.carousel(.min|).(js|css) | OwlCarousel2/{version:3-12}/ | owl-carousel
library | Splide | @splidejs/splide@{version:3-12} | @splidejs/ | /splide(.min|).(js|css)
library | Flickity | flickity@{version:1-12} | flickity
library | GSAP | gsap@{version:1-12} | /gsap/{version:3-12}/ | /gsap(.min|).js | ScrollTrigger(.min|).js | TweenMax(.min|).js
library | Lottie | lottie-web@{version:3-12} | lottie-web/{version:3-12}/ | lottie-player | lottie(.min|_light.min|).js | dotlottie
library | Three.js | three@{version:3-12} | /three(.min|.module|.module.min|).js
library | Lenis | lenis@{version:3-12} | /lenis(.min|).js
library | Locomotive Scroll | locomotive-scroll
library | AOS | data-aos=" | /aos(.min|).(js|css)
library | Lodash | lodash@{version:3-12} | lodash.js/{version:3-12}/ | lodash(.min|.custom.min|).js
library | Underscore.js | underscore(.min|-min|).js?ver={version:3-12} | /underscore(.min|-min|).js
library | Backbone.js | /backbone(.min|-min|).js?ver={version:3-12} | /backbone(.min|-min|).js
library | Moment.js | moment.js/{version:3-12}/ | moment@{version:3-12} | /moment(.min|-with-locales.min|).js
library | RequireJS | require.js/{version:3-12}/ | /require(.min|).js
library | Modernizr | modernizr{file:0-40}.js
library | core-js | core-js-bundle@{version:3-12} | core-js/{version:3-12}/ | core-js@{version:3-12} | core-js-bundle
library | HTML5 Shiv | html5shiv | html5shim
library | polyfill.io | polyfill.io/v{digit}
library | Polyfill (Fastly) | polyfill-fastly.io | polyfill-fastly.net
library | Polyfill (Cloudflare) | cloudflare.com/polyfill/
library | Apollo GraphQL | __APOLLO_STATE__
library | D3 | d3js.org/d3.v{version:1-8} | /d3@{version:1-12} | /d3/{version:3-12}/ | /d3(.min|).js
library | Chart.js | chart.js@{version:1-12} | Chart.js/{version:3-12}/ | /chart(.umd|)(.min|).js | /Chart(.bundle|)(.min|).js
library | Highcharts | code.highcharts.com | /highcharts(.min|).js
library | ApexCharts | apexcharts
library | Plotly | cdn.plot.ly
library | ECharts | echarts@{version:3-12} | /echarts(.min|).js
library | MathJax | mathjax@{version:1-12} | MathJax.js | /mathjax/{version:3-12}/ | mathjax
library | KaTeX | katex@{version:3-12} | KaTeX/{version:3-12}/ | /katex(.min|).(js|css)
library | Prism | prismjs@{version:3-12} | prism/{version:3-12}/ | /prism(.min|).(js|css)
library | highlight.js | highlight.js/{version:3-12}/ | highlightjs/cdn-release@{version:3-12} | /highlight(.min|.pack|).js
library | Mermaid | mermaid@{version:1-12} | /mermaid(.min|).js
library | Video.js | video.js/{version:3-12}/ | vjs.zencdn.net/{version:3-12}/ | vjs.zencdn.net | /video-js | /video(.min|).js
library | Plyr | cdn.plyr.io/{version:3-12}/ | cdn.plyr.io | /plyr(.min|).(js|css)
library | hls.js | hls.js@{version:1-12} | /hls(.min|).js
library | Fancybox | @fancyapps/ui@{version:3-12} | fancybox
library | Magnific Popup | magnific-popup
library | PhotoSwipe | photoswipe
library | GLightbox | glightbox
library | Isotope | isotope.pkgd
library | Masonry | masonry.pkgd | /masonry(.min|).js
library | lazysizes | lazysizes
library | Select2 | select2@{version:3-12} | select2/{version:3-12}/ | /select2{dash:0-12}(.min|).(js|css)
library | Flatpickr | flatpickr
library | Popper | @popperjs/core@{version:1-12} | popper.js/{version:3-12}/ | /popper(.min|).js
library | Tippy.js | tippy.js@{version:1-12} | tippy-bundle
library | SweetAlert2 | sweetalert2
library | Axios | axios@{version:3-12} | axios/{version:3-12}/ | /axios(.min|).js
library | Leaflet | leaflet@{version:3-12} | leaflet/{version:3-12}/ | /leaflet(.min|).(js|css)
library | Workbox | workbox-{word:4-20}
library | Swagger UI | swagger-ui
library | Redoc | redoc.standalone
library | Scalar | @scalar/api-reference
library | Yjs | /yjs@{version:1-12}

# what the content is kept in
builder | WordPress | /wp-(content|includes)/{path:0-50} | /app/uploads/{digit:4-4}/{digit:2-2}/
builder | WordPress Block Editor | class="{quoted:0-200}{edge}wp-block-{dash:1-40}
builder | WordPress.com | s0.wp.com/wp-content | s1.wp.com/wp-content | s2.wp.com/wp-content
builder | Squarespace | static1.squarespace.com | assets.squarespace.com | images.squarespace-cdn.com | This is Squarespace.
builder | Wix | static.parastorage.com | siteassets.parastorage.com | static.wixstatic.com
builder | Webflow | data-wf-(page|site)="{word:1-30}" | cdn.prod.website-files.com | assets-global.website-files.com
builder | Framer | framerusercontent.com
builder | Shopify | cdn.shopify.com | name="shopify-digital-wallet" | shopifycloud
builder | BigCommerce | cdn11.bigcommerce.com | bigcommerce.com/s-
builder | Adobe Commerce (Magento) | /static/version{digit:5-14}/frontend/ | Magento_ | mage/cookies
builder | PrestaShop | prestashop | /modules/ps_
builder | OpenCart | catalog/view/theme | catalog/view/javascript
builder | Salesforce Commerce Cloud | demandware.static | demandware.store | demandware.net
builder | Shopware | /bundles/storefront/
builder | SAP Commerce | /_ui/responsive/ | yacceleratorstorefront
builder | VTEX | vtexassets.com | vteximg.com.br
builder | Volusion | /v/vspfiles/
builder | Ecwid | app.ecwid.com
builder | Snipcart | cdn.snipcart.com
builder | Weebly | editmysite.com
builder | Duda | cdn-website.com
builder | GoDaddy Websites | img1.wsimg.com
builder | Drupal | drupal-settings-json | /sites/default/files/ | /sites/default/themes/ | /core/misc/drupal | Drupal.settings
builder | Joomla | /media/jui/ | /media/system/js/ | /components/com_
builder | TYPO3 | /typo3temp/ | /typo3conf/ | /_assets/{hex:32-32}/
builder | Adobe Experience Manager | /etc.clientlibs/ | /etc/designs/ | /content/dam/
builder | Adobe Edge Delivery | /scripts/aem.js | /scripts/lib-franklin.js | rum.hlx.page | rum.aem.page
builder | Sitecore | /-/media/ | /~/media/
builder | Optimizely CMS | /globalassets/ | /EPiServer/ | episerver
builder | Kentico | /CMSPages/GetResource | /getmedia/
builder | DNN | /DesktopModules/ | /Portals/0/ | /Portals/_default/
builder | SharePoint | /_layouts/15/
builder | Liferay | /o/frontend- | Liferay.ThemeDisplay
builder | Craft CMS | /cpresources/
builder | Ghost | ghost-sdk | /ghost/api/ | data-ghost=" | @tryghost/
builder | HubSpot CMS | /hs-fs/hubfs/ | /_hcms/ | hubspotusercontent | static.hsappstatic.net/cms
builder | Substack | substackcdn.com
builder | Medium | cdn-client.medium.com
builder | Blogger | www.blogger.com/static | blogger.googleusercontent.com
builder | Tumblr | assets.tumblr.com
builder | Super | super-static-assets
builder | Bubble | cdn.bubble.io
builder | Unbounce | builder-assets.unbounce.com
builder | ClickFunnels | clickfunnels.com
builder | Kajabi | kajabi-cdn.com | kajabi-storefronts
builder | Teachable | teachablecdn.com
builder | Thinkific | cdn.thinkific.com
builder | Discourse | discourse-cdn.com | name="discourse_theme_id" | data-discourse- | discourse-assets
builder | XenForo | data-xf-init | /js/xf/
builder | vBulletin | vbulletin
builder | phpBB | phpbb
builder | Invision Community | invisioncic.com | ipsLayout_ | ipsQueryLog
builder | Vanilla Forums | vanillaforums | vanillicon.com
builder | Khoros | lithium/nodes | li.common.js | /html/assets/lia-
builder | MediaWiki | /load.php?{open:0-60}modules= | wgServer | mw.loader
builder | Contentful | (images|assets|videos).ctfassets.net
builder | Sanity | cdn.sanity.io
builder | Prismic | images.prismic.io | cdn.prismic.io
builder | Storyblok | a(-us|).storyblok.com
builder | DatoCMS | www.datocms-assets.com
builder | Contentstack | images.contentstack.io | assets.contentstack.io | cdn.contentstack.io
builder | Hygraph | media.graphassets.com | graphcms.com
builder | Kontent.ai | kc-usercontent.com
builder | ButterCMS | cdn.buttercms.com
builder | Cosmic | cdn.cosmicjs.com | imgix.cosmicjs.com
builder | Builder.io | cdn.builder.io
builder | Plasmic | plasmic.app
builder | Arc XP | arc-anglerfish | Fusion.globalContent
builder | Mintlify | mintcdn.com | mintlify(-assets|.app|.b-cdn)
builder | ReadMe | cdn.readme.io
builder | GitBook | (api|content|static{dash:0-12}).gitbook.com
builder | Read the Docs | assets.readthedocs.org | readthedocs-addons
builder | Docusaurus | data-docusaurus | docusaurus
builder | VitePress | __VP_HASH_MAP__ | vitepress
builder | Material for MkDocs | mkdocs-material
builder | Sphinx | documentation_options.js | /_static/pygments.css
builder | Zendesk Guide | /hc/theming_assets/
builder | Salesforce Experience Cloud | /s/sfsites/ | sfsites
plugin | Yoast SEO | optimized with the Yoast SEO plugin v{version:1-12} | optimized with the Yoast SEO Premium plugin v{version:1-12} | Yoast SEO
plugin | Rank Math SEO | Optimization by Rank Math
plugin | All in One SEO | All in One SEO {version:1-12} | All in One SEO Pro {version:1-12}
plugin | WP Rocket | Performance optimized by WP Rocket | RocketPreloadLinksConfig | /cache/min/1/wp-
plugin | W3 Total Cache | optimized by W3 Total Cache
plugin | LiteSpeed Cache | LiteSpeed Cache {version:1-12} | /litespeed/(js|css)/
plugin | WP Super Cache | WP-Super-Cache
plugin | WP Fastest Cache | WP Fastest Cache
plugin | Autoptimize | /cache/autoptimize/
plugin | Redis Object Cache | Redis Object Cache
plugin | Header Footer Code Manager | HFCM by 99 Robots
plugin | WPBakery Page Builder | js_composer(.min|_front) | class="{quoted:0-160}{edge}wpb_(row|column|wrapper)
plugin | MonsterInsights | Google Analytics by MonsterInsights
plugin | Site Kit by Google | snippet added by Site Kit
plugin | GTM4WP | Google Tag Manager for WordPress by gtm4wp

# what it measures with
analytics | Google Analytics | googletagmanager.com/gtag/js?id=(G|UA)-{word:4-14} | google-analytics.com/{word:1-12}.js | google-analytics.com
analytics | Google tag | googletagmanager.com/gtag/js?id=GT-{word:4-14}
tags | Google Tag Manager | googletagmanager.com/gtm.js | googletagmanager.com/ns.html | GTM-{code:5-9}
tags | Adobe Experience Platform Tags | assets.adobedtm.com
tags | Tealium | tags.tiqcdn.com | tealiumiq.com
tags | Ensighten | nexus.ensighten.com
tags | Piwik PRO | containers.piwik.pro | .piwik.pro/
tags | Commanders Act | cdn.tagcommander.com
analytics | Adobe Analytics | .sc.omtrdc.net | AppMeasurement(.min|).js | .2o7.net
analytics | Segment | cdn.segment.(com|io)
analytics | PostHog | (us|eu|app)(-assets|).(i|)(.|)posthog.com | posthog.init
analytics | Plausible | plausible.io/js
analytics | Fathom | cdn.usefathom.com
analytics | Umami | cloud.umami.is | analytics.umami.is
analytics | Simple Analytics | simpleanalyticscdn.com
analytics | GoatCounter | gc.zgo.at
analytics | Pirsch | api.pirsch.io
analytics | Rybbit | rybbit.io/api/script.js
analytics | Ahrefs Analytics | analytics.ahrefs.com
analytics | Dub | dubcdn.com/analytics
analytics | Vercel Analytics | /_vercel/(insights|speed-insights) | va.vercel-scripts.com
analytics | Cloudflare Web Analytics | static.cloudflareinsights.com
analytics | WordPress.com Stats | stats.wp.com
analytics | Amplitude | cdn.amplitude.com | api(|0|1|2|3|4|5|6|7|8|9).amplitude.com
analytics | Mixpanel | cdn.mxpnl.com | api(-js|).mixpanel.com
analytics | Heap | cdn.heapanalytics.com | heap-api.com | heapanalytics.com
analytics | Hotjar | static.hotjar.com | script.hotjar.com
analytics | FullStory | (edge.|)fullstory.com/s/fs.js
analytics | Microsoft Clarity | clarity.ms/tag | scripts.clarity.ms
analytics | Contentsquare | t.contentsquare.net | contentsquare.net
analytics | Quantum Metric | cdn.quantummetric.com
analytics | LogRocket | cdn.logrocket.io | cdn.lr-ingest. | cdn.lr-in-prod.com
analytics | Smartlook | web-sdk.smartlook.com | rec.smartlook.com
analytics | Mouseflow | cdn.mouseflow.com
analytics | Crazy Egg | script.crazyegg.com
analytics | Lucky Orange | luckyorange.com | luckyorange.net
analytics | Pendo | cdn.pendo.io | cdn.eu.pendo.io
analytics | Woopra | static.woopra.com
analytics | Matomo | matomo.(js|php) | piwik.(js|php) | cdn.matomo.cloud
analytics | RudderStack | cdn.rudderlabs.com
analytics | Snowplow | GlobalSnowplowNamespace
analytics | mParticle | jssdkcdns.mparticle.com
analytics | Chartbeat | static.chartbeat.com
analytics | Parse.ly | cdn.parsely.com | experiments.parsely.com
analytics | Comscore | scorecardresearch.com
analytics | Quantcast | quantserve.com
analytics | Siteimprove | siteimproveanalytics.(com|io)
analytics | StatCounter | statcounter.com/counter
analytics | Gauges | secure.gaug.es
analytics | Yandex Metrica | mc.yandex.(ru|com)
analytics | Baidu Analytics | hm.baidu.com
analytics | Digital Analytics Program | dap.digitalgov.gov
analytics | Triple Whale | config-security.com
analytics | Northbeam | j.northbeam.io
analytics | Elevar | getelevar.com
analytics | CallRail | cdn.callrail.com
analytics | CallTrackingMetrics | .tctm.co
analytics | Invoca | solutions.invocacdn.com
analytics | Pingdom | rum-static.pingdom.net
analytics | SpeedCurve | cdn.speedcurve.com
analytics | Akamai mPulse | go-mpulse.net | BOOMR_API_key
analytics | Request Metrics | cdn.requestmetrics.com
analytics | Clearbit | (tag|x).clearbitscripts.com | js.clearbit.com
analytics | 6sense | j.6sc.co | b.6sc.co
analytics | Demandbase | tag.demandbase.com | scripts.demandbase.com
analytics | ZoomInfo | ws.zoominfo.com | js.zi-scripts.com
analytics | Leadfeeder | sc.lfeeder.com | lftracker.leadfeeder.com
analytics | Bombora | ml314.com
analytics | Bizible | cdn.bizible.com
analytics | RB2B | b2bjsstore
analytics | Common Room | cdn.cr-relay.com
analytics | Koala | cdn.getkoala.com
analytics | Warmly | getwarmly.com
analytics | Apollo.io | assets.apollo.io

# whom it writes to
marketing | HubSpot | js.hs-(scripts|analytics|banner).(com|net) | hs-scripts.com | js.hsforms.net | js.hubspot.com | js.usemessages.com | js.hscollectedforms.net | js.hsadspixel.net
marketing | Marketo | munchkin.marketo.net | .marketo.com/js/forms2
marketing | Salesforce Pardot | pi.pardot.com | go.pardot.com
marketing | Salesforce Personalization | cdn.evgnet.com
marketing | Oracle Eloqua | img.en25.com
marketing | ActiveCampaign | diffuser-cdn.app-us1.com | trackcmp.net
marketing | Klaviyo | static.klaviyo.com | a.klaviyo.com
marketing | Mailchimp | chimpstatic.com | list-manage.com | cdn-images.mailchimp.com | downloads.mailchimp.com
marketing | Kit (ConvertKit) | f.convertkit.com | convertkit.com/ckjs
marketing | Brevo | sibautomation.com | cdn.brevo.com | sibforms.com
marketing | Drip | tag.getdrip.com
marketing | Omnisend | omnisnippet1.com
marketing | Attentive | cdn.attn.tv
marketing | Postscript | sdk.postscript.io
marketing | Privy | widget.privy.com
marketing | OptinMonster | a.omappapi.com | a.optmnstr.com | a.opmnstr.com
marketing | Sumo | load.sumo.com | load.sumome.com
marketing | ConvertBox | cdn.convertbox.com
marketing | Justuno | cdn.jst.ai | my.jst.ai
marketing | Wunderkind | tag.wknd.ai | bounceexchange.com
marketing | Digioh | lightboxcdn.com
marketing | Listrak | listrakbi.com
marketing | Bluecore | bluecore.com
marketing | Dotdigital | trackedlink.net
marketing | SAP Emarsys | cdn.scarabresearch.com
marketing | Cordial | track.cordial.io
marketing | Braze | js.appboycdn.com
marketing | Iterable | js.iterable.com
marketing | Customer.io | assets.customer.io | cdp.customer.io
marketing | OneSignal | cdn.onesignal.com
marketing | Pushly | cdn.p-n.io
marketing | Airship | aswpsdkus.com
marketing | Sailthru | sail-horizon.com
marketing | Constant Contact | static.ctctcdn.com
marketing | beehiiv | embeds.beehiiv.com
marketing | Poool | assets.poool.fr
marketing | Piano | cdn.tinypass.com | experience.tinypass.com

# whom it advertises with, and whose advertisements it shows
ads | Google Ads | googleadservices.com | googletagmanager.com/gtag/js?id=AW-{digit:4-14} | AW-{digit:8-12} | pagead/viewthroughconversion
ads | Google Ad Manager | securepubads.g.doubleclick.net | googletagservices.com/tag/js/gpt.js
ads | Google AdSense | pagead2.googlesyndication.com/pagead/js | name="google-adsense-account" | name="google-adsense-platform-account"
ads | Google Campaign Manager | fls.doubleclick.net | ad.doubleclick.net/ddm
ads | Google IMA | imasdk.googleapis.com
ads | Microsoft Advertising | bat.bing.(com|net)
ads | Meta Pixel | /fbevents.js | facebook.com/tr?id={digit:6-20} | fbq{left}'init'
ads | LinkedIn Insight Tag | snap.licdn.com | _linkedin_partner_id | px.ads.linkedin.com
ads | X pixel | static.ads-twitter.com | analytics.twitter.com
ads | TikTok Pixel | analytics.tiktok.com
ads | Pinterest Tag | s.pinimg.com/ct/ | ct.pinterest.com
ads | Reddit Pixel | redditstatic.com/ads/pixel.js | alb.reddit.com
ads | Snap Pixel | sc-static.net/scevent.min.js
ads | Quora Pixel | a.quora.com/qevents.js
ads | Nextdoor Pixel | ads.nextdoor.com
ads | Spotify Ad Analytics | pixel.byspotify.com
ads | Amazon Publisher Services | amazon-adsystem.com/aax2/ | aps.amazon-adsystem.com
ads | Amazon Associates | z-na.amazon-adsystem.com | ws-na.amazon-adsystem.com
ads | Amazon Ads | s.amazon-adsystem.com
ads | Criteo | static.criteo.net | dynamic.criteo.com | gum.criteo.com
ads | AdRoll | s.adroll.com | d.adroll.com
ads | Taboola | cdn.taboola.com | trc.taboola.com
ads | Outbrain | widgets.outbrain.com | amplify.outbrain.com
ads | The Trade Desk | js.adsrvr.org | insight.adsrvr.org | match.adsrvr.org
ads | StackAdapt | srv.stackadapt.com
ads | Simpli.fi | tag.simpli.fi | i.simpli.fi
ads | Mediavine | scripts.mediavine.com | exchange.mediavine.com
ads | Raptive | ads.adthrive.com
ads | Ezoic | ezojs.com | ezoic.net | ezodn.com
ads | Freestar | a.pub.network
ads | Playwire | cdn.intergient.com | cdn.intergi.com
ads | Monumetric | monu.delivery
ads | Carbon Ads | cdn.carbonads.com | srv.carbonads.net
ads | BuySellAds | buysellads.
ads | EthicalAds | media.ethicalads.io
ads | Index Exchange | indexww.com
ads | Magnite | rubiconproject.com
ads | PubMatic | ads.pubmatic.com
ads | OpenX | .openx.net
ads | Xandr | adnxs.com
ads | DoubleVerify | doubleverify.com
ads | Integral Ad Science | adsafeprotected.com
ads | Confiant | confiant-integrations.net
ads | Blockthrough | btloader.com
ads | Primis | live.primis.tech
ads | Browsi | cdn.browsiprod.com
ads | LiveRamp | privacymanager.io
ads | LiveIntent | b-code.liadm.com
ads | Lotame | crwdcntrl.net
ads | Permutive | cdn.permutive.com | permutive.app
ads | ID5 | id5-sync.com
ads | BlueKai | tags.bluekai.com
ads | Skimlinks | s.skimresources.com
ads | Sovrn | cdn.viglink.com | ap.lijit.com
ads | Awin | dwin1.com
ads | ShareASale | shareasale.com
ads | Impact | impactradius-event.com | utt.impactcdn.com
ads | Rakuten Advertising | tag.rmp.rakuten.com
ads | CJ Affiliate | mczbf.com
ads | Refersion | .refersion.com
ads | PartnerStack | js.partnerstack.com
ads | Rewardful | r.wdfl.co
ads | FirstPromoter | cdn.firstpromoter.com
ads | Tolt | cdn.tolt.io
ads | Stay22 | scripts.stay22.com
ads | ClickCease | clickcease.com

# what it tries out
experiments | LaunchDarkly | (app|clientstream|events).launchdarkly.com
experiments | Statsig | statsigapi.net | featuregates.org | statsig-js
experiments | Optimizely | cdn.optimizely.com | logx.optimizely.com
experiments | VWO | dev.visualwebsiteoptimizer.com
experiments | AB Tasty | try.abtasty.com
experiments | Convert | convertexperiments.com
experiments | Google Optimize | googleoptimize.com/optimize.js
experiments | Dynamic Yield | cdn.dynamicyield.com | st.dynamicyield.com
experiments | Intellimize | cdn.intellimize.co
experiments | Mutiny | mutinycdn.com
experiments | Split | cdn.split.io | sdk.split.io
experiments | GrowthBook | cdn.growthbook.io
experiments | Kameleoon | .kameleoon.(eu|io)
experiments | Monetate | monetate.net
experiments | Adobe Target | .tt.omtrdc.net

errors | Sentry | sentry-cdn.com | name="sentry-trace" | .ingest.(us.|de.|)sentry.io
errors | Datadog | datadoghq-browser-agent.com | browser-intake-{dash:0-20}datadoghq.com
errors | New Relic | js-agent.newrelic.com | window.NREUM | bam.nr-data.net
errors | Bugsnag | d2wy8f7a9ursnm.cloudfront.net | sessions.bugsnag.com
errors | Rollbar | cdn.rollbar.com | libs/rollbar.js
errors | Raygun | cdn.raygun.io
errors | Honeybadger | js.honeybadger.io
errors | TrackJS | cdn.trackjs.com
errors | Dynatrace | js-cdn.dynatrace.com | ruxitagentjs
errors | AppDynamics | cdn.appdynamics.com
errors | Azure Application Insights | js.monitor.azure.com | az416426.vo.msecnd.net

# who takes the money
payments | Stripe | js.stripe.com | checkout.stripe.com
payments | Paddle | cdn.paddle.com
payments | PayPal | www.paypal(objects|).com/sdk | paypalobjects.com/api/checkout | paypal.com/sdk/js
payments | Braintree | js.braintreegateway.com
payments | Adyen | checkoutshopper-{dash:1-20}.adyen.com
payments | Square | web.squarecdn.com | js.squareup.com
payments | Klarna | js.klarna.com | x.klarnacdn.net
payments | Afterpay | js.afterpay.com | static.afterpay.com | js.afterpay
payments | Affirm | cdn1.affirm.com
payments | Sezzle | widget.sezzle.com
payments | Shop Pay | https://shop.app
payments | Apple Pay | applepay.cdn-apple.com
payments | Google Pay | pay.google.com/gp/p/js
payments | Amazon Pay | payments-amazon.com
payments | Checkout.com | cdn.checkout.com
payments | Razorpay | checkout.razorpay.com
payments | Mollie | js.mollie.com
payments | Chargebee | js.chargebee.com
payments | Recurly | js.recurly.com
payments | Lemon Squeezy | lemonsqueezy.com
payments | Gumroad | gumroad.com/js
payments | FastSpring | sbl.onfastspring.com
payments | Zuora | static.zuora.com
payments | Authorize.net | js.authorize.net
payments | Bolt | connect.bolt.com
payments | Donorbox | donorbox.org
shop | Recharge | rechargecdn.com | rechargeapps.com
shop | Rebuy | rebuyengine.com
shop | Smile.io | js.smile.io
shop | LoyaltyLion | sdk.loyaltylion.net
shop | Nosto | connect.nosto.com
shop | Searchspring | searchspring.net
shop | Klevu | js.klevu.com
shop | Constructor | cnstrc.com
shop | Bloomreach | cdn.brcdn.com
shop | Bold Commerce | boldapps.net
shop | Shogun | getshogun.com | i.shgcdn.com
shop | PageFly | cdn.pagefly.io
shop | Replo | replocdn.com
shop | Swym | swymrelay.com
shop | Global-e | global-e.com
shop | Stylitics | web-assets.stylitics.com
shop | Extend | sdk.helloextend.com
shop | Redo | getredo.com
shop | Route | routeapp.io
shop | Narvar | narvar.com
shop | Signifyd | cdn-scripts.signifyd.com
shop | Riskified | beacon.riskified.com
shop | True Fit | cdn.truefitcorp.com
shop | Fit Analytics | fitanalytics.com

# whom its visitors talk to
support | Intercom | widget.intercom.io | js.intercomcdn.com | intercomSettings
support | Zendesk | static.zdassets.com
support | Drift | js.driftt.com | js.drift.com
support | LiveChat | cdn.livechatinc.com
support | tawk.to | embed.tawk.to
support | Tidio | code.tidio.co
support | Olark | static.olark.com
support | Freshworks | wchat.freshchat.com | widget.freshworks.com
support | Gorgias | gorgias.chat
support | Gladly | cdn.gladly.com
support | Kustomer | cdn.kustomerapp.com
support | Help Scout | beacon-v2.helpscout.net
support | Front | chat-assets.frontapp.com
support | Chatwoot | app.chatwoot.com
support | Ada | static.ada.support
support | LivePerson | lptag.liveperson.net
support | Genesys | apps.mypurecloud.com
support | Salesforce Service Cloud | service.force.com/embeddedservice | salesforceliveagent.com
support | Zoho SalesIQ | salesiq.zoho
support | JivoChat | code.jivosite.com
support | Smartsupp | smartsuppchat.com
support | Podium | connect.podium.com
support | Qualified | js.qualified.com
support | Pylon | widget.usepylon.com
support | Crisp | client.crisp.chat
support | Plain | chat.cdn-plain.com
support | Kapa.ai | widget.kapa.ai
support | Inkeep | @inkeep/
support | Chatbase | chatbase.co/embed
support | Voiceflow | cdn.voiceflow.com
support | UserVoice | widget.uservoice.com
support | Canny | canny.io/sdk.js
support | Featurebase | do.featurebase.app
support | Beamer | app.getbeamer.com
support | Headway | cdn.headwayapp.co
support | Appcues | fast.appcues.com
support | Userpilot | js.userpilot.io
support | Userflow | js.userflow.com
support | WalkMe | cdn.walkme.com
booking | Calendly | assets.calendly.com | calendly.com/assets
booking | Cal.com | app.cal.com/embed | cal.com/embed.js
booking | Chili Piper | chilipiper.com
booking | SavvyCal | embed.savvycal.com
booking | Acuity Scheduling | acuityscheduling.com
booking | RevenueHero | revenuehero.io
booking | Default | import-cdn.default.com
booking | OpenTable | opentable.com/widget
booking | Resy | widgets.resy.com
booking | Mindbody | widgets.mindbodyonline.com
booking | GetYourGuide | widget.getyourguide.com
forms | Typeform | embed.typeform.com
forms | Jotform | form.jotform.com | cdn.jotfor.ms | js.jotform.com
forms | Formstack | formstack.com/forms
forms | Google Forms | docs.google.com/forms
forms | Tally | tally.so/widgets
forms | Formspree | formspree.io
forms | Fillout | fillout.com/embed
forms | Airtable | airtable.com/embed
forms | SurveyMonkey | widget.surveymonkey.com
forms | Qualtrics | siteintercept.qualtrics.com
forms | Medallia | kampyle.com | digital-cloud.medallia.com
forms | Verint ForeSee | gateway.foresee.com
forms | Survicate | survey.survicate.com
forms | Sprig | cdn.sprig.com
reviews | Judge.me | judge.me
reviews | Yotpo | yotpo.com
reviews | Trustpilot | widget.trustpilot.com
reviews | Bazaarvoice | bazaarvoice.com
reviews | PowerReviews | ui.powerreviews.com
reviews | Okendo | okendo.io
reviews | Stamped | stamped.io
reviews | Loox | loox.io
reviews | REVIEWS.io | widget.reviews.(io|co.uk)
reviews | Feefo | api.feefo.com | register.feefo.com
reviews | Trusted Shops | widgets.trustedshops.com
reviews | Shopify Product Reviews | productreviews.shopifycdn.com
reviews | Shopper Approved | shopperapproved.com
reviews | G2 | tracking.g2crowd.com
reviews | Capterra | ct.capterra.com
reviews | Birdeye | birdeye.com/embed
reviews | Elfsight | elfsight.com | elfsightcdn.com
social | Facebook SDK | connect.facebook.net/{word:2-8}/(sdk|all) | connect.facebook.net/{word:2-8}/sdk.js
social | X widgets | platform.twitter.com
social | Instagram embed | instagram.com/embed.js
social | TikTok embed | tiktok.com/embed.js
social | Pinterest widgets | assets.pinterest.com
social | LinkedIn widgets | platform.linkedin.com
social | AddToAny | static.addtoany.com
social | AddThis | s7.addthis.com
social | ShareThis | sharethis.com
social | Shareaholic | shareaholic.net
social | Reddit embed | embed.reddit.com | embed.redditmedia.com
social | Disqus | disqus.com/embed.js | disquscdn.com
social | giscus | giscus.app
social | utterances | utteranc.es
social | OpenWeb | launcher.spot.im | spot.im/
social | Viafoura | cdn.viafoura.net
social | Curator.io | cdn.curator.io
social | Flockler | plugins.flockler.com
hiring | Greenhouse | boards.greenhouse.io/embed | job-boards.greenhouse.io/embed
hiring | Lever | api.lever.co
hiring | Workable | workable.com/assets/embed.js
hiring | Ashby | jobs.ashbyhq.com
hiring | BambooHR | bamboohr.com/js/embed
hiring | Teamtailor | teamtailor-cdn.com
language | Weglot | cdn.weglot.com
language | Localize | global.localizecdn.com
language | Transifex | cdn.transifex.com
language | Google Translate | translate.google.com/translate_a | translate_a/element.js
search | Algolia | algolianet.com | algolia.net | @docsearch | class="DocSearch | docsearch(.min|).(js|css)
search | Coveo | cloud.coveo.com
search | Yext | assets.sitescdn.net
search | Google Programmable Search | cse.google.com/cse
search | Swiftype | s.swiftypecdn.com
search | Typesense | typesense
search | Meilisearch | meilisearch
search | Pagefind | /pagefind/
search | Cludo | customer.cludo.com
search | AddSearch | addsearch.com
search | Search.gov | search.usa.gov

# who is let in, and what is asked first
guard | Cloudflare Turnstile | challenges.cloudflare.com
guard | reCAPTCHA | (google|gstatic).com/recaptcha | recaptcha.net
guard | hCaptcha | hcaptcha.com/1 | js.hcaptcha.com
guard | Arkose Labs | arkoselabs.com | funcaptcha.com
guard | Friendly Captcha | friendly-challenge
guard | GeeTest | static.geetest.com
guard | HUMAN | client.perimeterx.net | px-cdn.net | px-cloud.net
guard | DataDome | js.datadome.co | captcha-delivery.com
guard | AWS WAF | awswaf.com
guard | Imperva | _Incapsula_Resource
guard | CleanTalk | cleantalk.org
guard | Sift | cdn.sift.com
guard | TrustedSite | cdn.ywxi.net
login | Clerk | clerk.accounts.dev | clerk-js
login | Auth0 | cdn.auth0.com
login | Okta | oktacdn.com
login | Google Sign-In | accounts.google.com/gsi/client | apis.google.com/js/platform.js
login | Sign in with Apple | appleid.cdn-apple.com
login | Stytch | js.stytch.com
login | Memberstack | memberstack.com
login | Outseta | cdn.outseta.com
login | SAP Customer Data Cloud | .gigya.com/js
consent | OneTrust | cdn.cookielaw.org | otSDKStub | onetrust.com
consent | Cookiebot | consent.cookiebot.(com|eu)
consent | Osano | cmp.osano.com
consent | Transcend | transcend-cdn.com
consent | TrustArc | consent.trustarc.com | consent.truste.com
consent | CookieYes | cdn-cookieyes.com
consent | Termly | app.termly.io
consent | Usercentrics | usercentrics.eu
consent | iubenda | cdn.iubenda.com | cs.iubenda.com
consent | Didomi | sdk.privacy-center.org
consent | InMobi Choice | cmp.quantcast.com | cmp.inmobi.com
consent | Sourcepoint | cdn.privacy-mgmt.com
consent | Ketch | ketchcdn.com
consent | Crownpeak | c.evidon.com
consent | Securiti | securiti.ai
consent | Cookie-Script | cdn.cookie-script.com
consent | Civic Cookie Control | cc.cdn.civiccomputing.com
consent | CookieFirst | consent.cookiefirst.com
consent | Cookiehub | cookiehub.net | cookiehub.eu
consent | Axeptio | static.axept.io
consent | tarteaucitron | tarteaucitron
consent | Google Funding Choices | fundingchoicesmessages.google.com
access | accessiBe | acsbapp.com | acsbap.com
access | UserWay | cdn.userway.org
access | AudioEye | audioeye.com
access | EqualWeb | cdn.equalweb.com
access | Recite Me | api.reciteme.com
access | ReadSpeaker | readspeaker.com

# where its letters, pictures, films and files come from
fonts | Google Fonts | fonts.(googleapis|gstatic).com
fonts | Adobe Fonts | use.typekit.(net|com) | p.typekit.net
fonts | Font Awesome | font-awesome/{version:3-12}/ | fontawesome.com/releases/v{version:3-12}/ | fontawesome-free@{version:3-12} | kit.fontawesome.com | use.fontawesome.com | font-awesome | fontawesome
fonts | Bunny Fonts | fonts.bunny.net
fonts | Fontshare | api.fontshare.com
fonts | Cloud.typography | cloud.typography.com
fonts | Monotype | fast.fonts.net
pictures | Cloudinary | res.cloudinary.com
pictures | imgix | .imgix.net
pictures | ImageKit | ik.imagekit.io
pictures | Uploadcare | ucarecdn.com
pictures | Sirv | .sirv.com
pictures | Cloudflare Images | imagedelivery.net | /cdn-cgi/image/
pictures | Adobe Dynamic Media | scene7.com
pictures | Bynder | .bynder.com
pictures | NitroPack | nitrocdn.com
pictures | ShortPixel | cdn.shortpixel.ai
pictures | Optimole | .i.optimole.com
pictures | EWWW | exactdn.com
pictures | Jetpack images | i0.wp.com | i1.wp.com | i2.wp.com
pictures | Gravatar | gravatar.com/avatar
pictures | Unsplash | images.unsplash.com
video | YouTube | youtube.com/embed | youtube-nocookie.com/embed | youtube.com/iframe_api | youtube.com/player_api
video | Vimeo | player.vimeo.com
video | Wistia | fast.wistia.(com|net)
video | Vidyard | play.vidyard.com
video | Mux | stream.mux.com | image.mux.com
video | Brightcove | players.brightcove.net
video | JW Player | cdn.jwplayer.com | content.jwplatform.com | jwpcdn.com
video | Loom | loom.com/embed
video | Cloudflare Stream | cloudflarestream.com | videodelivery.net
video | Dailymotion | dailymotion.com
video | Kaltura | kaltura.com
video | SoundCloud | w.soundcloud.com
video | Spotify embed | open.spotify.com/embed
video | Arcade | demo.arcade.software
video | Navattic | navattic.com
video | Storylane | storylane.io
maps | Google Maps | maps.googleapis.com | maps.google.com/maps | google.com/maps/embed
maps | Mapbox | api.mapbox.com | mapbox-gl
maps | OpenStreetMap | tile.openstreetmap.org | openstreetmap.org/export
maps | HERE | js.api.here.com
maps | ArcGIS | js.arcgis.com
maps | MapLibre | maplibre-gl
maps | Apple MapKit JS | cdn.apple-mapkit.com
files | jsDelivr | cdn.jsdelivr.net
files | cdnjs | cdnjs.cloudflare.com
files | unpkg | unpkg.com
files | esm.sh | https://esm.sh
files | Google Hosted Libraries | ajax.googleapis.com
files | jQuery CDN | code.jquery.com
files | BootstrapCDN | bootstrapcdn.com
files | Amazon S3 | s3.amazonaws.com | s3-{dash:4-20}.amazonaws.com
files | Google Cloud Storage | storage.googleapis.com
files | Azure Blob Storage | blob.core.windows.net
files | Cloudflare R2 | r2.cloudflarestorage.com | .r2.dev
files | DigitalOcean Spaces | digitaloceanspaces.com
files | Vercel Blob | blob.vercel-storage.com
network | Cloudflare | /cdn-cgi/(scripts|challenge-platform|l/email-protection|rum)
backend | Firebase | firebasejs/{version:3-12}/ | firebaseapp.com | firebaseio.com | firebasestorage
backend | Supabase | .supabase.co
backend | Convex | .convex.cloud

# what it has beside the website, and whom it has proven itself to
app | iOS app | name="apple-itunes-app" content="app-id={digit:6-12} | property="al:ios:app_store_id"
app | Android app | name="google-play-app" | property="al:android:package"
account | Google Search Console | name="google-site-verification"
account | Bing Webmaster Tools | name="msvalidate.01"
account | Meta | name="facebook-domain-verification"
account | Pinterest | name="p:domain_verify"
account | Yandex Webmaster | name="yandex-verification"
account | Ahrefs | name="ahrefs-site-verification"
account | Norton Safe Web | name="norton-safeweb-site-verification"
account | Baidu | name="baidu-site-verification"
account | Naver | name="naver-site-verification"

[headers]
hosting | Vercel | x-vercel-id
hosting | Netlify | x-nf-request-id
hosting | GitHub | x-github-request-id
hosting | Fly.io | fly-request-id
hosting | Render | x-render-origin-server
hosting | Railway | server | railway
hosting | Heroku | via | vegur
hosting | Heroku | server | cowboy
hosting | Amazon S3 | server | ^amazons3$
hosting | AWS load balancer | server | ^awselb
hosting | Google Cloud | via | 1.1 google
hosting | Google Cloud | x-cloud-trace-context
hosting | Google Cloud | server | ^google frontend
hosting | WP Engine | x-powered-by | wp engine
hosting | WP Engine | wpe-backend
hosting | Kinsta | x-kinsta-cache
hosting | Kinsta | ki-edge
hosting | Flywheel | x-fw-server
hosting | Pantheon | x-pantheon-styx-hostname
hosting | Acquia | x-ah-environment
hosting | Pressable | x-powered-by | pressable
hosting | WordPress VIP | x-powered-by | wordpress vip
hosting | WordPress.com | host-header | wordpress.com
hosting | WP.cloud | host-header | wpcloud
hosting | Bluehost | host-header | c2hhcmvklmjsdwvob3n0lmnvbq
hosting | Automattic | x-ac
hosting | SiteGround | host-header | 6b7412fb82ca5edfd0917e3957f05d89
hosting | Hostinger | server | ^hcdn
hosting | Hostinger | platform | hostinger
hosting | GoDaddy | x-siteid
hosting | Shopify | x-shopid
hosting | Shopify | powered-by | shopify
hosting | Shopify | x-sorting-hat-podid
hosting | Squarespace | server | ^squarespace
hosting | Wix | x-wix-request-id
hosting | Framer | server | ^framer
hosting | Webflow | x-wf-region
hosting | HubSpot | x-hs-hub-id
hosting | Deno Deploy | server | ^deno/
hosting | Plesk | x-powered-by | plesk
hosting | Azure | x-ms-request-id
hosting | Azure App Service | x-powered-by-plesk | azure
hosting | Platform.sh | x-platform-server
hosting | Amplify | x-amplify
network | Cloudflare | cf-ray
network | Fastly | x-served-by | cache-
network | Fastly | x-fastly-request-id
network | Amazon CloudFront | x-amz-cf-id
network | Akamai | server | akamai
network | Akamai | akamai-grn
network | Akamai | x-akamai-transformed
network | Akamai | x-akam-sw-version
network | Azure Front Door | x-azure-ref
network | bunny.net | server | bunnycdn
network | KeyCDN | server | keycdn
network | Google | server | ^(gws|esf|google frontend|sffe)$
network | Varnish | via | varnish
network | Varnish | x-varnish
network | Sucuri | x-sucuri-id
network | Sucuri | server | sucuri
network | Imperva | x-iinfo
network | Imperva | x-cdn | imperva
network | Edgio | server | ecacc
network | Alibaba Cloud CDN | server | tengine
network | NitroPack | x-nitro-cache
network | QUIC.cloud | x-qc-pop
framework | Next.js | x-powered-by | next.js {version:3-12} | next.js
framework | Next.js | x-nextjs-cache
framework | Next.js | x-nextjs-prerender
framework | Nuxt | x-powered-by | nuxt
framework | Express | x-powered-by | express
framework | PHP | x-powered-by | php/{version:1-12} | php
framework | ASP.NET | x-aspnet-version | {version:1-12}
framework | ASP.NET | x-powered-by | asp.net
framework | ASP.NET MVC | x-aspnetmvc-version | {version:1-12}
framework | Ruby | x-runtime | ^{number:1-}$
framework | Phusion Passenger | x-powered-by | phusion passenger
framework | Python | server | gunicorn | uvicorn | wsgiserver | werkzeug
framework | Java | server | jetty | tomcat | coyote
library | OpenSSL | server | openssl/{version:3-12}
builder | Drupal | x-generator | drupal {version:1-8} | drupal
builder | Drupal | x-drupal-cache
builder | Drupal | x-drupal-dynamic-cache
builder | WordPress | link | api.w.org
builder | WordPress | x-pingback | xmlrpc.php
builder | Adobe Commerce (Magento) | x-magento-cache-id
builder | Adobe Commerce (Magento) | x-magento-tags
builder | Discourse | x-discourse-route
framework | Ruby on Rails | x-discourse-route
builder | Contentful | x-contentful-request-id
builder | Ghost | x-powered-by | ghost
builder | Craft CMS | x-powered-by | craft cms
builder | Sitecore | x-sitecore
builder | TYPO3 | x-typo3-parsetime
builder | Liferay | liferay-portal
builder | MediaWiki | x-powered-by | mediawiki
builder | Salesforce Commerce Cloud | x-dw-request-base-id
plugin | LiteSpeed Cache | x-litespeed-cache
plugin | WP Rocket | x-rocket-nginx-serving-static
plugin | WP Rocket | x-rocket-nginx-bypass
server | nginx | server | ^nginx/{version:3-12} | ^nginx
server | Apache | server | ^apache/{version:3-12} | ^apache
server | Microsoft IIS | server | microsoft-iis/{version:1-8} | microsoft-iis
server | Caddy | server | ^caddy
server | Caddy | via | caddy
server | LiteSpeed | server | litespeed
server | LiteSpeed | x-turbo-charged-by | litespeed
server | Envoy | server | envoy
server | OpenResty | server | openresty/{version:3-16} | openresty
server | Kestrel | server | kestrel
server | Traefik | server | traefik
server | HAProxy | server | haproxy
server | Apache Traffic Server | server | ^ats
system | Ubuntu | server | {left}ubuntu
system | Debian | server | {left}debian
system | CentOS | server | {left}centos
system | Red Hat Enterprise Linux | server | {left}red hat
system | Windows Server | server | microsoft-iis
guard | DataDome | x-datadome
guard | Kasada | x-kpsdk-ct
guard | Vercel Firewall | x-vercel-mitigated

[cookies]
guard | Cloudflare Bot Management | ^__cf_bm$
guard | Akamai Bot Manager | ^(_abck|ak_bmsc|bm_sz|bm_sv|bm_mi)$
guard | DataDome | ^datadome$
guard | HUMAN | ^_px(hd|vid|3|)$
guard | Imperva | ^(visid_incap_|incap_ses_|nlbi_)
guard | AWS WAF | ^aws-waf-token$
guard | Sucuri | ^sucuri_
guard | Reblaze | ^rbzid$
framework | Laravel | ^laravel_session$
framework | Django | ^csrftoken$
framework | PHP | ^PHPSESSID$
framework | ASP.NET | ^ASP.NET_SessionId$
framework | ASP.NET | ^.AspNetCore.
framework | Classic ASP | ^ASPSESSIONID
framework | Java | ^JSESSIONID$
framework | ColdFusion | ^(CFID|CFTOKEN)$
framework | Express | ^connect.sid$
framework | CodeIgniter | ^ci_session$
login | Auth.js | ^(__Host-|__Secure-|)(next-auth|authjs).
builder | Shopify | ^_shopify_(y|s|essential|analytics|marketing)$
builder | WooCommerce | ^(wp_|)woocommerce_
builder | Craft CMS | ^CraftSessionId$
builder | ExpressionEngine | ^exp_(csrf_token|last_visit|last_activity|tracker)$
builder | Adobe Commerce (Magento) | ^(X-Magento-Vary|mage-cache-sessid)$
builder | Salesforce Commerce Cloud | ^(dwsid|dwac_|dwanonymous_)
builder | PrestaShop | ^PrestaShop-
builder | OpenCart | ^OCSESSID$
builder | TYPO3 | ^fe_typo_user$
builder | Drupal | ^SS?ESS{hex:32-32}$
builder | Squarespace | ^(SS_MID|crumb)$
builder | VTEX | ^vtex_
builder | Discourse | ^_forum_session$
builder | XenForo | ^xf_csrf$
hosting | AWS load balancer | ^AWSALB
hosting | AWS load balancer | ^AWSELB
hosting | Google Cloud Load Balancing | ^GCLB$
hosting | Azure App Service | ^ARRAffinity
network | Cloudflare | ^(__cflb|_cfuvid|__cfwaitingroom)$
network | F5 BIG-IP | ^BIGipServer
network | Citrix NetScaler | ^NSC_
errors | Dynatrace | ^dtCookie
errors | AppDynamics | ^ADRUM_
experiments | Optimizely | ~^optimizely

[mx]
mail | Google Workspace | google(mail|).com(.|)$
mail | Microsoft 365 | protection.outlook.com | mx.microsoft
mail | Proofpoint | pphosted.com | ppe-hosted.com
mail | Mimecast | mimecast
mail | Cloudflare Email Routing | mx.cloudflare.net
mail | Cloudflare Email Security | mxrecord.
mail | Fastmail | messagingengine.com
mail | Proton Mail | protonmail
mail | Zoho Mail | zoho
mail | Amazon SES | amazonaws.com
mail | Barracuda | barracudanetworks
mail | Cisco Secure Email | iphmx.com
mail | Trend Micro | trendmicro
mail | Sophos | sophos.com
mail | Trellix | fireeyecloud.com
mail | Symantec Email Security | messagelabs.com
mail | Forcepoint | mailcontrol.com
mail | Hornetsecurity | hornetsecurity.com
mail | N-able Mail Assure | antispamcloud.com
mail | FortiMail | fortimail
mail | Rackspace Email | emailsrvr.com
mail | GoDaddy | secureserver.net
mail | Namecheap Private Email | privateemail.com
mail | Namecheap forwarding | registrar-servers.com
mail | Hostinger | hostinger.com
mail | Titan | titan.email
mail | iCloud Mail | mail.icloud.com
mail | Yandex | mx.yandex
mail | Migadu | migadu.com
mail | ImprovMX | improvmx.com
mail | Forward Email | forwardemail.net
mail | Gandi | gandi.net
mail | OVHcloud | ovh.net
mail | IONOS | ionos | kundenserver.de | 1and1
mail | Mailgun | mailgun.org
mail | SendGrid | sendgrid.net
mail | Postmark | postmarkapp.com

[ns]
dns | Cloudflare | ns.cloudflare.com
dns | Amazon Route 53 | awsdns
dns | NS1 | nsone.net
dns | Google Cloud DNS | googledomains.com
dns | Azure DNS | azure-dns
dns | DNSimple | dnsimple
dns | Akamai | akam.net
dns | UltraDNS | ultradns
dns | Vercel | vercel-dns
dns | GoDaddy | domaincontrol.com
dns | DigitalOcean | digitalocean.com
dns | MarkMonitor | markmonitor
dns | Namecheap | registrar-servers.com
dns | Hostinger | dns-parking.com
dns | Squarespace | squarespacedns.com
dns | Wix | wixdns.net
dns | WordPress.com | wordpress.com
dns | Gandi | gandi.net
dns | OVHcloud | ovh.net | anycast.me
dns | IONOS | ui-dns.
dns | bunny.net | bunny.net
dns | Hetzner | hetzner.
dns | Linode | linode.com
dns | Oracle Dyn | dynect.net
dns | DNS Made Easy | dnsmadeeasy.com
dns | Constellix | constellix
dns | easyDNS | easydns
dns | ClouDNS | cloudns.net
dns | Porkbun | porkbun.com
dns | Hover | hover.com
dns | Name.com | name.com
dns | DreamHost | dreamhost.com
dns | Bluehost | bluehost.com
dns | HostGator | hostgator
dns | SiteGround | siteground
dns | Network Solutions | worldnic.com
dns | CSC | cscdns.net
dns | Rackspace | rackspace.com
dns | WP Engine | wpengine
dns | Alibaba Cloud | hichina.com | alidns.com
dns | DNSPod | dnspod.net
dns | Imperva | impervadns.net | incapdns

[alias]
hosting | Vercel | vercel(-dns|).(com|app) | vercel-dns-{digit:1-}.com
hosting | Netlify | netlify(global|).(app|com)
hosting | GitHub Pages | github.io
hosting | Heroku | heroku(dns|app).com
hosting | Cloudflare Pages | pages.dev
hosting | Webflow | webflow.(com|io)
hosting | Shopify | myshopify.com
hosting | Squarespace | squarespace.com
hosting | Wix | wixdns.net
hosting | Framer | framer.app
hosting | Fly.io | fly.dev
hosting | Render | onrender.com
hosting | Railway | railway.app
hosting | Firebase Hosting | web.app | firebaseapp.com
hosting | AWS Amplify | amplifyapp.com
hosting | Amazon S3 | s3-website
hosting | Azure | azurewebsites.net
hosting | Azure Traffic Manager | trafficmanager.net
hosting | WP Engine | wpengine.com | wpeproxy.com
hosting | Kinsta | kinsta.cloud
hosting | Pantheon | pantheonsite.io
hosting | HubSpot | hubspot.net | hs-sites.com | hubspotpagebuilder
hosting | GitBook | gitbook
hosting | ReadMe | readmessl.com
hosting | Ghost | ghost.io
hosting | Unbounce | unbouncepages.com
hosting | Google Cloud | ghs.googlehosted.com
hosting | Salesforce | force.com
network | Fastly | fastly(lb|).net
network | Amazon CloudFront | cloudfront.net
network | Akamai | edgekey.net | edgesuite.net | akamai(edge|hd|).net
network | Azure Front Door | azurefd.net | azureedge.net | t-msedge.net
network | Cloudflare | cdn.cloudflare.net
network | Imperva | incapdns.net | impervadns.net
network | Sucuri | sucuri.net
network | bunny.net | b-cdn.net
network | KeyCDN | kxcdn.com
network | CDN77 | cdn77.
hosting | AWS load balancer | elb.amazonaws.com
hosting | AWS Global Accelerator | awsglobalaccelerator.com

[sends]
mail | Google Workspace | _spf.google.com
mail | Microsoft 365 | spf.protection.outlook.com
mail | SendGrid | sendgrid.net
mail | Mailgun | mailgun.org
mail | Amazon SES | amazonses.com
mail | Mailchimp | mcsv.net
mail | Mandrill | mandrillapp.com
mail | Salesforce | salesforce.com
mail | Salesforce Marketing Cloud | exacttarget.com
mail | Salesforce Pardot | pardot.com
mail | Marketo | mktomail.com
mail | Postmark | mtasv.net
mail | HubSpot | hubspotemail.net
mail | Zendesk | zendesk.com
mail | Statuspage | stspg-customer.com
mail | SparkPost | sparkpostmail
mail | Freshdesk | freshemail | freshdesk
mail | Help Scout | helpscoutemail
mail | Greenhouse | greenhouse.io
mail | Brevo | spf.sendinblue.com | spf.brevo.com
mail | Mailjet | spf.mailjet.com
mail | Elastic Email | elasticemail.com
mail | Constant Contact | ccsend.com
mail | Customer.io | customeriomail.com
mail | Zoho | zoho.
mail | NetSuite | netsuite.com
mail | Atlassian | _spf.atlassian.net
mail | Qualtrics | qualtrics.com
mail | Firebase | firebasemail.com
mail | Mimecast | mimecast.com
mail | Proofpoint | pphosted.com | ppe-hosted.com
mail | Proton Mail | protonmail
mail | Fastmail | messagingengine.com
mail | GoDaddy | secureserver.net
mail | Rackspace Email | emailsrvr.com
mail | Intercom | intercom.io
mail | KnowBe4 | knowbe4.com
mail | Cvent | cvent
mail | OnDMARC | ondmarc.com
mail | Valimail | vali.email
mail | EasyDMARC | easydmarc

[proof]
account | Google Workspace | ^google-gws-
account | Google Search Console | ^google-site-verification=
account | Microsoft 365 | ^ms=
account | OpenAI | ^openai-domain-verification=
account | Anthropic | ^anthropic-domain-verification
account | 1Password | ^1password-site-verification=
account | Adobe | ^adobe-idp-site-verification=
account | DocuSign | ^docusign=
account | Zoom | ^zoom(_|-)
account | Meta | ^facebook-domain-verification=
account | Cisco Webex | ^(cisco-ci-domain-verification|webexdomainverification)
account | monday.com | ^monday-com-verification=
account | MongoDB | ^mongodb-site-verification=
account | JetBrains | ^jetbrains-domain-verification=
account | LinkedIn | ^linkedin-(site|domain)
account | Have I Been Pwned | ^have-i-been-pwned-verification=
account | TeamViewer | ^teamviewer-sso-verification=
account | KnowBe4 | ^knowbe4-site-verification=
account | HubSpot | ^hubspot-
account | Atlassian | ^atlassian-
account | HackerOne | ^h1-domain
account | Microsoft | ^ms-domain-verification
account | HashiCorp Cloud | ^hcp-domain
account | Have I Been Pwned | ^hibp-verify
account | Razorpay | ^rzp-site
account | OneTrust | ^onetrust-
account | LiveRamp | ^liveramp-
account | LaunchDarkly | ^launchdarkly-
account | PlanetScale | ^planet(-|)scale-
account | Palo Alto Networks | ^paloaltonetworks-
account | GC AI | ^gc-ai-
account | GlobalSign | ^(_|)globalsign-
account | TikTok | ^tiktok-
account | Mail.ru | ^mailru-
account | QQ Mail | ^qqmail-
account | Proton Mail | ^protonmail-
account | ClickHouse | ^clickhouse-
account | DoorDash | ^doordash-
account | Amp | ^amp-by-sourcegraph-
account | Statuspage | ^status(-|)page-
account | Salesforce Pardot | ^pardot{digit:2-}=
account | Brevo | ^(brevo|sendinblue)-code:
account | GitHub | ^_github-
account | Duo | ^duo_sso_verification=
account | Zoho | ^zoho-verification=
account | Amazon SES | ^amazonses:

[folders]
plugin | /wp-content/plugins/{dash:1-60}/ | /app/plugins/{dash:1-60}/
theme | /wp-content/themes/{dash:1-60}/
plugin | /modules/contrib/{dash:1-60}/ | /sites/all/modules/contrib/{dash:1-60}/

[names]
activecampaign-subscription-forms | ActiveCampaign Forms
advanced-ads | Advanced Ads
affiliate-wp | AffiliateWP
all-in-one-seo-pack | All in One SEO
all-in-one-seo-pack-pro | All in One SEO
all in one seo (aioseo) | All in One SEO
all in one seo pro (aioseo) | All in One SEO
astra-addon | Astra Pro
astra-sites | Starter Templates
auto-sizes | Enhanced Responsive Images
bb-plugin | Beaver Builder
breeze | Breeze
cleantalk-spam-protect | CleanTalk
complianz-gdpr | Complianz
complianz-gdpr-premium | Complianz
contact-form-7 | Contact Form 7
convertkit | Kit (ConvertKit)
cookie-law-info | CookieYes
cookie-notice | Cookie Notice
custom-facebook-feed | Smash Balloon Facebook Feed
dominant-color-images | Image Placeholders
duracelltomi-google-tag-manager | GTM4WP
easy-digital-downloads | Easy Digital Downloads
elasticpress | ElasticPress
elementor | Elementor
elementor-pro | Elementor Pro
elementskit-lite | ElementsKit
embed-optimizer | Embed Optimizer
essential-addons-for-elementor-lite | Essential Addons for Elementor
essential-blocks | Essential Blocks
events-calendar-pro | The Events Calendar Pro
fluentform | Fluent Forms
formidable | Formidable Forms
fusion-builder | Avada Builder
generateblocks | GenerateBlocks
give | GiveWP
google-analytics-for-wordpress | MonsterInsights
google-analytics-premium | MonsterInsights
google-site-kit | Site Kit by Google
gp-premium | GP Premium
gravityforms | Gravity Forms
gtranslate | GTranslate
gutenberg | Gutenberg
header-footer-code-manager | Header Footer Code Manager
header-footer-elementor | Ultimate Addons for Elementor
image-prioritizer | Image Prioritizer
instagram-feed | Smash Balloon Instagram Feed
instagram-feed-pro | Smash Balloon Instagram Feed
jet-elements | JetElements
jet-engine | JetEngine
jetpack | Jetpack
js_composer | WPBakery Page Builder
kadence-blocks | Kadence Blocks
kadence-blocks-pro | Kadence Blocks
layerslider | LayerSlider
leadin | HubSpot for WordPress
learnpress | LearnPress
litespeed-cache | LiteSpeed Cache
mailchimp-for-wp | MC4WP
mailpoet | MailPoet
megamenu | Max Mega Menu
memberpress | MemberPress
ml-slider | MetaSlider
nextgen-gallery | NextGEN Gallery
ninja-forms | Ninja Forms
ninja-tables | Ninja Tables
nitropack | NitroPack
official-facebook-pixel | Meta Pixel for WordPress
optimization-detective | Optimization Detective
optinmonster | OptinMonster
oxygen | Oxygen
perfmatters | Perfmatters
performance-lab | Performance Lab
performant-translations | Performant Translations
pixelyoursite | PixelYourSite
pixelyoursite-pro | PixelYourSite
polylang | Polylang
popup-maker | Popup Maker
post-smtp | Post SMTP
real-cookie-banner | Real Cookie Banner
redis-cache | Redis Object Cache
redux | Redux Framework
redux-framework | Redux Framework
revslider | Slider Revolution
seo-by-rank-math | Rank Math SEO
seo-by-rank-math-pro | Rank Math SEO
sfwd-lms | LearnDash
sitepress-multilingual-cms | WPML
smart-slider-3 | Smart Slider 3
social-pug | Hubbub
speculation-rules | Speculative Loading
tablepress | TablePress
td-composer | tagDiv Composer
the-events-calendar | The Events Calendar
thrive-visual-editor | Thrive Architect
translatepress-multilingual | TranslatePress
tutor | Tutor LMS
ultimate-elementor | Ultimate Addons for Elementor
updraftplus | UpdraftPlus
w3-total-cache | W3 Total Cache
web-worker-offloading | Web Worker Offloading
webp-uploads | Modern Image Formats
webtoffee-gdpr-cookie-consent | CookieYes
woocommerce | WooCommerce
woocommerce-gateway-stripe | WooCommerce Stripe
woocommerce-payments | WooPayments
woocommerce-paypal-payments | WooCommerce PayPal Payments
wordfence | Wordfence
wordpress-popular-posts | WordPress Popular Posts
wordpress-seo | Yoast SEO
wordpress-seo-premium | Yoast SEO
wp-fastest-cache | WP Fastest Cache
wp-optimize | WP-Optimize
wp-recipe-maker | WP Recipe Maker
wp-recipe-maker-premium | WP Recipe Maker
wp-rocket | WP Rocket
wp-smushit | Smush
wp-smush-pro | Smush
wp-super-cache | WP Super Cache
wp-user-avatar | ProfilePress
wpdiscuz | wpDiscuz
wpforms | WPForms
wpforms-lite | WPForms
generatepress | GeneratePress
generatepress_child | GeneratePress
hello-elementor | Hello Elementor
smart-mag | SmartMag
twentytwentyfive | Twenty Twenty-Five
twentytwentyfour | Twenty Twenty-Four
twentytwentythree | Twenty Twenty-Three
twentytwentytwo | Twenty Twenty-Two
twentytwentyone | Twenty Twenty-One
`;
