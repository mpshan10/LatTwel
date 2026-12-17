# Finished product submissions

## Deployment

Use a staging project first. Apply migrations 0001 through 0004 in numeric order, skipping
those already recorded. Deploy the client with 0004_work_submissions.sql. Confirm the
existing her-uploads bucket is private, has no extra permissive read or write policies,
and permits JPEG, PNG and WebP up to 5 MiB. Practice and Circle uploads share this bucket.
Do not purge existing objects or change the public flag back.

Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY before building.
For the demo switcher set the server-only DEMO_WORKER_EMAIL, DEMO_WORKER_PASSWORD,
DEMO_VENDOR_EMAIL and DEMO_VENDOR_PASSWORD. Use distinct test accounts. The existing switcher
grants visitors both demo identities, so isolate the demo from production. No new secret is
needed. SUPABASE_SERVICE_ROLE_KEY is for the optional demo account seeder only.

## Data and access

- My Work calls submitApplicationWork in src/lib/data/her-store.tsx. The client checks
  type, file signature, decoding, size and trimmed notes (1 to 500 characters). It uses
  the authenticated client and uploadImage with overwrite disabled. The Storage insert
  policy checks worker role, authenticated UUID and assigned application.
- The object key is work-submissions/<worker UUID>/<application UUID>/<random UUID>.<extension>.
  Keep that bucket-relative key in applications.submission_image_url. Store notes in
  submission_notes. Existing worker_id and opportunity_id link the record to both parties.
  The conditional assigned to submitted update requires worker ownership. The trigger
  verifies the object owner, path, size and MIME metadata, stamps submitted_at and updated_at,
  and checks the photo again before payment. It does not inspect raw pixels on the server.
- Application SELECT is limited to the worker and the opportunity owner. Storage SELECT uses
  her_can_read_upload with storage.objects.owner_id. The client signs permitted images for
  one hour when loading. Signed URLs are bearer links. Keep them private and out of the
  database. Old public-style references to the same bucket are converted for display.
- The existing approve_application_payout RPC locks the opportunity, verifies vendor ownership
  and submitted status, marks the application paid and the opportunity completed together.
  Photos, notes and submitted_at remain intact. Payment records do not transfer funds.
- Review legacy submitted rows without an owned image before rollout. They cannot be approved
  until reconciled. Historical paid rows without a known submission timestamp keep NULL.
  Inspect unlinked objects after failed database writes. Confirm no application references an
  object before considering cleanup. Validate storage metadata and ownership on hosted Supabase.

## Two-device test

1. Use the same deployed build and staging project on two devices with separate sessions.
   On device A assign an eligible worker as the owning vendor. On B open My Work as that worker.
2. On B preview a product photo, add notes and submit. Confirm the stored key, worker ID,
   submitted_at, notes and submitted status in applications. Check Storage owner_id.
3. On A reopen Vendor Transactions or refresh. Filter Submitted, review notes, enlarge the
   image and press Escape. Confirm approval once. Verify a second approval is unavailable.
4. Refresh B and check My Work, Paid transactions, earnings and preserved image. Check Impact.
   With an unrelated authenticated account, verify application selection returns no row,
   signing the original object path is denied, upload to that path is denied and payout fails.
   Do not use a service-role client for these tests.

## Optional staging demo only

Local Preview never uploads these records. The existing seed script does not create this trio.
In a designated, isolated demo project create the fictional worker Auth accounts below and
matching profiles with the Auth UUID, role worker, skills containing crochet, is_work_ready true
and at least 30 daily minutes. Use one demo vendor and three distinct opportunities. Check for
existing applications first. Reuse the assigned records and do not replay a paid submission.

| Worker | Product | Pieces | MMK | WebP in public/demo/submissions | End state |
|---|---|---:|---:|---|---|
| Khin Yadanar | Crochet Flowers | 15 | 60000 | crochet-flowers.webp | submitted |
| Thandar Win | Crochet Tote Bags | 5 | 100000 | crochet-tote-bags.webp | submitted |
| Nwe Ni | Handmade Crochet Coasters | 30 | 90000 | crochet-coasters.webp | paid |

Publish each with 30 minutes per day, future deadlines and the material and delivery terms.
Use the appropriate worker session to apply and vendor session to accept. If only the demo
switcher is available, configure the demo worker credentials for one test identity at a time,
restart the staging server and sign in again. Restore the original settings afterwards.
Use My Work as each assigned worker to upload the matching WebP from the table. Copy the
corresponding notes from seedSubmissionPhotos in src/lib/data/seed-preview.ts and prefix
them with “Fictional demo · AI-generated image”. This sends the file through the real Storage
upload path and establishes worker ownership. Dashboard or service-role uploads can leave
owner_id unset. Approve only the coasters. Keep the two other submissions open for review.
