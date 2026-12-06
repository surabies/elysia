CREATE TABLE IF NOT EXISTS "kpi_alokasi_beban_petugas" (
	"id" varchar(120) PRIMARY KEY NOT NULL,
	"periode" varchar(30) NOT NULL,
	"petugas_id" varchar(50) NOT NULL,
	"target_sl_penugasan" integer,
	"faktor_kesulitan_medan" double precision DEFAULT 1 NOT NULL,
	"status_tugas" varchar(30) DEFAULT 'AKTIF' NOT NULL,
	"catatan" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "kpi_alokasi_beban_petugas_periode_petugas_idx"
	ON "kpi_alokasi_beban_petugas" USING btree ("periode", "petugas_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "kpi_aturan_insentif" (
	"id" varchar(100) PRIMARY KEY NOT NULL,
	"periode" varchar(30) NOT NULL,
	"insentif_dasar" integer DEFAULT 500000 NOT NULL,
	"tarif_per_sl" integer DEFAULT 400 NOT NULL,
	"bobot_capaian_sl" integer DEFAULT 40 NOT NULL,
	"bobot_akurasi_gps" integer DEFAULT 25 NOT NULL,
	"bobot_kualitas_baca" integer DEFAULT 20 NOT NULL,
	"bobot_kecepatan" integer DEFAULT 15 NOT NULL,
	"target_durasi_detik" integer DEFAULT 45 NOT NULL,
	"threshold_grade_a" integer DEFAULT 90 NOT NULL,
	"threshold_grade_b" integer DEFAULT 75 NOT NULL,
	"threshold_grade_c" integer DEFAULT 60 NOT NULL,
	"pengali_grade_a" double precision DEFAULT 1.1 NOT NULL,
	"pengali_grade_b" double precision DEFAULT 1 NOT NULL,
	"pengali_grade_c" double precision DEFAULT 0.65 NOT NULL,
	"min_indeks_beban" double precision DEFAULT 0.7 NOT NULL,
	"max_indeks_beban" double precision DEFAULT 1.4 NOT NULL,
	"catatan" text,
	"updated_by" varchar(100),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "kpi_aturan_insentif_periode_idx"
	ON "kpi_aturan_insentif" USING btree ("periode");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "kpi_faktor_kesulitan_rute" (
	"rute_kode" varchar(20) PRIMARY KEY NOT NULL,
	"faktor_kesulitan_medan" double precision DEFAULT 1 NOT NULL,
	"kategori_medan" varchar(50) DEFAULT 'NORMAL' NOT NULL,
	"keterangan" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
