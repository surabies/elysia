-- Migration 0031: Fondasi Multiwilayah Pelayanan PW1-PW6
-- Backward-compatible: menambah master wilayah_pelayanan, tabel jembatan M:N kelurahan,
-- scope pengguna per-PW, siklus periode mandiri per-PW, audit riwayat mutasi wilayah,
-- kolom relasi/snapshot wilayah_pelayanan_kode, penghapusan default diam-diam PW5,
-- serta pembaruan trigger immutability periode terkunci agar mendukung isolasi per-PW.

CREATE TABLE IF NOT EXISTS "wilayah_pelayanan" (
  "kode" varchar(10) PRIMARY KEY NOT NULL,
  "wp_nomor" varchar(5) NOT NULL UNIQUE,
  "nama" varchar(100) NOT NULL,
  "nama_kantor" varchar(150),
  "alamat_kantor" text,
  "telepon_kantor" varchar(50),
  "latitude" double precision,
  "longitude" double precision,
  "aktif" boolean DEFAULT true NOT NULL,
  "urutan" integer DEFAULT 1 NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "wilayah_pelayanan_kode_check" CHECK ("kode" IN ('PW1', 'PW2', 'PW3', 'PW4', 'PW5', 'PW6')),
  CONSTRAINT "wilayah_pelayanan_wp_nomor_check" CHECK ("wp_nomor" IN ('1', '2', '3', '4', '5', '6'))
);--> statement-breakpoint


CREATE TABLE IF NOT EXISTS "wilayah_pelayanan_kelurahan" (
  "wilayah_pelayanan_kode" varchar(10) NOT NULL REFERENCES "wilayah_pelayanan"("kode") ON DELETE CASCADE,
  "kelurahan_kode" varchar(10) NOT NULL REFERENCES "kelurahan"("kode") ON DELETE CASCADE,
  "sumber_mapping" varchar(50) DEFAULT 'STI_PROGRES_CATER' NOT NULL,
  "jumlah_pelanggan_aktif" integer DEFAULT 0 NOT NULL,
  "berlaku_mulai" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "wilayah_pelayanan_kelurahan_pk" PRIMARY KEY ("wilayah_pelayanan_kode", "kelurahan_kode")
);--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "wp_kelurahan_wp_idx" ON "wilayah_pelayanan_kelurahan" ("wilayah_pelayanan_kode");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wp_kelurahan_kel_idx" ON "wilayah_pelayanan_kelurahan" ("kelurahan_kode");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "user_wilayah_pelayanan_scope" (
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "wilayah_pelayanan_kode" varchar(10) NOT NULL REFERENCES "wilayah_pelayanan"("kode") ON DELETE CASCADE,
  "is_primary" boolean DEFAULT false NOT NULL,
  "valid_from" timestamp DEFAULT now() NOT NULL,
  "valid_to" timestamp,
  "assigned_by" text REFERENCES "user"("id") ON DELETE SET NULL,
  "catatan" text,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "user_wilayah_pelayanan_scope_pk" PRIMARY KEY ("user_id", "wilayah_pelayanan_kode")
);--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "user_wp_scope_user_id_idx" ON "user_wilayah_pelayanan_scope" ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_wp_scope_wp_kode_idx" ON "user_wilayah_pelayanan_scope" ("wilayah_pelayanan_kode");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "periode_penagihan_wilayah" (
  "periode" varchar(6) NOT NULL,
  "wilayah_pelayanan_kode" varchar(10) NOT NULL REFERENCES "wilayah_pelayanan"("kode") ON DELETE CASCADE,
  "status" varchar(20) DEFAULT 'BERJALAN' NOT NULL,
  "tanggal_jatuh_tempo" timestamp,
  "ditutup_at" timestamp,
  "ditutup_by_id" text REFERENCES "user"("id") ON DELETE SET NULL,
  "dibuka_at" timestamp,
  "dibuka_by_id" text REFERENCES "user"("id") ON DELETE SET NULL,
  "alasan_buka" text,
  "master_pel_uploaded_at" timestamp,
  "master_pel_confirmed_at" timestamp,
  "master_pel_target" varchar(6),
  "jumlah_sl" integer,
  "total_m3" numeric(12, 2),
  "total_tagihan" numeric(15, 2),
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "periode_penagihan_wilayah_pk" PRIMARY KEY ("periode", "wilayah_pelayanan_kode")
);--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "periode_penagihan_wilayah_wp_status_idx" ON "periode_penagihan_wilayah" ("wilayah_pelayanan_kode", "status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "periode_penagihan_wilayah_periode_idx" ON "periode_penagihan_wilayah" ("periode");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "riwayat_mutasi_wilayah" (
  "id" text PRIMARY KEY NOT NULL,
  "entity_type" varchar(30) NOT NULL,
  "entity_id" text NOT NULL,
  "wilayah_lama" varchar(10) REFERENCES "wilayah_pelayanan"("kode") ON DELETE SET NULL,
  "wilayah_baru" varchar(10) REFERENCES "wilayah_pelayanan"("kode") ON DELETE SET NULL,
  "rute_lama" varchar(20),
  "rute_baru" varchar(20),
  "effective_at" timestamp DEFAULT now() NOT NULL,
  "alasan" text NOT NULL,
  "actor_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
  "metadata" jsonb,
  "created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "riwayat_mutasi_wilayah_entity_idx" ON "riwayat_mutasi_wilayah" ("entity_type", "entity_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "riwayat_mutasi_wilayah_lama_idx" ON "riwayat_mutasi_wilayah" ("wilayah_lama");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "riwayat_mutasi_wilayah_baru_idx" ON "riwayat_mutasi_wilayah" ("wilayah_baru");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "riwayat_mutasi_wilayah_created_idx" ON "riwayat_mutasi_wilayah" ("created_at");--> statement-breakpoint

ALTER TABLE "petugas_cater" ADD COLUMN IF NOT EXISTS "wilayah_pelayanan_kode" varchar(10) REFERENCES "wilayah_pelayanan"("kode") ON DELETE SET NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "petugas_cater_wilayah_pelayanan_idx" ON "petugas_cater" ("wilayah_pelayanan_kode");--> statement-breakpoint

ALTER TABLE "rute_cater" ADD COLUMN IF NOT EXISTS "wilayah_pelayanan_kode" varchar(10) REFERENCES "wilayah_pelayanan"("kode") ON DELETE SET NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "rute_cater_wilayah_pelayanan_idx" ON "rute_cater" ("wilayah_pelayanan_kode");--> statement-breakpoint

ALTER TABLE "pelanggan" ADD COLUMN IF NOT EXISTS "wilayah_pelayanan_kode" varchar(10) REFERENCES "wilayah_pelayanan"("kode") ON DELETE SET NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pelanggan_wilayah_pelayanan_idx" ON "pelanggan" ("wilayah_pelayanan_kode");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pelanggan_wilayah_rute_idx" ON "pelanggan" ("wilayah_pelayanan_kode", "rute_kode");--> statement-breakpoint

ALTER TABLE "area_layanan" ADD COLUMN IF NOT EXISTS "kelurahan_kode" varchar(10) REFERENCES "kelurahan"("kode") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "area_layanan" ADD COLUMN IF NOT EXISTS "wilayah_pelayanan_kode" varchar(10) REFERENCES "wilayah_pelayanan"("kode") ON DELETE SET NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "area_layanan_kelurahan_kode_idx" ON "area_layanan" ("kelurahan_kode");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "area_layanan_wilayah_pelayanan_idx" ON "area_layanan" ("wilayah_pelayanan_kode");--> statement-breakpoint

ALTER TABLE "daftar_catat" ADD COLUMN IF NOT EXISTS "wilayah_pelayanan_kode" varchar(10) REFERENCES "wilayah_pelayanan"("kode") ON DELETE SET NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "daftar_catat_periode_wilayah_idx" ON "daftar_catat" ("periode", "wilayah_pelayanan_kode");--> statement-breakpoint

ALTER TABLE "cater_baca_meter" ADD COLUMN IF NOT EXISTS "wilayah_pelayanan_kode" varchar(10) REFERENCES "wilayah_pelayanan"("kode") ON DELETE SET NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "cater_thbl_wilayah_idx" ON "cater_baca_meter" ("thbl", "wilayah_pelayanan_kode");--> statement-breakpoint

ALTER TABLE "rekening_drd" ADD COLUMN IF NOT EXISTS "wilayah_pelayanan_kode" varchar(10) REFERENCES "wilayah_pelayanan"("kode") ON DELETE SET NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "drd_thbl_wilayah_idx" ON "rekening_drd" ("thbl", "wilayah_pelayanan_kode");--> statement-breakpoint

ALTER TABLE "pengaduan" ADD COLUMN IF NOT EXISTS "wilayah_pelayanan_kode" varchar(10) REFERENCES "wilayah_pelayanan"("kode") ON DELETE SET NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pengaduan_wilayah_pelayanan_idx" ON "pengaduan" ("wilayah_pelayanan_kode");--> statement-breakpoint

ALTER TABLE "broadcast" ADD COLUMN IF NOT EXISTS "wilayah_pelayanan_kode" varchar(10) REFERENCES "wilayah_pelayanan"("kode") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "broadcast" ALTER COLUMN "lokasi_wilayah" DROP DEFAULT;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_broadcast_wilayah_pelayanan" ON "broadcast" ("wilayah_pelayanan_kode");--> statement-breakpoint

ALTER TABLE "pegawai" ALTER COLUMN "wilayah_kerja" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "pegawai" ALTER COLUMN "wilayah_kerja" DROP NOT NULL;--> statement-breakpoint

-- Helper pemeriksa status periode terkunci yang menghormati isolasi per-PW (periode_penagihan_wilayah)
-- dengan fallback kompatibel ke periode_penagihan global apabila belum ada baris per-PW untuk periode tersebut.
CREATE OR REPLACE FUNCTION is_periode_wilayah_terkunci(p_periode varchar, p_pw varchar)
RETURNS BOOLEAN AS $$
BEGIN
  IF p_pw IS NOT NULL AND EXISTS (
    SELECT 1 FROM "periode_penagihan_wilayah" WHERE "periode" = p_periode
  ) THEN
    RETURN EXISTS (
      SELECT 1 FROM "periode_penagihan_wilayah"
      WHERE "periode" = p_periode
        AND "wilayah_pelayanan_kode" = p_pw
        AND "status" = 'TERKUNCI'
    );
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM "periode_penagihan"
    WHERE "periode" = p_periode AND "status" = 'TERKUNCI'
  );
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint

CREATE OR REPLACE FUNCTION trg_guard_daftar_catat_periode_terkunci()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF is_periode_wilayah_terkunci(OLD."periode", OLD."wilayah_pelayanan_kode") THEN
      RAISE EXCEPTION 'Periode % (%) sudah TERKUNCI. Penghapusan data DPM (daftar_catat) ditolak.', OLD."periode", COALESCE(OLD."wilayah_pelayanan_kode", 'GLOBAL')
        USING ERRCODE = '55000';
    END IF;
    RETURN OLD;
  ELSIF TG_OP = 'INSERT' THEN
    IF is_periode_wilayah_terkunci(NEW."periode", NEW."wilayah_pelayanan_kode") THEN
      RAISE EXCEPTION 'Periode % (%) sudah TERKUNCI. Penambahan data DPM (daftar_catat) baru ditolak.', NEW."periode", COALESCE(NEW."wilayah_pelayanan_kode", 'GLOBAL')
        USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
  ELSE
    -- Izinkan backfill satu arah pengisian wilayah_pelayanan_kode dari NULL tanpa mengubah kolom bisnis lain
    IF OLD."wilayah_pelayanan_kode" IS NULL
       AND NEW."wilayah_pelayanan_kode" IS NOT NULL
       AND (to_jsonb(NEW) - 'wilayah_pelayanan_kode' - 'updated_at') = (to_jsonb(OLD) - 'wilayah_pelayanan_kode' - 'updated_at') THEN
      RETURN NEW;
    END IF;

    IF is_periode_wilayah_terkunci(OLD."periode", COALESCE(OLD."wilayah_pelayanan_kode", NEW."wilayah_pelayanan_kode"))
       OR is_periode_wilayah_terkunci(NEW."periode", COALESCE(NEW."wilayah_pelayanan_kode", OLD."wilayah_pelayanan_kode")) THEN
      RAISE EXCEPTION 'Periode % (%) sudah TERKUNCI. Perubahan data DPM (daftar_catat) ditolak.', COALESCE(OLD."periode", NEW."periode"), COALESCE(OLD."wilayah_pelayanan_kode", NEW."wilayah_pelayanan_kode", 'GLOBAL')
        USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint

CREATE OR REPLACE FUNCTION trg_guard_cater_baca_meter_periode_terkunci()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD."status_verifikasi" = 'LOCKED_BILLING'
       OR is_periode_wilayah_terkunci(OLD."thbl", OLD."wilayah_pelayanan_kode") THEN
      RAISE EXCEPTION 'Periode % (%) sudah TERKUNCI / LOCKED_BILLING. Penghapusan bacaan meter ditolak.', OLD."thbl", COALESCE(OLD."wilayah_pelayanan_kode", 'GLOBAL')
        USING ERRCODE = '55000';
    END IF;
    RETURN OLD;
  ELSIF TG_OP = 'INSERT' THEN
    IF is_periode_wilayah_terkunci(NEW."thbl", NEW."wilayah_pelayanan_kode") THEN
      RAISE EXCEPTION 'Periode % (%) sudah TERKUNCI. Penambahan bacaan meter baru ditolak.', NEW."thbl", COALESCE(NEW."wilayah_pelayanan_kode", 'GLOBAL')
        USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
  ELSE
    -- Izinkan backfill satu arah pengisian wilayah_pelayanan_kode dari NULL tanpa mengubah kolom bisnis lain
    IF OLD."wilayah_pelayanan_kode" IS NULL
       AND NEW."wilayah_pelayanan_kode" IS NOT NULL
       AND (to_jsonb(NEW) - 'wilayah_pelayanan_kode' - 'updated_at') = (to_jsonb(OLD) - 'wilayah_pelayanan_kode' - 'updated_at') THEN
      RETURN NEW;
    END IF;

    IF is_periode_wilayah_terkunci(OLD."thbl", COALESCE(OLD."wilayah_pelayanan_kode", NEW."wilayah_pelayanan_kode"))
       OR is_periode_wilayah_terkunci(NEW."thbl", COALESCE(NEW."wilayah_pelayanan_kode", OLD."wilayah_pelayanan_kode")) THEN
      RAISE EXCEPTION 'Periode % (%) sudah TERKUNCI. Perubahan data bacaan meter ditolak.', COALESCE(OLD."thbl", NEW."thbl"), COALESCE(OLD."wilayah_pelayanan_kode", NEW."wilayah_pelayanan_kode", 'GLOBAL')
        USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint

CREATE OR REPLACE FUNCTION trg_guard_rekening_drd_periode_terkunci()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF is_periode_wilayah_terkunci(OLD."thbl", OLD."wilayah_pelayanan_kode") THEN
      RAISE EXCEPTION 'Periode % (%) sudah TERKUNCI. Penghapusan rekening DRD ditolak.', OLD."thbl", COALESCE(OLD."wilayah_pelayanan_kode", 'GLOBAL')
        USING ERRCODE = '55000';
    END IF;
    RETURN OLD;
  ELSIF TG_OP = 'INSERT' THEN
    IF is_periode_wilayah_terkunci(NEW."thbl", NEW."wilayah_pelayanan_kode") THEN
      RAISE EXCEPTION 'Periode % (%) sudah TERKUNCI. Penerbitan rekening DRD tambahan ditolak.', NEW."thbl", COALESCE(NEW."wilayah_pelayanan_kode", 'GLOBAL')
        USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
  ELSE
    -- Izinkan backfill satu arah pengisian wilayah_pelayanan_kode dari NULL tanpa mengubah kolom bisnis lain
    IF OLD."wilayah_pelayanan_kode" IS NULL
       AND NEW."wilayah_pelayanan_kode" IS NOT NULL
       AND (to_jsonb(NEW) - 'wilayah_pelayanan_kode' - 'updated_at') = (to_jsonb(OLD) - 'wilayah_pelayanan_kode' - 'updated_at') THEN
      RETURN NEW;
    END IF;

    IF is_periode_wilayah_terkunci(OLD."thbl", COALESCE(OLD."wilayah_pelayanan_kode", NEW."wilayah_pelayanan_kode"))
       OR is_periode_wilayah_terkunci(NEW."thbl", COALESCE(NEW."wilayah_pelayanan_kode", OLD."wilayah_pelayanan_kode")) THEN
      IF NEW."thbl" IS DISTINCT FROM OLD."thbl"
         OR NEW."nolg" IS DISTINCT FROM OLD."nolg"
         OR NEW."wilayah_pelayanan_kode" IS DISTINCT FROM OLD."wilayah_pelayanan_kode"
         OR NEW."pakai_m3" IS DISTINCT FROM OLD."pakai_m3"
         OR NEW."blok_m3" IS DISTINCT FROM OLD."blok_m3"
         OR NEW."rincian_blok" IS DISTINCT FROM OLD."rincian_blok"
         OR NEW."jml_harga_air" IS DISTINCT FROM OLD."jml_harga_air"
         OR NEW."bea_beban" IS DISTINCT FROM OLD."bea_beban"
         OR NEW."bea_admin" IS DISTINCT FROM OLD."bea_admin"
         OR NEW."air_kotor" IS DISTINCT FROM OLD."air_kotor"
         OR NEW."lain_lain" IS DISTINCT FROM OLD."lain_lain"
         OR NEW."total_tagihan" IS DISTINCT FROM OLD."total_tagihan" THEN
        RAISE EXCEPTION 'Periode % (%) sudah TERKUNCI. Perubahan nilai tagihan/kubikasi rekening DRD ditolak.', COALESCE(OLD."thbl", NEW."thbl"), COALESCE(OLD."wilayah_pelayanan_kode", NEW."wilayah_pelayanan_kode", 'GLOBAL')
          USING ERRCODE = '55000';
      END IF;
    END IF;
    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql;
