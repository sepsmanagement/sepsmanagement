# Customs generator validation

Run `npm ci --ignore-scripts`, `npm run check`, and `npm test`.
For browser checks, run `npx playwright-core install --with-deps chromium` and `npm run test:customs:browser`.
A local Chromium can be selected with `CHROMIUM_PATH`. Use `CHROMIUM_NO_SANDBOX=1` only in an already isolated execution environment that requires it.

The browser suite uploads anonymous invoice and transport HTML through the real file input, runs the application parser and XML writer, and saves the browser download. It covers definitive IM4 at both clearance points, IM7 entry, the three permitted transport warnings, unknown freight/CIF blanks, invalid freight blocking, weight allocation with a manual item weight, US/SX settings, ocean nationality, and registered IM4 item/reference preservation.
Tariff HTTP responses in that anonymous suite are explicitly mocked. It does not establish the accuracy of an official tariff result or acceptance by ASYCUDA. CI runs the browser suite in addition to unit tests.

Private document regressions must be run outside the public repository. Keep original PDFs, HTML wrappers, linked images, extracted text, XML downloads, browser screenshots and file hashes in a private fixture directory. Record which inputs are original files, which linked assets were cached, and which handwritten readings were transcribed or corrected by staff. Never label a transcription test as an OCR test.

For each private batch, check the independent invoice total, generated goods total, number of goods lines, purchased quantities, descriptions, code decisions and source links. Inspect the saved XML, not just its preview. Verify physical cargo pieces in the declaration header separately from commercial quantities on goods lines. The goods-line STKS/package mapping is retained from the existing local convention; changes in packaging practice must be tested with an actual local import.

Current constraints:

- The browser OCR engine does not reliably read handwriting. No paid handwriting reader is active. Review and correct the extracted text or transport fields with the original document visible.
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
