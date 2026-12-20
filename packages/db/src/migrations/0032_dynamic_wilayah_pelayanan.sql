-- Migration 0032: wilayah_pelayanan menjadi master dinamis.
-- PW1-PW6 adalah seed awal, tetapi nama/kode seperti KA, TB, atau CA juga sah.

ALTER TABLE "wilayah_pelayanan"
  DROP CONSTRAINT IF EXISTS "wilayah_pelayanan_kode_check";

ALTER TABLE "wilayah_pelayanan"
  DROP CONSTRAINT IF EXISTS "wilayah_pelayanan_wp_nomor_check";

ALTER TABLE "wilayah_pelayanan"
  ADD CONSTRAINT "wilayah_pelayanan_kode_dynamic_check"
  CHECK ("kode" ~ '^[A-Z][A-Z0-9_-]{1,19}$');

ALTER TABLE "wilayah_pelayanan"
  ADD CONSTRAINT "wilayah_pelayanan_wp_nomor_dynamic_check"
  CHECK ("wp_nomor" ~ '^[A-Za-z0-9_-]{1,20}$');

-- Membersihkan master PW1-PW6 yang merupakan seed migrasi lama dan tidak memiliki data.
-- PW5 dipertahankan sebagai kompatibilitas bila belum ada wilayah lain.
UPDATE "wilayah_pelayanan"
SET "aktif" = false,
    "updated_at" = now()
WHERE "kode" IN ('PW1', 'PW2', 'PW3', 'PW4', 'PW6')
  AND NOT EXISTS (SELECT 1 FROM "pelanggan" p WHERE p."wilayah_pelayanan_kode" = "wilayah_pelayanan"."kode")
  AND NOT EXISTS (SELECT 1 FROM "rute_cater" r WHERE r."wilayah_pelayanan_kode" = "wilayah_pelayanan"."kode")
  AND NOT EXISTS (SELECT 1 FROM "cater_baca_meter" c WHERE c."wilayah_pelayanan_kode" = "wilayah_pelayanan"."kode")
  AND NOT EXISTS (SELECT 1 FROM "rekening_drd" d WHERE d."wilayah_pelayanan_kode" = "wilayah_pelayanan"."kode");
