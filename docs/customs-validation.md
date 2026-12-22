# Customs generator validation

Run `npm ci --ignore-scripts`, `npm run check`, and `npm test`.
For browser checks, run `npx playwright-core install --with-deps chromium` and `npm run test:customs:browser`.
A local Chromium can be selected with `CHROMIUM_PATH`. Use `CHROMIUM_NO_SANDBOX=1` only in an already isolated execution environment that requires it.

The browser suite uploads anonymous invoice and transport HTML through the real file input, runs the application parser and XML writer, and saves the browser download. It covers definitive IM4 at both clearance points, IM7 entry, the three permitted transport warnings, unknown freight/CIF blanks, invalid freight blocking, weight allocation with a manual item weight, US/SX settings, ocean nationality, and IM7-to-IM4 copy-only preservation.
Tariff HTTP responses in that anonymous suite are explicitly mocked. It does not establish the accuracy of an official tariff result or acceptance by ASYCUDA. CI runs the browser suite in addition to unit tests.

Private document regressions must be run outside the public repository. Keep original PDFs, HTML wrappers, linked images, extracted text, XML downloads, browser screenshots and file hashes in a private fixture directory. Record which inputs are original files, which linked assets were cached, and which handwritten readings were transcribed or corrected by staff. Never label a transcription test as an OCR test.

For each private batch, check the independent invoice total, generated goods total, number of consolidated goods lines, purchased quantities, descriptions, code decisions and source links. Inspect the saved XML, not just its preview. Under the current SEPS convention, new IM7 entries and definitive IM4 declarations use each included goods line’s declared quantity as its `Packages/Number_of_packages`. The sum after consolidation goes in `SAD/Properties/Nbers/Total_number_of_packages`; `Total_number_of_items` is the consolidated included-line count. This replaces the earlier carrier/shared-package convention. B/L cartons remain separately identified carrier evidence and cannot override or require manual entry of the XML total. Purchased packs, pack size and individual pieces remain distinct; pack size is not multiplied into quantity automatically. Unknown quantities do not become confirmed zeros. IM4 warehouse-release copies preserve the original IM7 counts unchanged. XML checks verify this mapping; actual local ASYCUDA acceptance has not been tested.

Current constraints:

- The browser OCR engine does not reliably read handwriting. A prepared Gemini visual-product integration is separate from OCR; its configuration and live provider access must be verified before relying on it. Review unclear source readings with the original document visible. See [Vision setup](customs-vision-setup.md).
- Keyword-based tariff suggestions remain best-fit research. Ambiguous accessories/materials require review and show supporting candidates rather than inheriting the compatible device's code.
- Weight estimates are identified; category-based estimates are not measurements.
- Only the three explicitly permitted transport conditions are non-blocking. Malformed freight, invalid goods amounts, missing essential merchandise fields and unverified currency conversion remain blocking. The separate allowance of at most three invoice-total reconciliation issues is retained.
- Missing freight and the CIF/cost totals that depend on it remain blank. A blank is not a verified zero.
- Browser/XML validation does not verify live warehouse balances or perform an ASYCUDA import.

## Source management, error links and manual XML export

B/Ls, AWBs and cargo receipts have a transport upload/drop area; invoices have a separate upload/drop area. Selecting an area assigns that source role. Uploading the same bytes into the other area moves the existing source instead of duplicating it. The document review controls can still change its role or correct its extracted text. Different files with the same name receive distinct display names so document-specific errors remain distinguishable.

Every document card has Remove. Removal revokes its original-file link, clears cached reads for that source, removes it from source evidence/review records, invalidates any generated XML and rereads the remaining sources. Customer, manifest and workflow stay in place; extracted goods and totals refresh. If rereading fails, removed goods are not retained. A registered IM7 XML has its own Remove button, clearing its original item mapping and values. New shipment clears the batch and its operator-override history.

Red validation messages and output errors are buttons that focus the corresponding goods field, shipment value or document-correction textarea. Collapsed details open automatically. Goods errors resolve through the included-row list, so an unchecked earlier row does not send the user to the wrong item.

Normal validation remains enabled. The optional **Download despite the listed errors** checkbox explicitly permits XML generation with unresolved validation issues, including goods descriptions, commodity codes and values. Errors remain visible and the review record captures acknowledgement, timestamp and the exact errors. Editing declaration values resets acknowledgement and invalidates the old download. Source processing must finish before either export path runs.

The override exports the existing ASYCUDA template structure without inventing unresolved values. Unknown item or invoice amounts and dependent CIF values stay blank; known shipment freight is retained even when missing goods values prevent allocation to items. The XML still must serialize and parse successfully. The page never submits the declaration to ASYCUDA or changes warehouse stock.

Browser tests cover normal IM7/IM4 workflows, explicit overrides, visible errors, selected-row navigation, opening document/valuation details, source removal and totals, upload-role correction, registered-source removal, stale-link invalidation, acknowledgement resets, busy-state controls, empty declarations and parseable downloadable XML. Live ASYCUDA acceptance is not exercised by browser tests.

## Current IM7 warehouse release and new-shipment reset

Switching a populated IM7 to **IM4 · Warehouse release** reuses its current generated XML, or builds the current IM7 once if no matching output exists. An existing IM7 XML can also be selected; a registration assessment is not required. Invoices and B/Ls are not requested or reread for release. Release fields are read-only. The converter clones the complete source and changes only `SAD/Identification/Type/General_procedure_code` from 7 to 4 and each item’s `Tariff/Extended_customs_procedure` from 7100 to 4071. All other nodes, including warehouse box 49, registration, tax values, package counts, references and comments, are preserved. Mixed procedures are rejected rather than rewritten. This does not verify live warehouse stock.

**Clear shipment · start new file**, below Download XML, revokes source/output links, clears all shipment documents, goods, corrections and extracted totals, creates a fresh reference, and focuses Customer name. Returning from a release to its entry form restores the original purchased quantities and reference. Clearing a release starts a new IM7 entry, so an old source cannot leak into another customer’s file.

## Product wording and chapter evidence

Short descriptions scan the complete invoice wording, including product clauses after commas, material details and marketing prefixes, while preserving accessory identity and the 1–3-word rule. The purchased article takes precedence over its compatibility target: the supplied motorcycle-light description becomes **Turn Signal Lights**, and the expressly rubber grip description becomes **Rubber Handlebar Grips**, not a whole motorcycle. Component construction still matters; a signal relay, a lens and a complete lamp are not interchangeable. Product image alt/title text is retained as printed evidence rather than described as visual recognition. The separate prepared visual integration captures associated PDF/page previews, inline HTML product images and an explicitly attached goods-row photo. It requires configured server credentials and a supported model; uncertain image-to-item association stays under review. No live provider identification is established by mocked tests. See [Vision setup](customs-vision-setup.md).

Commodity notes show the actual chapter title, the supporting heading and why the invoice product fits. Source dates and assumptions are available separately. Known supported headings use the bundled official catalogue immediately; unmatched online research has a bounded provider budget and outages do not cache empty answers for a day. Incomplete brand/model/material text and cross-chapter ambiguity remain actionable review items instead of fabricated declarations. The SEPS chapter-plus-999900 convention remains separate from a full national tariff code.

## Consolidation and carrier evidence

Genuinely identical invoice goods can consolidate across invoices even when a code or weight is unresolved. Complete invoice line amounts are added once in integer cents and purchased quantities are added separately; different unit prices do not by themselves split the same product. Original source lines, quantities, full descriptions and contributing values remain in the review record. Conflicting classifications/origins and material, size, colour or pack variants remain separate. A short label alone is not proof of identical products. Unknown aggregate weights stay unresolved rather than being treated as zero.

Each B/L is read independently before shipment information is combined. Label spacing, separators and page/layout variations have regression coverage. Successfully extracted values and their provenance are retained when another carrier source lacks a field. Partial transport aggregates are identified separately in the audit; they are not presented as complete freight, weight or carton totals. Carrier cartons are audit evidence only under the current goods-quantity package convention. No missing freight is silently represented as a confirmed zero.

Visual identification, short-name extraction, catalogue research and consolidation are evidence-processing steps, not autonomous learning. Operator corrections do not retrain a model or change tariff/pricing rules automatically. Synthetic/browser tests do not prove recognition of every real image or local ASYCUDA acceptance.

## Product-word evidence regression

The visible screenshot title `Curly Human Hair Bundles 3 Bundles 16 18 20Inch 12A Pixie` is covered by an anonymous browser-upload fixture. It must populate `Human Hair Bundles`, local chapter code `67999900`, purchased quantity 1 and USD 94.99, and retain the original title. The downloaded XML is inspected for those values and a goods-based package total of 1. A three-bundle pack is not three separately purchased units. Human-hair articles, explicitly raw unworked hair, explicitly prepared material and hair-care/accessory products have separate regressions.

Saved-catalogue and live-search fallbacks now share positive product-evidence checks. Words in exclusions such as `without hair`, ordinary connective/marketing words, an ambiguous `extension`, and generic `Other` search results cannot independently establish an article. A unanimous search-result chapter is insufficient without product evidence. The repair tests include unrelated leather responses, socket-wrench extensions, hair accessories, and a supported unfamiliar calibration fixture. These checks reduce the tested failure modes; they do not certify every commodity or an actual ASYCUDA import.

## Toilet-seat wording and box 6 display

The Mayfair Cassel slow-close toilet-seat wording has a regression for the literal short label `Toilet Seat`. Its stated wood material supports chapter 44; explicitly plastic seats use chapter 39. Sanitary accessories retain their own descriptions and do not inherit a complete seat identity. Material must describe the purchased seat, rather than a hinge, cover, finish or compatible toilet.

The page labels box 5 as goods lines and box 6 as total pieces from the included Qty values. The latter uses the same quantity/header logic as the XML, including an unresolved marker for invalid quantities rather than a misleading zero. A browser fixture consolidates two mug rows with quantities 3 and 4 beside a seat row with quantity 2: box 5 is 2 and box 6 is 9, while the carrier count remains 3 in the audit. Exclusion and quantity edits update this display. This retains the current purchased-quantity convention; pack contents are not silently multiplied.

Warehouse release continues to preserve its IM7 source. Its displayed box 6 therefore follows the original header; a header/item package-sum discrepancy is shown as a review note without changing the cloned XML. Removing the source clears the old count.
