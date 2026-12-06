# SEPS Management B.V. — Website

Official website for SEPS Management B.V., a premier shipping agency 
representing oil tankers, superyachts, mega yachts, and cargo vessels.

## Files

- `index.html` — Main website (Home, About, Services, Fleet, Contact)
- `dashboard.html` — Private email organizer dashboard (AI-powered)
- `css/style.css` — All styles
- `js/main.js` — Animations, slider, interactions

## Deploy to GitHub Pages (Step by Step)

1. Create a free account at https://github.com
2. Click the **+** icon → **New repository**
3. Name it exactly: `sepsmanagement` (or your domain name)
4. Set to **Public**, click **Create repository**
5. Click **uploading an existing file**
6. Drag ALL these files/folders into the upload area
7. Click **Commit changes**
8. Go to **Settings** → **Pages**
9. Under Source, select **main** branch → **/ (root)** → **Save**
10. Your site will be live at: `https://yourusername.github.io/sepsmanagement`

## Connect your GoDaddy Domain

1. In GitHub Pages settings, add your custom domain (e.g. sepsmanagement.com)
2. Log into GoDaddy → My Products → Domains → Manage DNS
3. Add these DNS records:
   - Type A | Host @ | Points to 185.199.108.153
   - Type A | Host @ | Points to 185.199.109.153
   - Type A | Host @ | Points to 185.199.110.153
   - Type A | Host @ | Points to 185.199.111.153
   - Type CNAME | Host www | Points to yourusername.github.io
4. Wait 10-30 minutes for DNS to propagate
5. Enable **Enforce HTTPS** in GitHub Pages settings ✅

## Updating Your Site

1. Go to your GitHub repository
2. Click the file you want to edit
3. Click the pencil ✏️ icon
4. Make changes → Commit
5. Live in ~60 seconds ✅

## Email Dashboard

Access your private email dashboard at:
`https://yourdomain.com/dashboard.html`

Keep this URL private — share only with your team.

---
Built for SEPS Management B.V. · St. Eustatius, Caribbean Netherlands

## Staff cargo scanner

The receiving workspace is at `/operations/`. Follow [Supabase setup](supabase/SETUP.md) before launch. It uses invite-only staff accounts, server-enforced receiving counts, shared session history, and PDF reports. The public website remains static on GitHub Pages.

Staff access is shared directly with the team and is not linked in the public site navigation or footer. The operations pages include noindex metadata; login and database rules enforce access.

## Staff customs desk

Unlisted entry: `https://sepsmanagement.com/operations/customs/`. This route is absent from public navigation and declares `noindex,nofollow,noarchive`. Invited active `seps_staff` accounts sign in explicitly using the existing in-memory Supabase client. The static app shell and code are public, as with the scanner; invoices and generated XML remain in the user's tab.

`supabase/functions/customs-api` verifies each user through `auth.getUser(token)`, then reads the caller's active membership under RLS. It provides allowlisted Tropical PDF/image retrieval and public USITC chapter research. It never trusts browser staff IDs, editable user metadata, or a client service-role key. `verify_jwt=false` is intentional: the function performs its own ES256-compatible authentication and membership checks, including when called directly. No schema/storage changes are required.

XML downloads use local Blob URLs in the standalone website. Linked HTML invoices expose separate PDF downloads for attaching through ASYCUDA. Documents are not submitted to ASYCUDA automatically. The private ChatGPT test desk remains a separate deployment.

Multiple B/Ls can be uploaded in one batch for the same manifest. Each unique B/L is reconciled before adding its freight and gross weight. Only insurance of exactly USD30 per B/L is removed, and the XML includes `Shipper removed insurance`. Original premiums remain in the review record. Printed invoice exchange rates take precedence; USD item prices are preserved when EUR summary totals reconcile at that rate. Invoice conversion fees are separate Other charges. Foreign-only invoices request an invoice-date reference rate (ECB for EUR/GBP/CAD) with source/date/rounding retained; no unsupported rate or non-reconciling amount is silently assumed.

Invoice adjustments use a shared charge ledger: explicit free-shipping/delivery credits offset delivery; promotions and coupons reduce merchandise once. Up to three invoice subtotal/grand-total reconciliation issues may be exported for operator correction in ASYCUDA. The original issues remain visible at generation and in the review record. Four or more such issues block export; missing required shipment data, invalid line amounts, missing commodity codes, unsupported currency conversion, and other errors remain blocking. Separate invoice delivery and carrier freight appear as review notes rather than automatically blocking a declaration. Commodity lookups retry transient failures, cache verified public search results for a day, and fall back from brand-heavy titles to product-term searches. Best-fit chapter selection is enabled at the owner's request; inferred material/construction is recorded explicitly. Missing codes can be retried in batches without rerunning OCR or resetting invoice values. The review table displays the actual lookup reason and permits optional correction of the full product description.

Explicit rewards-points and gift-card redemptions are reconciled as payment funding, separately from merchandise discounts. A net card balance is accepted only when the printed payment credits exactly explain the difference; the source goods subtotal after genuine promotions remains the declaration value. Original payment labels/amounts and their use in grand-total reconciliation are preserved in the review record. Repeated-colon promotion labels are accepted.

Purchased quantities stay distinct from pieces within a pack and numbered shipping packages. Printed quantity badges receive a focused OCR pass. Explicit package groups can describe one purchased item delivered in multiple boxes; ordinary repeated paid item lines are retained. Identical PDF bytes share extraction only within the current tab; clearing the shipment releases the cache. Duplicate document decisions appear in the review record; matching order references with conflicting contents require review instead of silently dropping goods. Frontend descriptions and server chapter research share the same object-first product identification rules, with best-fit assumptions preserved.

Invoice extraction supports linked Tropical PDF/JPEG/PNG/WebP documents, with byte signatures checked on the staff service. Merchandise descriptions come from invoice item anchors, never B/L goods summaries. Printable Amazon orders, packing slips, price/quantity/line-total tables, retail sale-price cards, and multiple orders within one upload are handled separately. Financial headings, delivery, tax, and savings are excluded from merchandise. At the owner’s instruction, incomplete entries and absent advertised items are omitted without blocking the remaining invoice goods; no balancing goods or missing descriptions are invented. All pages stay combined, while genuinely separate order references reconcile independently. Shipping receipts are retained as supporting evidence. Summary-subtotal differences retain the original figure and an explanation when printed paid lines plus charges independently reconcile to the grand total.

Large handwritten X marks are detected from rendered invoice pixels, with safeguards for printed multiplication signs and horizontal sale-price strikeouts. Crossed-out entries are omitted automatically. Partial-invoice merchandise totals use only included lines; invoice-wide discounts, tax and delivery are apportioned by included merchandise share. The full original figures, omitted entries and allocation method remain in the review record. Empty or entirely incomplete invoice documents contribute no goods or invoice charges; a declaration still requires at least one included goods line.

Amazon orders use explicit printable quantity-of rows, recognised item tables, or delivery/item-card boundaries. Unknown Amazon layouts never fall through to generic name-and-price guessing. Invoice party/address blocks are screened against parsed item titles. Product summaries avoid unsupported attributes, with the original invoice description retained. The staff-only commodity lookup panel accepts item/material/use, returns the SEPS chapter + 999900 code with a separately labelled supporting HS heading, official tariff links, and best-fit assumptions. Ambiguous unsupported matches ask for more detail; raw steel-stock keyword matches do not classify unrelated finished products.

Commodity research now includes the official USITC standard-merchandise catalogue snapshot (1,228 headings across chapters 01–97, excluding reserved 77), not only recognised product families. Synonyms and ranked heading terms support new item names; chapter ambiguity returns sourced alternatives for clarification. Source date and confidence remain visible. Refresh the catalogue with `python scripts/update-tariff-catalogue.py` and rerun classification checks before deployment. Small-format scanned PDF pages are rendered at a readable OCR width while preserving the existing scale for A4/Letter pages and limiting canvas memory. Marketplace quantity tables and OCR punctuation following a price are handled without collecting buyer/address text.

The customs desk has three distinct workflows: IM7 warehouse entry (7100), IM4 definitive import (4000), and the existing registered-IM7 warehouse release (4071). Definitive imports reuse invoice/B/L extraction and valuation, retain the current manifest, clear all box-49 Warehouse fields and previous-declaration data, and export IM / general procedure 4. Gallows Bay selects ST01 for clearance/entry, TSEU for goods location and sea mode 10. Airport selects ST02, TSEA and air mode 40, using the two-digit transport convention reflected by the existing sea sample; the mode code remains editable in optional corrections. The two-digit mode reference is https://unece.org/DAM/cefact/recommendations/rec23/rec23fcc_rev1_030623.pdf. Switching between the two invoice-entry workflows preserves reviewed goods; registered warehouse releases remain separate.

Wrapped description/quantity/amount tables are reconstructed from OCR/PDF coordinates, including tables whose coloured headings were lost by OCR but retain an Invoice Detail anchor. Amount cells receive an independent focused OCR pass; when two actual OCR readings differ, a unique combination matching the printed subtotal may resolve them. Alternatives and the decision remain in the review record. For an identified invoice table that fails reconciliation, blank image margins are trimmed for a higher-resolution retry so long empty page areas do not shrink invoice text. Invoice handling is tracked separately from delivery and tax, converted and allocated once, and never treated as merchandise.

Exported item descriptions and package marks are limited to 1–3 words supported by the invoice wording. Tariff research no longer supplies inferred item wording; full invoice titles remain available as source evidence. Unidentified article names require an operator description rather than a brand/model truncation. Identical invoice goods are consolidated only when the full normalised product title, recorded variant details, commodity code and origin match. Quantities, integer-cent values and gram weights are summed; original lines and source references remain in the review record. Different styles, sizes, colours and packs are not merged by their short labels. Registered warehouse releases retain original item references as separate lines.
