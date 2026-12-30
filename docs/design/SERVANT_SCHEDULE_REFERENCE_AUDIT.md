# Servant Schedule UI — reference audit

**Reviewed:** 2026-12-30  
**Branch:** `feat/servant-schedule-visual-redesign`  
**Scope:** Reference review and design decisions only. This document does not authorize new dependencies, schedule behavior changes, a merge, or a Preview/Production deployment.

## Executive assessment

The strongest references for this work are the uploaded dashboard redesign video, BoardUI, Arc UI, The Internet Designs, and the `una/unslop-ui` review checklist. They offer complementary evidence: a concrete before/after, dense dashboard patterns, practical React components, real screen examples, and a disciplined way to remove visual noise.

The galleries for marketing sites and cinematic motion are useful for discovery, but they are not direct templates for a servant scheduling product. Their visual effects and marketing layouts should not be imported uncritically.

The audit is a review of accessible current pages, repository documentation and visible demos. It is not an exhaustive interaction, accessibility, mobile-device, or paid-library audit. No third-party component, package, template, shader, or icon pack was installed or copied into GMS as part of this review.

## 1. User-provided dashboard video

### Uploaded recording — “Unslopping a vibecoded dashboard”
- **Observed source attribution in the recording:** Yasir, `@yasirahmadnoori`.
- **Caption visible in the recording:** “Unslopping a vibecoded dashboard”.
- **Review status:** Inspected the uploaded 9.47-second recording frame by frame, including the final screen.
- **Observed patterns:** a narrow global icon rail beside a descriptive project/workspace sidebar; clear page title and tab hierarchy; metric cards grouped into an overview; workload states shown as compact labelled indicators; cycle capacity displayed as a segmented bar with labels and a legend; restrained status colors; and improved alignment/spacing.
- **GMS decision:** Adopt the hierarchy, grouping, restrained state color, and explicit chart labels. Adapt navigation only where GMS's existing information architecture benefits. Do not copy the Tesserra project sidebar or capacity metrics literally into the servant Schedule experience.

The recording is evidence inspected directly from the uploaded file. It is not being represented as a successful fetch of the original X post.

## 2. Design galleries and visual discovery sites

| Reference supplied | What it is now | GMS relevance and decision | Review status |
|---|---|---|---|
| [Godly — legacy address](https://godly.website/) | The legacy address could not be opened directly in this review. Search results associate it with Recent Design; a separate active gallery is available at [godly.design](https://godly.design/). [Recent Design](https://recent.design/) currently has Web, Interface, Branding, Motion, Illustration and other categories. | Useful for finding real product and interface examples, not as a design system. Use selectively to identify patterns worth testing. Check the exact destination before bookmarking the old address. | Current related galleries inspected; legacy URL unresolved. |
| [Neat Icons](https://neaticons.com/) | Icon library with six visual styles, SVG/Figma assets, animated variants and a free subset. | Useful as a consistency benchmark for icon weight, size and family. Keep GMS on its existing Lucide set; do not introduce a second icon family just for novelty. | Landing page and free-icon catalogue inspected. |
| [Shotreel](https://shotreel.app/) | Browser tool for turning images and short clips into looping showcase videos, with templates and export options. | Useful for promotional demos or changelog videos, not the in-product Schedule UI. | Product and export information inspected. |
| [Motion in Design](https://motionin.design/) | Gallery of premium interactive web sections, grouped into portfolio, hero, interactive, product-showcase and immersive examples. | Inspiration for transitions and interaction craft. Many showcased patterns are cinematic/marketing-led; use only small interactions that improve feedback or orientation. | Gallery categories and representative featured interactions inspected. |
| [Modulify](https://modulify.ai/) | AI platform for creating websites and web apps, including dashboards and client portals. | Useful as a source of dashboard and client-portal layout examples. Treat templates as visual references, not as a source of GMS components. | Product page and dashboard/client-portal positioning inspected. |
| [WeDoFlow](https://www.wedoflow.com/) | Premium Webflow template catalogue and page marketplace. | Useful for broad visual composition and page-level polish. Low direct relevance to an existing React scheduling workflow; do not transplant Webflow templates. | Main catalogue and representative categories inspected. |
| [Landdding](https://landdding.com/) | Curated landing-page and website-template gallery spanning multiple platforms and industries. | Useful for typography, composition and visual discovery. Most entries are marketing pages, so low priority for operational scheduling UI. | Main gallery and category structure inspected. |
| [Wonderlist](https://wonderlist.design/) | Paid Figma website-design collection with many full-page designs. | Useful for layout exploration and typography reference. It is a website-design collection, not a ready-made GMS component system; confirm licensing before reuse of assets. | Product page, package description and Figma preview information inspected. |
| [The Internet Designs](https://theinternetdesigns.com/) | UI inspiration feed with App Screens and Websites, and categories including dashboards, interactions and typography. | High relevance for screen-level examples. Prioritize actual dashboards and interaction states over marketing landing pages. | Main feed structure and available categories inspected. |
| [CTA Gallery](https://www.cta.gallery/) | Curated call-to-action examples with categories for buttons, forms, modals, navigation, downloads and other CTA types. | Useful for clearer action labels, button hierarchy and form affordances. Do not import conversion-focused urgency or promotional copy into scheduling tasks. | Gallery taxonomy and representative entries inspected. |
| [Modulify templates](https://modulify.ai/templates) | Template catalogue under the same Modulify platform; the page currently lists free-to-clone website templates and categories. | Same source family as Modulify, not an independent design system. Useful for examples only; inspect app/dashboard examples rather than agency/portfolio pages. | Templates page and category structure inspected. |

## 3. Component, interaction and design-system resources

| Reference supplied | What it provides | GMS relevance and decision | Review status |
|---|---|---|---|
| [affectUI](https://www.affectui.com/) and [flohoeller/affectui](https://github.com/flohoeller/affectui) | React components, screens, blocks and motion for AI products. Examples include activity logs, tool-call cards, traces, inboxes and approval patterns. The current product page advertises 341 items, with 75 free/open-source items. | Useful selectively for status timelines, readable activity, approvals and clear feedback. GMS is not an AI-agent product; its domain-specific scheduling information and existing components take priority. Reuse would require an explicit per-component fit and license/dependency review. | Official site and GitHub README inspected. |
| [NumberFlow](https://number-flow.barvian.me/) | React component that animates numeric changes, with formatting and accessibility support. | Consider only for values that genuinely change and where the transition helps users notice an update. Static counts do not need animation; never animate every number by default. | Documentation, examples and props inspected. |
| [Grainient](https://grainient.supply/) | Catalogue of grainy, smooth and animated gradients, AI-generated backgrounds and a shader tool. | Not suitable as a default layer on a data-dense scheduling interface. Reject decorative background effects that reduce legibility, create distraction or add rendering cost. | Main catalogue and tool positioning inspected. |
| [Bencho](https://bencho.dev/) | Interactive React component and micro-interaction library. Visible examples include week planner, task board, charts, sliders, filter chips and drag/press/hover interactions. | Useful for learning interaction mechanics and state feedback. Adapt only where the behaviour maps to a real Schedule task and remains keyboard/touch accessible. Avoid novelty interactions. | Main library and representative interaction catalogue inspected; not every block exhaustively tested. |
| [HorizonX](https://horizonx.so/) | Premium library of UI kits, code, Figma assets, interactive components, textures, shaders and mockups. | Useful for visual exploration, but its premium assets and decorative effects are not a reason to add dependencies or redesign GMS around a different visual language. Adapt structural ideas only. | Main library, asset categories and representative examples inspected. |
| [Transitions.dev](https://transitions.dev/) and [GitHub repository](https://github.com/Jakubantalik/transitions.dev) | Library of reusable transitions, builder, motion skills and agent workflow; examples include card resize, number pop-in, dropdowns, modal and panel reveal. | Use as a motion-pattern reference. Retain GMS's existing motion stack and tokens; no extra animation dependency. Prefer restrained transitions that communicate state, preserve context and respect reduced-motion settings. | Main library, representative transitions and repository identity inspected. |
| [Arc UI / UIArc](https://uiarc.dev/) | React component/block/screen library for AI-assisted development. The current site shows 228 components, 111 blocks and 15 screens; everyday menus, dialogs, tabs and date pickers are among the examples, with a free core and Pro content. | High-value reference for functional primitives, date selection, tab behaviour and keyboard support. Do not install wholesale: first check stack compatibility, token ownership, accessibility, and license for any proposed source reuse. | Current website, categories, component examples and install model inspected. |
| [BoardUI](https://www.boardui.com/) | React/Tailwind dashboard system with components, charts, templates, semantic tokens and a Figma source. The site currently describes 105 components, 19 charts and 21 Pro templates. | One of the strongest references for data-dense dashboard composition, chart labelling, cards, calendar and alert hierarchy, and consistent design tokens. Use visual patterns only unless its React/Tailwind version and dependencies are explicitly compatible with GMS. | Main site, component catalogue, starter documentation and dashboard examples inspected. |

## 4. Anti-slop review and written usability principles

### [una/unslop-ui](https://github.com/una/unslop-ui)
The repository describes a 50-check skill for reviewing UI that looks generic or AI-generated. Its key process is to inspect screens before reading code, compare screens side by side, and include real viewport widths, light/dark themes, and states often omitted from screenshots: empty, loading, filtered-empty, one item, long names, failed saves and form errors.

**GMS decision:** Adopt this as a review checklist, not as a runtime dependency. Its emphasis on removing decorative noise, repeated patterns, alignment, spacing, meaningful feedback, consistent states and real-screen comparison is directly relevant. Apply its checks with product judgment rather than treating every rule as absolute.

### Don Norman — *The Design of Everyday Things*
Use discoverability, feedback, conceptual models, affordances, signifiers, mapping and constraints to assess whether servants can tell what is possible, what an action will affect, and what happened after they act. [Reference summary](https://fab.cba.mit.edu/classes/865.24/topics/usability_acc_sus/book/usability.html).

### Steve Krug — *Don't Make Me Think*
Design for scanning rather than careful reading: clear visual hierarchy, obvious clickable elements, defined page regions, consistent navigation and removal of needless words. [Publisher's edition overview](https://www.pearson.com/en-gb/subject-catalog/p/Krug-Don-t-Make-Me-Think-Revisited-A-Common-Sense-Approach-to-Web-Usability-3rd-Edition/P200000000385?view=educator).

### Spacing and design-system direction
The requested 4/8-point rhythm is retained as the GMS target scale: 4, 8, 12, 16, 24, 32 and 48px. It is a local consistency rule, not a claim that every external reference uses the same scale.

## 5. Adopt / adapt / reject decisions for GMS

### Adopt
- Calm hierarchy: page title, section title, key data, then secondary metadata.
- Consistent navigation and predictable grouping.
- Shared spacing, type, radius, surface, border, status and motion tokens.
- Status colors only where they carry meaning, with text labels as well as color.
- Consistent existing icon family, stroke, size and alignment.
- Clear singular/plural assignment counts and plain-language actions.
- Real-state review: loading, empty, failure, disabled/cutoff, long text, dark mode and narrow screens.
- Visual comparison across screens to find drift in typography, density, gaps and control styles.

### Adapt
- Dashboard KPI and chart patterns only where they represent a real servant need.
- Activity/approval timelines only where they explain an actual scheduling state or request.
- Motion only for meaningful state changes, feedback or navigation continuity.
- Date picker, tabs, filter and panel patterns only after checking keyboard, touch, focus and screen-reader behaviour in GMS.

### Reject
- Generic AI-dashboard decoration, badges, gradients, glows and card borders without information value.
- Full-screen shader backgrounds, ornamental motion, bouncy number effects and animation on every element.
- Replacing the existing font or icon family just because a reference uses a different one.
- Importing paid templates or third-party components wholesale.
- New dependencies or architectural changes without a specific functional reason and measurable benefit.
- Any visual change that alters assignment, eligibility, cutoff, request or scheduling behaviour.

## 6. What this means for the current implementation

The current Schedule redesign already follows several of these directions: shared spacing/type/surface tokens, reduced category fills, a more restrained church identity accent, explicit assignment counts, and reuse of the existing icon family. Those are design-direction alignments, not proof of final visual quality.

The implementation is still subject to the outstanding exact-head test and visual-verification work recorded in the project inbox. This reference audit does not mark the feature complete. The PR remains Draft; no merge or Preview/Production deployment is authorized by this document.

## 7. References that remain unverified or ambiguous

- X pages did not provide readable post content through the web reader. The uploaded screen recording above was inspected directly, but that does not verify that it matches every previously shared X URL.
- Earlier context retains one X URL in the form `https://x.com/aron1tw/status/2137927146479956299/video/1`; it remained inaccessible. The exact URL of the other previously mentioned X link is not present in the retained context, so it is not guessed here.
- The original reference group also mentioned “GitHub UI examples” without a recoverable list of exact repository URLs beyond affectUI and una/unslop-ui. Those two repositories are reviewed; no claim is made that every unspecified GitHub example was inspected.
- The old `godly.website` address could not be directly opened. Current results point to Recent Design, while `godly.design` is a separately accessible gallery. The intended destination should be confirmed before using the legacy link.

