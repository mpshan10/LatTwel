# Vendor applications and transaction history

The new routes are /vendor/applicants, /vendor/transactions and /transactions.
Applications and opportunities are the only work records. Pending applicants are applied.
Rejected includes not_selected competitors. Assigned work is in progress until submission.
Pending work includes assigned and submitted applications. Approval also records paid and
completes the opportunity. No money moves. Counts are per application, including repeat
workers on different opportunities.

## Deployment

Test in staging first. Follow README setup for this branch (0001, seed, demo accounts).
Apply supabase/migrations/0002_vendor_workflow.sql and then
supabase/migrations/0003_opportunity_terms.sql followed by 0004_work_submissions.sql once in SQL Editor. See [the Supabase handoff](../SUPABASE_HANDOFF.md). Deploy the app
with it. Use NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY plus the demo
account settings in .env.example. The switcher gives visitors access to both demo identities.
Use test data only on a publicly accessible demo.

0002 serializes changes on the opportunity and restricts application reads and writes.
The existing assignment and approval RPC names are retained. The directory RPC masks
personal details and the impact RPC returns aggregate data for the unchanged report.
Monthly totals use Myanmar time. Review existing clients before deployment because direct
profile and opportunity writes are restricted and her-uploads becomes private.
Existing public-style references are resolved to hour-long signed URLs on load.
Check that existing files have storage.objects.owner_id matching the worker UUID.
Legacy uploads created by a service account without ownership may require reconciliation.
Refresh the page for expired links. Navigation, focus and mutations refresh live data.

## Opportunity terms

0003 adds four nullable columns. Older records show unspecified terms. The vendor insert
policy checks the ten titles, crochet skill, material and collection choices, MMK increments
and future deadlines in Myanmar time. Treat all notes as public. Arrange personal details
privately with the assigned worker. Local Preview adds ten illustrative orders across two
vendors alongside the original examples. They are never seeded into Supabase.

## Connected Local Preview

The header profile selector changes the current demo identity within each role.
It remembers each selection for this browser tab. Use Mingalar Handmade to view
the eight seeded workers. Try May Thiri and Su Mon for competing applications,
Khin Yadanar and Thandar Win for photo review, and Nwe Ni for paid photo history.
Thiri has separate work with Inya Craft Collective in a fresh preview.

Samples are initialized once per session in the existing dataset. Earlier sessions
retain user-created records. A separate sample opportunity is added if an existing
one already has applications. Previous onboarding and learning progress can change
Thiri's starting history. Open a fresh tab directly for the initial demonstration.
Three AI-generated demo images are bundled. For a new upload select Hnin Wai or Ei Phyu
in a fresh preview and submit from My Work. Choose a JPEG, PNG or WebP up to 5 MiB.
The session record refers to image bytes in IndexedDB. Keep both roles in one tab.
Use sample images only. Clearing site data removes local photos and preview state.

## Walkthrough

1. In Local Preview, publish Crochet Keychains as Vendor with terms and 30 minutes per day. Switch to Worker as Thiri and apply to the newly published keychains opportunity. A fresh preview starts Work-Ready.
2. Switch to Vendor. Search Applicants for the worker, expand details, then accept. Verify the work appears in Transactions.
3. Switch to Worker. In Transactions follow Submit in My Work. Submit notes and a small product photo.
4. In Vendor Transactions open Review Submission and approve. Check the paid amount in both roles and the updated Impact Report.
5. In a fresh preview tab repeat with rejection. My Work shows not selected. For a live test use an open opportunity owned by the demo vendor, and verify a second vendor cannot see the application.

## Repeatable checks

Run npm run typecheck and npm run build. Start the preview with npm start -- -H 127.0.0.1 -p 3190.
With Chrome installed, run these PowerShell commands in a separate terminal at the repository root.
The test tools stay outside the app dependencies.

```powershell
npm install --prefix "$env:TEMP/her-vendor-checks" playwright-core @electric-sql/pglite
$env:NODE_PATH = "$env:TEMP/her-vendor-checks/node_modules"
node scripts/vendor-checks/database.cjs
node scripts/vendor-checks/preview.cjs
```

The database check uses isolated PostgreSQL with simulated Auth and Storage tables.
It does not contact a Supabase project. The browser check requires Local Preview.
