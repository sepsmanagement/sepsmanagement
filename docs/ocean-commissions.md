# Ocean freight commissions

Private staff page: `/operations/commissions/`. The public website has no navigation link. Existing invited staff sign in explicitly; active membership is checked both by the page and save API.

## Using the page

Enter a unique invoice number, import a text-readable Tropical manifest PDF, and review the B/L ledger. The reader adds CF across package lines and page breaks for each B/L. The manifest status INCOMPLETE is accepted as supplied; other parsing warnings remain visible. Container descriptions identify FCL; enter its total freight manually. Every detected FCL appears, including carrier cargo: exclude a row explicitly when it is not billable.

LCL freight bands: up to 1 CF $25; through 5 $35; through 15 $75; through 25 $90; through 39 $125; above 39, exact CF × $5. LCL commission is 2%; FCL commission is 5%. LCL rows can use CF bands or a manually entered total freight amount. Manual LCL freight does not require CF. Each B/L also has a manual commission override: enter the commission directly and ABB is recalculated from that amount. Switching the override off restores the normal calculation. Use Add B/L for shipments absent from the manifest. Monetary calculations use integer cents and round half up. ABB is 4% of each commission, agency fee, chassis rental, unstuffing fee and warehouse rental, rounded per invoice line; the invoice identifies each taxable line and shows ABB separately.

Fixed amounts: inward/outward agency $1,600; customs agency $400; stevedoring $500; 11 chassis × $22.50 per week; LCL unstuffing $250; warehouse $150 per week. Rental weeks are independently editable. Stevedoring and additional company/invoice charges are pass-through amounts without ABB.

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
