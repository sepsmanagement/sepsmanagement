# Customs product-photo identification

The customs desk has a prepared Gemini integration for identifying the purchased article from invoice-bound images. OCR still reads printed text. The visual model supplies a short product name and a factual description for the separate tariff-research step; it cannot set invoice amounts, quantities, package totals, weights, currencies or HS codes directly.

The implementation can capture PDF/page previews, inline HTML product images and an explicitly attached photo for a goods row. Evidence is bound to a source document and row. Logos, advertisements, unrelated products and compatibility targets must not become the purchased article. Low-confidence results, uncertain association or unverified material/construction remain review items.

## Required server configuration

Use an authorised Gemini API account and a model that supports image input, the Interactions API and structured JSON output. Confirm model availability and any usage charges in that account. No account or billing subscription is created by the customs code.

In the Supabase project’s **Edge Functions → Secrets**, configure:

| Secret | Value |
| --- | --- |
| `GEMINI_API_KEY` | The authorised provider API key. Required. |
| `CUSTOMS_VISION_MODEL` | The exact supported model identifier, beginning with `gemini-`. Required; no model is silently guessed. |
| `CUSTOMS_VISION_PROVIDER` | Optional. `gemini` is the default and the implemented provider. Other values are unsupported. |

These are **server-side Edge Function secrets**. Do not put their values in `operations/config.js`, browser JavaScript, HTML, a committed `.env` file, screenshots, test fixtures or chat. The function reads them in `supabase/functions/customs-api/index.ts`; the browser receives configuration status, never the key.

The provider request uses `https://generativelanguage.googleapis.com/v1beta/interactions`, a bounded timeout and `store:false`. Its current protocol references are [image understanding](https://ai.google.dev/gemini-api/docs/image-understanding) and [structured output](https://ai.google.dev/gemini-api/docs/structured-output). Verify compatibility of the selected model before enabling operational use. Submitted evidence may contain invoice information; use only an account authorised for those documents.

## Verify activation

1. Sign in to the staff customs desk with an active staff account.
2. The staff-authenticated `POST /functions/v1/customs-api/vision-status` route reports `configured`, `provider` and the names in `missing`. An unconfigured integration identifies missing `GEMINI_API_KEY` and/or `CUSTOMS_VISION_MODEL`; it never returns secret values.
3. `configured:true` confirms required configuration is present and has valid syntax. It does **not** prove the key works, the account has quota, or the chosen model is available.
4. Test one authorised, non-sensitive invoice image through the actual page. Confirm the returned identity belongs to that specific invoice line, the name is factual and no longer than three words, and the original wording/evidence remain available.
5. Confirm that the separate tariff step chooses the purchased article’s supported chapter, with sources and assumptions. A motorcycle turn signal must not become a complete motorcycle.
6. Confirm original prices, quantities, currencies and totals are unchanged, inspect the downloaded XML, and test the local ASYCUDA import separately.

The image route is staff-only. Requests accept inline JPEG, PNG or WEBP evidence, with bounded image size/count and row/source identifiers. The service rejects malformed or unexpected model fields and checks image association; it does not follow links or obey instructions embedded in documents.

## Validation status and limitations

No provider credentials were available in the local execution environment during preparation. The presence of these secrets in the production Supabase environment was not independently confirmed in this documentation task. No live Gemini product-identification call or actual ASYCUDA import was performed.

Automated tests exercise request validation, authentication, response validation and image-to-row association using controlled fixtures/mocked provider responses. They are not evidence that a live model has recognised a real customer’s product. Invoice text and manual review remain available when visual identification is unconfigured or unavailable. No universal classification accuracy or automatic model learning is claimed.
