# Database Setup and Go-Live Runbook

This runbook is customer-neutral. Do not distribute customer records, employee
credentials, or organization-specific source datasets as part of a product
installation.

## New customer installation

1. Create a dedicated PostgreSQL database with the required PostGIS extension.
2. Configure `DATABASE_URL` and `ALLOW_SETUP_DB` in the deployment secret
   store. `ALLOW_SETUP_DB` must exactly match `SELECT current_database()`.
3. Configure `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (at least 16
   characters, unique to this installation), and optionally
   `BOOTSTRAP_ADMIN_NAME`.
4. Run `bun run db:setup` from the repository root.

Setup applies pending migrations and creates the first `SUPERADMIN` only if no
one exists. It does not import customer or Tirtawening sample data. The initial
administrator must replace the bootstrap password at first login.

## Customer data onboarding

Import customer-provided records with the authenticated import workflows that
match their formats. For initial master data, a `SUPERADMIN` can use
**Import Data → Data Master Awal** with a ProgresCater-compatible CSV and
service-area GeoJSON. The preview validates the package without database
writes; the import upserts master records only and does not create billing
periods, readings, invoices, or delete data. Existing master values may be
updated, so review the preview and confirmation carefully.

The CSV must have exactly 85 semicolon-separated columns, one period, and
unique customer numbers. Semicolons inside quoted fields are supported, but
quoted fields must not span lines. The required area GeoJSON has `MultiPolygon` features
with `KODE_DESA`, `DESA_KELUR`, and `KECAMATAN` properties; optional verification
GeoJSON uses customer `Point` features. Incomplete points and duplicate
customer-number points are reported and skipped. See the [database setup guide](../packages/db/docs/DATABASE_SEED_GUIDE.md)
for the complete format contract, file size limits, and partial-failure
recovery notes.

Before go-live, document customer file ownership, test the mapping on a
non-production copy, verify reconciliation totals with the customer, and
configure the customer's tariff rules separately. Do not assume one CSV can
safely populate every table. All master-import database writes run in one
transaction; database errors roll back the import. If the request loses its
connection after commit, verify the result before retrying.

The files used by the `tirtawening` seed profile are organization-specific.
Only run that profile against an explicitly authorized matching database:

```powershell
$env:ALLOW_SEED_DB = "<exact database name>"
bun run db:seed:tirtawening
```

In production, the Tirtawening profile is blocked unless the approved
cut-over process explicitly sets `ALLOW_PRODUCTION_SEED=true`. It must also
pass the `ALLOW_SEED_DB` check and the open-period reading guard. The separate
`bun run db:seed:accounts:tirtawening` command rewrites account/employee seed
data and must not be used as the generic first-admin setup.

## Migration and verification

Apply migrations through the release pipeline or an approved operator action:

```powershell
 $env:ALLOW_MIGRATE_DB = "<exact database name>"
bun run db:migrate
```

Do not run migrations implicitly at application request time. Verify database
connectivity and PostGIS status in **Pengaturan Sistem**, then validate imported
data using application reports and customer-approved reconciliation totals.

## Reset restrictions

`bun run db:clean` is a development-only destructive operation. It requires
`ALLOW_RESET_DB` to match the active database name and an interactive typed
confirmation (or `--confirm=<exact database name>` for automation). It is
always blocked when `NODE_ENV=production`, refuses to continue if the safety
check for open-period readings fails, and runs its truncations in a transaction.
The default mode preserves accounts; `--all` additionally clears the listed
auth/RBAC tables.

The command does not drop the database/schema, and PostgreSQL `CASCADE` may
remove dependent rows beyond the explicitly listed tables. Back up and verify
the target before using it. There is no force override for active-reading
checks or production reset protection.
