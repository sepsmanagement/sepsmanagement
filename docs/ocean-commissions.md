# Ocean freight commissions

Private staff page: `/operations/commissions/`. The public website has no navigation link. Existing invited staff sign in explicitly; active membership is checked both by the page and save API.

## Using the page

Enter a unique invoice number, import a text-readable Tropical manifest PDF, and review the B/L ledger. The reader adds CF across package lines and page breaks for each B/L. The manifest status INCOMPLETE is accepted as supplied; other parsing warnings remain visible. Container descriptions identify FCL; enter its total freight manually. Every detected FCL appears, including carrier cargo: exclude a row explicitly when it is not billable.

LCL freight bands: up to 1 CF $25; through 5 $35; through 15 $75; through 25 $90; through 39 $125; above 39, exact CF × $5. LCL commission is 2%; FCL commission is 5%. LCL rows can use CF bands or a manually entered total freight amount. Manual LCL freight does not require CF. Each B/L also has a manual commission override: enter the commission directly and ABB is recalculated from that amount. Switching the override off restores the normal calculation. Use Add B/L for shipments absent from the manifest. Monetary calculations use integer cents and round half up. ABB is 4% of each commission, agency fee, stevedoring fee, chassis rental, unstuffing fee and warehouse rental, rounded per invoice line; the invoice identifies each taxable line and shows ABB separately.

Fixed amounts: inward/outward agency $1,600; customs agency $400; stevedoring $500; 11 chassis × $22.50 per week; LCL unstuffing $250; warehouse $600 per selected billing month, plus $24 ABB, on only one current invoice per month. Chassis rental weeks remain editable. Additional company/invoice charges are pass-through amounts without ABB.

Tuesday arrivals derive from TE1802 = November 3, 2026, with two voyage numbers per week. TE1806 therefore arrives November 17, 2026. An unsupported odd-number voyage is flagged rather than assigned a date.

Save incomplete work to return to it later. Download PDF and Print require complete rates and automatically save outstanding edits first. Saved invoices can be searched by invoice/voyage or arrival date. Each save creates an immutable version. Active staff can view history; the creator or an administrator can revise an invoice. Historical versions retain their original figures, settings and payment details.

The PDF uses the supplied SEPS invoice design. The native Print option prints the invoice alone. Manifest originals are read locally and are not uploaded; the saved record contains extracted B/L evidence and a source fingerprint. Reimporting the same manifest does not add its lines again.

## Storage and deployment

The two commission migrations create settings, invoices and immutable versions. RLS permits active staff to read; browser roles cannot insert, update or delete these tables. The `commission-api` edge function validates the caller and membership, recalculates figures using the shared engine, and writes through server-only credentials. Revision checks reject concurrent overwrites. Payment details are in protected database settings, never public frontend configuration.

Deploy `commission-api` with JWT gateway verification disabled because it explicitly validates the user's bearer token with Supabase Auth. Its own authentication and active-staff checks are mandatory. Frontend and function `engine.mjs` must remain identical; the tests enforce this. The migrations are tracked under the versions observed in the production migration history.

New invoices show four stationary pass-through dropdowns: MALACHI HENDRIX / Line Boat Handling; GOV’T HARBOR INVOICE / LCL CONTAINER PORT FEE; GOV’T HARBOR INVOICE / Harbour Fees; BROTHS4CONSTRUCTION N.V. / Trucking Services. Selecting a preset fills its company and description. Enter invoice number and amount to include it; unused rows are omitted. These amounts never carry ABB. Custom additional charges remain available. Every preset and custom line can be deleted; saving preserves that removal.

Upload supplier PDFs or JPG/PNG/WEBP images in the pass-through section, including multiple files or drag and drop. Text PDFs are read locally; scanned pages and images use the existing Tesseract reader. Each charge retains supplier, preset description, gross invoice total, invoice number, invoice date and source filename/hash. Supplier tax already included in the gross bill stays in the pass-through amount; SEPS adds no ABB to it. The government reader uses the bill total, excluding all-outstanding balances, and uses the assessment date rather than visit date. Duplicate supplier invoice numbers or identical files keep the existing charge and any manual corrections. Files are processed locally; original attachments are not stored. Missing or ambiguous values are flagged for review.

Optional `COMMISSION_PASS_FIXTURES_PATH` points to a private JSON array of upload-test files and expected fields; source invoices are never committed.

Run `npm run check`, `npm test`, and `npm run test:commissions:browser`. Browser tests mock authentication/storage transport; separate Postgres tests exercise grants, RLS, revisions and immutable history. Optional `COMMISSION_MANIFEST_PATH` tests a private reference manifest without committing customer data. Existing customs browser checks continue in CI. jsPDF is vendored with its MIT license; PDF.js reuses the existing customs vendor.

## Data page

The **Data** tab uses completed saved invoices, each invoice's current revision once. It reloads current saved revisions whenever opened or returned to, and once per minute while visible. Existing period and customer selections are retained. Failed refreshes hide the report rather than displaying old figures. Reporting dates are arrival dates. On first opening it selects the month of the latest recorded arrival; week, month, quarter and year filters plus date and previous/next controls can change the selection. Comparison periods are the immediately preceding calendar period. Weeks run Monday–Sunday; month/year boundaries and leap years use UTC calendar dates.

**SEPS earnings before ABB** sums `cents` only on saved lines with `taxable=true`. It excludes ABB itself and pass-through supplier charges, and includes the agency, commission, stevedoring, chassis, unstuffing and warehouse amounts actually billed with ABB. It does not recompute historical invoices under newer tax rules. Operating costs and payment receipts are not tracked, so this is billed earnings, not net accounting profit or cash collected.

Volumes are separated into LCL CF, LCL B/Ls, FCL B/Ls and FCL container quantities from saved size labels. Missing CF or container quantities are flagged rather than estimated. Duplicate voyage/B/L entries across invoices count once in volumes, using the latest saved entry; billed earnings still reflect all completed bills. Customer names are grouped by case, Unicode normalization and repeated whitespace; distinct spellings are not guessed to represent the same person.

Gained customers are active in the selected period and absent in the previous one. They are split into first seen in saved history and returning. Inactive customers shipped in the previous period but have no recorded shipment in this one; this does not establish permanent loss. A customer's Open button focuses all metrics and charts. Customer earnings are attributable B/L commissions only; invoice-wide fees are not allocated to individual customers. Search, activity and increase/decrease filters narrow the customer list; the increase/decrease measure follows the chart measure.

Line, bar, pie and block chart views are available with underlying chart figures. Pie charts show current earnings categories or customer shares, depending on the selected measure. Weekly (eight weeks) and monthly (six months) comparisons are shown together. PDF, CSV, SVG chart and native print exports use the selected period/customer. Customer-list filters are identified in PDF and CSV exports; customer lists are paginated on screen but complete for exports and print. Reports flag periods still in progress and incomplete volume metadata.

The `seps_commission_analytics` view is a compact, read-only projection with `security_invoker=true`, so the existing active-staff RLS continues to apply. It omits payment details, bank data, attachment text and historical versions. Anonymous reads and browser writes are revoked. The browser reads all pages with keyset pagination; failed loads hide totals rather than presenting stale or partial figures. Staff sign-out clears the reporting data.

Tests cover exact taxable bases, separate units, revisions and duplicated shipments, period boundaries, zero comparisons, missing measurements, customer gains/inactivity, CSV formula escaping, staff-only view access, report pagination, all chart types, exports, empty data and failed loads. Browser transport uses anonymous fixtures; the production database view was separately verified inside a rolled-back transaction.


## ABB and accountant sheets

The Data page has a separate **ABB, kept separate** panel. It uses the selected week/month/quarter/year and **invoice dates**, for all customers; the operational charts still use arrival dates. Monthly rows and the invoice ledger show SEPS income before ABB, pass-through charges, stored ABB and the total billed. Customer drill-down does not filter company-wide tax. This is tax billed on current completed invoices, with tax payments, credits and outstanding balances outside the program; it is not a paid/unpaid tax balance.

**Download accountant sheet · CSV** exports a UTF-8 spreadsheet with period totals, monthly totals and one row per current invoice, including invoice date, arrival date, voyage and saved revision. **Download accountant sheet · PDF** provides the same accounting totals and invoice ledger as a printable document. The ordinary data PDF/CSV and printed page also show tax separately. ABB is never added to SEPS income.

Tax is summed from the stored, individually rounded line amounts, checked against saved invoice subtotals, taxable bases, ABB and final totals. Missing dates or unreconciled amounts flag the affected report and prevent accountant exports from silently omitting invoices. No tax amount or invoice date is guessed. The read-only staff view exposes only reporting fields and stored tax totals; bank information and immutable history remain excluded.

## Monthly warehouse policy and automatic review

The current policy charges 4% ABB on the $500 stevedoring base ($20). Warehouse rent is a single $600 base plus $24 ABB per billing month. The selected month defaults to the voyage arrival month. Include monthly warehouse rent can be unchecked; the warehouse line is omitted from the printed/PDF invoice when excluded. Legacy warehouseWeeks input is ignored by the current calculator.

A staff-only warehouse-charge view shows existing bills and draft reservations for the month. The UI links to those invoices and excludes the charge on a new bill when the month is occupied. A fresh check runs before saves. Failed checks prevent inclusion for an unverified month; invoices can still save with warehouse rent excluded. Database constraints are authoritative: a unique partial index and ordered month advisory locks prevent concurrent double billing, including edits that move months or release charges. Both drafts and completed current invoices reserve the month.

Earlier weekly charges are indexed for duplicate detection without changing issued documents, timestamps or immutable versions. A month with any existing positive warehouse charge cannot receive another one; an earlier $150 weekly bill must be revised if that month's single bill is to become $600. Existing duplicate weekly invoices are preserved; operators must remove the warehouse fee from the others before consolidating it into one revised monthly invoice. Apply current billing rules explicitly recalculates an older saved invoice, which is saved as a new version.

Automatic calculation checks run on edits, saved snapshots, PDF generation, server saves and database writes. They check each 4% tax amount, subtotal, ABB total, final total, fixed stevedoring ABB and monthly warehouse amount. The calculated review is retained in the invoice document alongside immutable correction history. Discrepancies are flagged instead of changing business rates or silently repairing issued invoices. These are deterministic checks; operator corrections do not autonomously train or modify pricing code.
