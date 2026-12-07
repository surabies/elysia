ALTER TABLE "pelanggan" ADD COLUMN "zona_kode" varchar(20);--> statement-breakpoint
ALTER TABLE "pelanggan" ADD COLUMN "dma_kode" varchar(20);--> statement-breakpoint
ALTER TABLE "pelanggan" ADD COLUMN "wilseksi_kode" varchar(20);--> statement-breakpoint
ALTER TABLE "pelanggan" ADD COLUMN "wilseksi_nama" varchar(100);--> statement-breakpoint
ALTER TABLE "pelanggan" ADD COLUMN "durasi_gilir" integer;--> statement-breakpoint
ALTER TABLE "pelanggan" ADD COLUMN "jam_gilir_start" varchar(10);--> statement-breakpoint
ALTER TABLE "pelanggan" ADD COLUMN "jam_gilir_end" varchar(10);--> statement-breakpoint
ALTER TABLE "pelanggan" ADD COLUMN "waktu_gilir" varchar(50);--> statement-breakpoint
ALTER TABLE "pelanggan" ADD CONSTRAINT "pelanggan_zona_kode_zona_distribusi_kode_fk" FOREIGN KEY ("zona_kode") REFERENCES "public"."zona_distribusi"("kode") ON DELETE no action ON UPDATE no action;