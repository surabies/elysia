-- Guard Lapis Terakhir (Database-Level Immutability) untuk Periode Penagihan TERKUNCI
-- Melindungi daftar_catat (DPM), cater_baca_meter (Bacaan Meter), dan rekening_drd (Snapshot Tagihan)
-- agar tidak dapat disisipi, dihapus, atau dimodifikasi angkanya dari jalur mana pun setelah periode TERKUNCI.

CREATE OR REPLACE FUNCTION trg_guard_daftar_catat_periode_terkunci()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF EXISTS (
      SELECT 1 FROM "periode_penagihan"
      WHERE "periode" = OLD."periode" AND "status" = 'TERKUNCI'
    ) THEN
      RAISE EXCEPTION 'Periode % sudah TERKUNCI. Penghapusan data DPM (daftar_catat) ditolak.', OLD."periode"
        USING ERRCODE = '55000';
    END IF;
    RETURN OLD;
  ELSIF TG_OP = 'INSERT' THEN
    IF EXISTS (
      SELECT 1 FROM "periode_penagihan"
      WHERE "periode" = NEW."periode" AND "status" = 'TERKUNCI'
    ) THEN
      RAISE EXCEPTION 'Periode % sudah TERKUNCI. Penambahan data DPM (daftar_catat) baru ditolak.', NEW."periode"
        USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
  ELSE
    IF EXISTS (
      SELECT 1 FROM "periode_penagihan"
      WHERE "periode" IN (OLD."periode", NEW."periode") AND "status" = 'TERKUNCI'
    ) THEN
      RAISE EXCEPTION 'Periode % sudah TERKUNCI. Perubahan data DPM (daftar_catat) ditolak.', COALESCE(OLD."periode", NEW."periode")
        USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint

DROP TRIGGER IF EXISTS trg_daftar_catat_periode_terkunci ON "daftar_catat";--> statement-breakpoint
CREATE TRIGGER trg_daftar_catat_periode_terkunci
BEFORE INSERT OR UPDATE OR DELETE ON "daftar_catat"
FOR EACH ROW EXECUTE FUNCTION trg_guard_daftar_catat_periode_terkunci();--> statement-breakpoint

CREATE OR REPLACE FUNCTION trg_guard_cater_baca_meter_periode_terkunci()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD."status_verifikasi" = 'LOCKED_BILLING' OR EXISTS (
      SELECT 1 FROM "periode_penagihan"
      WHERE "periode" = OLD."thbl" AND "status" = 'TERKUNCI'
    ) THEN
      RAISE EXCEPTION 'Periode % sudah TERKUNCI / LOCKED_BILLING. Penghapusan bacaan meter ditolak.', OLD."thbl"
        USING ERRCODE = '55000';
    END IF;
    RETURN OLD;
  ELSIF TG_OP = 'INSERT' THEN
    IF EXISTS (
      SELECT 1 FROM "periode_penagihan"
      WHERE "periode" = NEW."thbl" AND "status" = 'TERKUNCI'
    ) THEN
      RAISE EXCEPTION 'Periode % sudah TERKUNCI. Penambahan bacaan meter baru ditolak.', NEW."thbl"
        USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
  ELSE
    IF EXISTS (
      SELECT 1 FROM "periode_penagihan"
      WHERE "periode" IN (OLD."thbl", NEW."thbl") AND "status" = 'TERKUNCI'
    ) THEN
      RAISE EXCEPTION 'Periode % sudah TERKUNCI. Perubahan data bacaan meter ditolak.', COALESCE(OLD."thbl", NEW."thbl")
        USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint

DROP TRIGGER IF EXISTS trg_cater_baca_meter_periode_terkunci ON "cater_baca_meter";--> statement-breakpoint
CREATE TRIGGER trg_cater_baca_meter_periode_terkunci
BEFORE INSERT OR UPDATE OR DELETE ON "cater_baca_meter"
FOR EACH ROW EXECUTE FUNCTION trg_guard_cater_baca_meter_periode_terkunci();--> statement-breakpoint

CREATE OR REPLACE FUNCTION trg_guard_rekening_drd_periode_terkunci()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF EXISTS (
      SELECT 1 FROM "periode_penagihan"
      WHERE "periode" = OLD."thbl" AND "status" = 'TERKUNCI'
    ) THEN
      RAISE EXCEPTION 'Periode % sudah TERKUNCI. Penghapusan rekening DRD ditolak.', OLD."thbl"
        USING ERRCODE = '55000';
    END IF;
    RETURN OLD;
  ELSIF TG_OP = 'INSERT' THEN
    IF EXISTS (
      SELECT 1 FROM "periode_penagihan"
      WHERE "periode" = NEW."thbl" AND "status" = 'TERKUNCI'
    ) THEN
      RAISE EXCEPTION 'Periode % sudah TERKUNCI. Penerbitan rekening DRD tambahan ditolak.', NEW."thbl"
        USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
  ELSE
    -- Saat periode TERKUNCI, komponen nilai finansial & kubikasi DRD bersifat immutable;
    -- pembaruan status pelunasan/tunggakan (status_lunas, jml_rek_nunggak, tag_nunggak, dll.) tetap diizinkan.
    IF EXISTS (
      SELECT 1 FROM "periode_penagihan"
      WHERE "periode" IN (OLD."thbl", NEW."thbl") AND "status" = 'TERKUNCI'
    ) THEN
      IF NEW."thbl" IS DISTINCT FROM OLD."thbl"
         OR NEW."nolg" IS DISTINCT FROM OLD."nolg"
         OR NEW."pakai_m3" IS DISTINCT FROM OLD."pakai_m3"
         OR NEW."blok_m3" IS DISTINCT FROM OLD."blok_m3"
         OR NEW."rincian_blok" IS DISTINCT FROM OLD."rincian_blok"
         OR NEW."jml_harga_air" IS DISTINCT FROM OLD."jml_harga_air"
         OR NEW."bea_beban" IS DISTINCT FROM OLD."bea_beban"
         OR NEW."bea_admin" IS DISTINCT FROM OLD."bea_admin"
         OR NEW."air_kotor" IS DISTINCT FROM OLD."air_kotor"
         OR NEW."lain_lain" IS DISTINCT FROM OLD."lain_lain"
         OR NEW."total_tagihan" IS DISTINCT FROM OLD."total_tagihan" THEN
        RAISE EXCEPTION 'Periode % sudah TERKUNCI. Perubahan nilai tagihan/kubikasi rekening DRD ditolak.', COALESCE(OLD."thbl", NEW."thbl")
          USING ERRCODE = '55000';
      END IF;
    END IF;
    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint

DROP TRIGGER IF EXISTS trg_rekening_drd_periode_terkunci ON "rekening_drd";--> statement-breakpoint
CREATE TRIGGER trg_rekening_drd_periode_terkunci
BEFORE INSERT OR UPDATE OR DELETE ON "rekening_drd"
FOR EACH ROW EXECUTE FUNCTION trg_guard_rekening_drd_periode_terkunci();
