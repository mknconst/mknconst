# SEO evaluation and keyword plan – MKN Constructions

Search-volume numbers are **not** included because I can't see Google's data from here. Validate the lists below
for free with Google Keyword Planner and (after launch) Google Search Console → Performance.

## Part 1 – Is each point from the Instagram list relevant to *your* site?

Your site is **plain static HTML on GitHub Pages**. That removes some items from the list entirely.

| # | Point | Verdict | What was done / what to do |
|---|---|---|---|
| 1 | Server-side rendering | **Not needed** | SSR matters for React/Vue/Next sites that build pages in the browser. Your HTML is already complete when Google fetches it. Blog posts are pre-built too. |
| 2 | Generate a sitemap | **Yes – done** | `sitemap.xml` is rebuilt on every build, new posts included. |
| 3 | Submit to Search Console | **Yes – you do this** | Add the site at search.google.com/search-console, submit `sitemap.xml`. Also set up **Google Business Profile** (more important for local leads, see Part 3). |
| 4 | Unblock Googlebot | **Yes – done** | `robots.txt` allows everything and points to the sitemap. |
| 5 | Delete noindex tags | **Checked** | None existed. I added `noindex` only to `team.html` (still template text with fake people) and `404.html`. |
| 6 | Kill redirect chains | **Low relevance** | You have no redirects. GitHub Pages can't do server rules; just make sure http → https is one hop and pick one of www / non-www. |
| 7 | Fix the 404s | **Yes – done** | Added `404.html`; fixed the missing favicon, a missing image, 20+ empty `href=""` links; deleted the demo `single.html`. |
| 8 | Canonical tags | **Yes – done** | Every page has one (needs your real `siteUrl`). |
| 9 | Meta descriptions | **Yes – done** | All pages shared the same template text ("Construction Company Website Template"). Each now has a unique title + description in `scripts/pages.json`. The old `keywords` meta tag was removed (Google ignores it). |
| 10 | One H1 per page | **Yes – done** | The logo was an `<h1>` on every page and the homepage had 3 more in the slider. Now exactly one H1 per page (verified). |
| 11 | FAQ schema | **Yes, but low payoff** | Added for the home page, services page and blog posts that have FAQs. Since 2023 Google rarely shows FAQ rich results for ordinary businesses, so treat it as helpful content, not a ranking trick. |
| 12 | Breadcrumbs | **Yes – done** | Visible breadcrumb + BreadcrumbList data on inner pages and posts. |
| 13 | Link orphan pages | **Yes – done** | Blog posts are linked from the blog list, the homepage, "related articles", and auto-link to service/contact pages. Team page removed from the menu. |
| 14 | Alt text on every image | **Yes – done** | All "Image" alts replaced. Replace the generic project alts when you add real photos. |
| 15 | Convert images to WebP | **Yes – done** | 3.2 MB of JPG → 1.0 MB of WebP. |
| 16 | Fix layout shift | **Yes – done** | Width/height added to images, lazy loading below the fold, font preconnect. |
| 17 | Load under 2 seconds | **Yes – improved** | WebP, deferred scripts, newer/faster CDNs. Test at pagespeed.web.dev and tell me the score. |
| 18 | "Remove AI content" | **Misleading** | Google doesn't penalise AI because it is AI; it penalises thin, generic, mass-produced pages. That is exactly the risk with an auto-blog. The pipeline therefore has a `draft` status, local-detail rules in the prompt and a "don't invent facts" rule. |
| 19 | Author bio | **Yes – done** | Every post ends with an author box (edit in `site.config.json`). A real named person with credentials is stronger than "Team". |
| 20 | Forbes backlink | **Not realistic** | Ignore. For a local contractor the valuable links/citations are: Google Business Profile, Justdial, Sulekha, IndiaMART, Houzz, local directories and Facebook/Instagram/YouTube (already linked), with **identical name, address, phone** everywhere. |

**Missing from that list but more important for you:** Google Business Profile + reviews, real project photos
with location captions, LocalBusiness data (added), a working contact form/WhatsApp (added).

## Part 2 – Keywords to target

Intent matters more than volume. Services pages target "hire" keywords, the blog targets "research" keywords.

**A. Money keywords (service + place) – home page and services page**
- construction company in Chandigarh · building contractor in Chandigarh · house construction in Chandigarh
- house renovation in Chandigarh · home renovation contractor Chandigarh
- interior designer in Chandigarh · architect in Chandigarh · demolition contractor Chandigarh
- same patterns for **Mohali, Panchkula, Zirakpur** (Phase 2: one genuinely useful page per city with real projects – not copy-pasted doorway pages)

**B. Hyper-local (your address is Sector 41-A)**
- duplex / flat renovation Sector 41 Chandigarh · kothi construction Chandigarh · builder floor construction Mohali
- structural repair / strengthening Chandigarh · shop / SCO renovation Chandigarh
- (There is real public discussion about alterations and structural safety of older duplex flats in 41-A; a careful, accurate guide aimed at those owners could be a strong local article, but have it checked against current official rules.)

**C. Blog / long-tail (what homeowners ask before hiring)**
- construction cost per sq ft in Chandigarh / Mohali · house renovation cost in Chandigarh
- building plan approval in Chandigarh / GMADA Mohali · do I need permission to add a floor
- grey structure vs turnkey construction · how long does it take to build a house
- terrace waterproofing / damp walls / monsoon repair · false ceiling and kitchen design costs
- Hinglish: ghar banane ka kharcha Chandigarh · makaan ki marammat · ghar renovation cost

Cost and rules articles need numbers/laws that change. Give the AI the facts yourself (the prompt has a field for this) rather than letting it guess.

## Part 3 – What you still need to do by hand
1. Put your real address in `siteUrl`, then submit the sitemap in Search Console.
2. Claim and complete the **Google Business Profile** (categories: General contractor / Construction company; photos; services; hours; ask happy clients for reviews).
3. Replace template content: portfolio photos (all 6 are stock images), the counters (109 / 485 / 789 / 890 are template numbers – "890 running" vs "789 completed" looks odd), the YouTube video on the home page (it is the template's demo video), opening hours ("8:00 - 9:00"), team page.
4. Add a Privacy policy page if you collect enquiries (the old footer links were dead and were removed).
