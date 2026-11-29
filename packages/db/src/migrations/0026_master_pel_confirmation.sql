ALTER TABLE "periode_penagihan"
  ADD COLUMN IF NOT EXISTS "master_pel_uploaded_at" timestamp,
  ADD COLUMN IF NOT EXISTS "master_pel_confirmed_at" timestamp,
  ADD COLUMN IF NOT EXISTS "master_pel_target" varchar(6);
