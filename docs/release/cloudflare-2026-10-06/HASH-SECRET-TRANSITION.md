# Enquiry hash secret for the new Cloudflare origin

The user confirmed that the original Sites `ENQUIRY_HASH_SECRET` is not saved.
It cannot be recovered through the masked Sites environment-variable API.

Create a new, cryptographically random 256-bit hash secret **only for the new
`dynamic-solvents-public` Worker**. Save it directly as an encrypted
`secret_text` binding named `ENQUIRY_HASH_SECRET`. Do not record its value in
source, logs, chat or this document.

The first-use boundary makes this a separate-origin configuration rather than
a rotation of the working Sites secret:

- The Cloudflare Worker has never had a configured enquiry hash/server key;
  its endpoint fails closed before the database RPC when either is absent.
- The form creates a fresh random request UUID in component memory and submits
  to its own origin's relative `/api/enquiries` path. It does not transfer
  pending UUIDs through browser storage or between origins.
- Sites retains its original secret and handles its own in-flight retries.
  No Sites setting or old enquiry fingerprint is changed.
- The existing database's strict fingerprint and organisation checks remain.
  Reusing a historical UUID with a different hash returns a conflict; it does
  not overwrite or create another record/notification. Cross-origin replay of
  historical UUIDs is not a supported migration mechanism.
- The IP rate-limit buckets are separate for the two configured secrets during
  coexistence. The existing per-secret rolling limit is retained. This setup
  does not combine their buckets or reset stored attempts.
- Existing records, private permissions, notification outboxes, leases,
  customer/staff recipients and the active email scheduler are untouched.

Check that the binding is still absent before creation; do not overwrite a
secret the user has already installed. Subsequent deployments must preserve
this new binding using `keep_bindings`/`--keep-vars`. Never regenerate it for
routine redeployment or same-origin traffic.

After the modern Supabase backend key is securely configured, verify genuine
Contact/Quote persistence, same-origin idempotent retries and customer/staff
delivery with the authorised synthetic recipient before company-domain cutover.
Do not claim those hosted checks have passed merely because the hash is present.
