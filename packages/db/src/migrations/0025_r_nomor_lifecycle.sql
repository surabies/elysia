CREATE TABLE IF NOT EXISTS "riwayat_r_nomor" (
	"id" text PRIMARY KEY NOT NULL,
	"nolg" varchar(20) NOT NULL,
	"tanggal_putus" varchar(10) NOT NULL,
	"periode_bacaan_akhir" varchar(6) NOT NULL,
	"nomor_ba" varchar(100),
	"stand_cabut" numeric(10, 2),
	"alasan" text,
	"status" varchar(30) DEFAULT 'PENDING_FINAL_READ' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "riwayat_r_nomor_nolg_tanggal_putus_unique" UNIQUE("nolg", "tanggal_putus")
);
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint
		WHERE conname = 'riwayat_r_nomor_nolg_pelanggan_nolg_fk'
			AND conrelid = '"riwayat_r_nomor"'::regclass
	) THEN
		ALTER TABLE "riwayat_r_nomor"
			ADD CONSTRAINT "riwayat_r_nomor_nolg_pelanggan_nolg_fk"
			FOREIGN KEY ("nolg") REFERENCES "public"."pelanggan"("nolg")
			ON DELETE cascade ON UPDATE no action;
	END IF;
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint
		WHERE conname = 'riwayat_r_nomor_nolg_tanggal_putus_unique'
			AND conrelid = '"riwayat_r_nomor"'::regclass
	) THEN
		ALTER TABLE "riwayat_r_nomor"
			ADD CONSTRAINT "riwayat_r_nomor_nolg_tanggal_putus_unique"
			UNIQUE ("nolg", "tanggal_putus");
	END IF;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "riwayat_r_nomor_periode_bacaan_idx"
	ON "riwayat_r_nomor" USING btree ("periode_bacaan_akhir", "status");
