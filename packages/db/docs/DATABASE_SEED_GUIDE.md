# Database Setup, Import, and Reset

This guide covers a new customer installation and local development. The standard
setup intentionally does not import the Tirtawening customer dataset bundled in
the development repository.

## New installation

1. Configure `DATABASE_URL`, `ALLOW_SETUP_DB` (exactly the value returned by
   `SELECT current_database()`), and the initial administrator credentials in a
   protected environment file or deployment secret store.
2. Set `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (at least 16
   characters; do not use an example or placeholder), and optionally
   `BOOTSTRAP_ADMIN_NAME`.
3. From the repository root, run:

   ```powershell
   bun run db:setup
   ```

The command applies pending Drizzle migrations and creates the first
`SUPERADMIN` account if one does not already exist. That account must change its
password at first login. Re-running setup does not reset an existing admin
password. Setup creates the schema and initial access only; customer records,
tariffs, billing periods, and other company-specific data must be imported
through approved, domain-specific workflows.

Never put real credentials in shell history or commit them to `.env.example`.

## Supported data imports

### Dynamic wilayah master

PW1-PW6 are initial seed values, not a runtime format or ceiling. The application
accepts active region codes from the `wilayah_pelayanan` master, including
arbitrary names such as `KA`, `TB`, `CA`, and legacy/numeric forms such as
`PW7` or `PW12`. Missing a region is a normal empty-state condition; the system
must not create or substitute another region automatically.

When a customer CSV introduces a target code that is not yet in the master,
preview and execute validate the code and execute creates/upserts the target
region in the same confirmed transaction. The UI also accepts an explicit
custom region code instead of exposing only seed PW1-PW6.

The database constraint added by migration `0032_dynamic_wilayah_pelayanan`
allows a letter-led uppercase region code and validates `wp_nomor` as a master
identifier. Do not reintroduce `IN ('PW1', ..., 'PW6')`, fixed array length
checks, numeric-only assumptions, or fixed dropdown assumptions in new code.

Use the relevant authenticated import workflow in the application, such as
**Import Data**, **Lap Data Meter**, **PBPK**, and **R-Nomor**. Each workflow
validates its own format and writes related records through application logic.
Do not upload arbitrary SQL or attempt to populate every table directly.

### Initial master data

After setup, a `SUPERADMIN` can open **Pengaturan → Impor Data Master**. The
standalone module accepts any one or more of the following files; the three
customer/area/verification files are not required as a bundle:

- A ProgresCater-compatible CSV with exactly 85 semicolon-separated columns,
  one source period, and unique customer numbers. Use the original export
  without reordering or editing its columns. Semicolons inside values must be
  quoted; quoted values must not span multiple lines.
- A service-area GeoJSON `FeatureCollection` containing `MultiPolygon`
  features with `KODE_DESA`, `DESA_KELUR`, and `KECAMATAN` properties. Areas
  are matched by normalized kelurahan and kecamatan names, using the selected
  CSV's master list when provided or existing database master records otherwise.
  If no area matches, validation stops; partially unmatched areas are reported
  and skipped.
- A verification GeoJSON `FeatureCollection` with customer
  `Point` features and the `Status Kepelangganan` and `Nomor Pelanggan`
  properties. Coordinates use GeoJSON order `[longitude, latitude]`. Incomplete
  points and all points for duplicate customer numbers are skipped and counted
  in the preview. It can be imported without a CSV or area file.
- A pipe-network GeoJSON `FeatureCollection` with a unique, positive integer
  `properties.id` per segment and `LineString` or `MultiLineString` geometry in
  WGS84 coordinates. The `id` is the upsert key; `fid` is metadata and is not
  assumed unique. Optional properties include `Kode Pipa`, `Jenis Pipa`,
  `Material Pipa`, `Diameter Pipa`, `Diameter Dalam`, `Kedalaman Pipa`,
  `Tahun Pasang`, `Tahun Ganti`, `Lokasi`, `Pelaksana`, `Pelayanan`,
  `Jenis Jaringan`, `Jenis Material`, `Sumber Data`, `Posisi Pipa`, `Fungsi`,
  `Steptest`, `Jaringan DMA`, `DMA`, `Sumber Air`, `Petugas Update QGIS`,
  `Panjang (m)`, `Status Pipa`, and `Keterangan`. Duplicate IDs are rejected;
  missing or invalid geometries are skipped and counted in the preview.

The preview validates the files and compares pipe segments with the database
without changing it. At least one customer, area, or verification file must be
selected. Files are limited to 50 MB for CSV and 20 MB per GeoJSON file. On
import, files are temporarily staged on the application server and removed when
the request finishes. Only domains with selected files are processed. The CSV
workflow upserts customer,
meter, location, route, tariff-group, and service-area records; optional
verification points update matching customer coordinates. The pipe workflow
inserts new IDs, updates changed IDs, and leaves unchanged segments unwritten.
Both workflows preserve records that are absent from the uploaded files; they
do not perform deletions. The customer workflow does not create billing periods,
meter readings, or invoices.

Apply requires explicit confirmation. Pipe execution also verifies that the
uploaded file matches the SHA-256 fingerprint from its preview. Database writes
run in one transaction; database errors roll back the changes. If the request
loses its connection after commit, verify the result before retrying. Do not
reset the database to recover from an import error.
Configure and verify customer-specific tariff rules separately before
production billing. This is a supported onboarding format, not a universal
importer for arbitrary customer files.

## Reset data in a development database

Reset is destructive, is blocked when `NODE_ENV=production`, and requires both
an explicit database allowlist and a second confirmation:

```powershell
$env:ALLOW_RESET_DB = "<exact database name>"
bun run db:clean
```

In an interactive terminal, type the exact database name when prompted. For
automation, pass the same name explicitly:

```powershell
bun run db:clean --confirm=<exact database name>
```

By default, reset clears the operational and master tables listed by the
script, while retaining user accounts and sessions. `--all` additionally clears
the listed authentication and RBAC tables:

```powershell
bun run db:clean --all --confirm=<exact database name>
```

This command does not drop the database or schema. Because PostgreSQL
`CASCADE` can also clear dependent tables, inspect the reset table list and take
a verified backup before use. Reset stops if the schema is missing, if its
active-reading safety check fails, or if an active billing period already has
readings. There is no force override for those checks.

## Tirtawening-only seed profile

The `ProgresCater-PW5.csv` and related spatial/source files in this repository
are specific to the Tirtawening installation. They are **not** part of the
generic setup. Use these commands only for an authorized Tirtawening database:

```powershell
$env:ALLOW_SEED_DB = "<exact database name>"
bun run db:seed:tirtawening
```

The seed also creates opening-period transactions unless
`SEED_MASTER_ONLY=true` is set. It refuses to run when an open period already
contains readings. The separate `db:seed:accounts:tirtawening` command operates
on the fixed Tirtawening employee roster and requires a unique
`SEED_DEFAULT_PASSWORD`; it is not the way to create a new customer's initial
administrator.

## Useful commands

| Command | Purpose |
|---|---|
| `bun run db:setup` | Apply migrations and initialize the first administrator |
| `bun run db:migrate` | Apply pending schema migrations; requires `ALLOW_MIGRATE_DB` to match the active database |
| `bun run db:clean` | Destructive development reset; preserves accounts by default |
| `bun run db:seed:tirtawening` | Explicitly seed the Tirtawening source dataset |
| `bun run db:seed:accounts:tirtawening` | Explicitly seed the fixed Tirtawening employee roster |
| `bun run db:studio` | Open Drizzle Studio for database inspection |

## Complete first-install runbook

This is the recommended generic sequence for a **new database**. It does not
import Tirtawening-only customer data or select a fixed region list.

1. Start PostgreSQL and enable the PostGIS extension. The setup/migration scripts
   require PostGIS for geometry columns used by GIS and verification features.
2. Create or select the target database. Copy `.env.example` to `.env.local`.
3. Set `DATABASE_URL` to the exact target database.
4. Set `ALLOW_SETUP_DB` and `ALLOW_MIGRATE_DB` to the exact result of:

   ```sql
   SELECT current_database();
   ```

5. Set a unique bootstrap administrator:

   ```powershell
   $env:BOOTSTRAP_ADMIN_NAME="Customer Administrator"
   $env:BOOTSTRAP_ADMIN_EMAIL="admin@customer.example"
   $env:BOOTSTRAP_ADMIN_PASSWORD="<random password, at least 16 characters>"
   bun run db:setup
   ```

`db:setup` applies migrations and creates only the initial administrator. It does
not automatically create PW1-PW6 or other region masters, customer records,
meters, tariffs, periods, or opening readings.

## New database without seed data

For a clean production or staging database, the normal sequence is:

```powershell
set ALLOW_SETUP_DB=<exact database name>
set ALLOW_MIGRATE_DB=<exact database name>
bun run db:migrate
bun run db:setup
```

Do not run destructive or Tirtawening-specific seed scripts before importing the
customer's own master data. The application can start with no region, one region
such as `PW5`, or arbitrary names such as `KA`, `TB`, or `CA`.

After setup, use **Pengaturan → Impor Data Master**:

1. Upload only the CSV/domain files available for the installation.
2. Select or type the exact region code represented by each CSV.
3. If a region code is not in the master table, the preview/execute flow creates
   or updates that master row as part of the confirmed import.
4. Run preview.
5. Confirm the fingerprint and apply.

The import does not require PW1 to exist before PW5, PW7, or another region.
Missing region files are skipped; they are not converted to another region.

## Environment and allowlist rules

| Variable | Used by | Rule |
|---|---|---|
| `DATABASE_URL` | setup/migrate/reset/seed/import | Must point to the intended PostgreSQL database |
| `ALLOW_SETUP_DB` | setup | Exact `SELECT current_database()` name |
| `ALLOW_MIGRATE_DB` | migration/backfill/import safety | Exact database name |
| `ALLOW_RESET_DB` | destructive reset | Exact database name |
| `ALLOW_SEED_DB` | seed scripts | Exact database name |
| `BOOTSTRAP_ADMIN_*` | initial SUPERADMIN | Use customer-specific values |
| `SEED_DEFAULT_PASSWORD` | account seed | Unique password, minimum 12 characters |
| `SEED_PWS` | Tirtawening/explicit ETL | Comma-separated actual target codes |
| `SEED_MASTER_ONLY` | Tirtawening seed | `true` to skip opening transactions |
| `ALLOW_PRODUCTION_SEED` | production seed only | `true` only after explicit approval |

Never put a real password or private database URL into `.env.example`,
documentation, commit history, screenshots, or logs.

## Migration commands

Apply migrations on the selected database:

```powershell
$env:DATABASE_URL="<postgresql target>"
$env:ALLOW_MIGRATE_DB="<exact database name>"
bun run db:migrate
```

Migration `0031_multi_wilayah_pw1_pw6.sql` creates the region foundation.
Migration `0032_dynamic_wilayah_pelayanan.sql` removes fixed PW1-PW6 constraints
and permits letter-led/arbitrary master codes. Both migrations must be applied
for dynamic filters and arbitrary region names.

Do not edit migration SQL that has already been applied. Create a newer migration
for a schema change.

## Account seed

Generic account seeding:

```powershell
$env:DATABASE_URL="<target>"
$env:ALLOW_SEED_DB="<exact database name>"
$env:SEED_DEFAULT_PASSWORD="<unique password at least 12 characters>"
bun run db:seed:accounts
```

This creates account data through the configured seed module; it does not replace
the initial administrator created by `db:setup`. The Tirtawening fixed roster is
customer-specific and should not be used for a generic installation:

```powershell
$env:ALLOW_SEED_DB="<exact Tirtawening database>"
$env:SEED_DEFAULT_PASSWORD="<unique approved password>"
bun run db:seed:accounts:tirtawening
```

The Tirtawening account seed can be blocked in production unless the script's
approval variables are set and the exact database is allowlisted.

## Initial master and reference seed modules

Generic module runner:

```powershell
bun run db:seed --quick --only=kondisi
bun run db:seed --quick --only=kondisi,tarif,periode
bun run db:seed --quick --skip=etl-pelanggan
bun run db:seed --full --only=accounts,kondisi
```

Available module IDs are defined in `packages/db/src/seeds/modules/index.ts`:

| Module ID | Data |
|---|---|
| `accounts` | User/role seed |
| `kondisi` | Master 22 meter-reading condition codes |
| `wilayah-gis` | Region/GIS reference modules |
| `jaringan-pipa` | Pipeline/source GIS data |
| `etl-pelanggan` | Customer master import sample/ETL |
| `periode` | Billing-period seed |
| `broadcast` | Public notices/broadcast |
| `pengaturan` | Contact and system settings |
| `kpi` | KPI objectives/indicators |
| `pengaduan` | Complaint sample/lifecycle |

`--quick` uses limited row/pipe counts. `--full` uses the configured full dataset.
Do not run `etl-pelanggan` unless the target region and source CSV are approved.

## Meter condition codes

The meter condition master is seeded by `db:seed:kondisi` / the `kondisi` module.
The seed contains the meter status/kelainan map used by validation and reporting.
It must be reconciled with the customer's official code sheet before production.

```powershell
$env:ALLOW_SEED_DB="<exact database name>"
bun run db:seed:kondisi
```

Never create a second condition-code table as a parallel source. The application
uses `master_kondisi_catat` and the related ETL/verification mappings.

## Tariffs and targets

Tariff and target data are customer/business configuration, not an automatic
feature of migration or setup.

- Run/import tariff configuration only after reconciling the customer's approved
  tariff blocks and fixed charges.
- Capaian target values must be loaded from the approved target source; never
  derive them by copying an existing region's values.
- Missing target data for a region must return zero/`null` or an honest
  not-configured state, not a fallback from another region.

Use the applicable application import/settings workflow or approved seed module;
do not copy a Tirtawening tariff to another customer unless it has been explicitly
approved.

## Region/backfill dry-run

To discover region evidence from available CSV files without database writes:

```powershell
bun run db:backfill:wilayah:preview
```

To apply after review and explicit database approval:

```powershell
$env:ALLOW_MIGRATE_DB="<exact database name>"
bun run db:backfill:wilayah
```

The backfill accepts arbitrary region codes found in file names/content, including
`KA`, `TB`, `CA`, `PW5`, or future names. It does not require contiguous or
complete PW1-PW6 numbering.

Missing region files are skipped. Apply requires backup, allowlist approval, and
reconciliation of affected routes/customers/kelurahan.

## Tirtawening-specific seed profile

Only use this profile for an authorized Tirtawening database:

```powershell
$env:ALLOW_SEED_DB="<exact Tirtawening database>"
$env:SEED_PWS="PW2,PW3,PW4,PW5,PW6"
$env:SEED_MASTER_ONLY="true"
bun run db:seed:tirtawening
```

Do not include PW1 if no source file exists. The seed can process only the actual
target regions requested. To include a region later, provide that region's source
and add it to `SEED_PWS` explicitly.

The seed refuses to continue if an open period already has readings. The data
ETL runs preview before apply and rejects invalid/missing source files. It does
not use PW5 as a silent fallback.

For dataset preview only:

```powershell
bun run db:seed:tirtawening -- --dry-run
```
