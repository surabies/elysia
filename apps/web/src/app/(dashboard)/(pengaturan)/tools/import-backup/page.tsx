import type { Metadata } from 'next';
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: 'Import Backup',
};

export default function ImportBackupPage() {
  redirect("/import/foto-backup");
}
