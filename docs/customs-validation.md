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
