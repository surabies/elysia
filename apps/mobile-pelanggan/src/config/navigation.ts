import type { LucideIcon } from "lucide-react-native";
import {
  Camera,
  FileSpreadsheet,
  HelpCircle,
  House,
  Info,
  MapPin,
  MessageSquareWarning,
  PhoneCall,
  ReceiptText,
  SlidersHorizontal,
  WalletCards,
} from "lucide-react-native";

export type DockTabRouteName =
  | "index"
  | "tagihan"
  | "lapor-meter"
  | "pengaduan"
  | "akun";

export interface DockTabConfig {
  name: DockTabRouteName;
  label: string;
  icon: LucideIcon;
  isPrimaryAction?: boolean;
}

export const DOCK_TABS: readonly DockTabConfig[] = [
  {
    name: "index",
    label: "Beranda",
    icon: House,
  },
  {
    name: "tagihan",
    label: "Tagihan",
    icon: ReceiptText,
  },
  {
    name: "lapor-meter",
    label: "Lapor Meter",
    icon: Camera,
    isPrimaryAction: true,
  },
  {
    name: "pengaduan",
    label: "Pengaduan",
    icon: MessageSquareWarning,
  },
  {
    name: "akun",
    label: "Layanan",
    icon: SlidersHorizontal,
  },
] as const;

export interface QuickServiceItem {
  id: string;
  title: string;
  subtitle: string;
  route: "/(tabs)/tagihan" | "/(tabs)/lapor-meter" | "/(tabs)/pengaduan" | "/(tabs)/akun";
  icon: LucideIcon;
  badge?: string;
}

export const QUICK_SERVICES: readonly QuickServiceItem[] = [
  {
    id: "cek-tagihan",
    title: "Rincian Tagihan",
    subtitle: "Rekening & histori 12 bln",
    route: "/(tabs)/tagihan",
    icon: ReceiptText,
  },
  {
    id: "lapor-meter",
    title: "Lapor Stand Meter",
    subtitle: "Foto angka hitam (m³)",
    route: "/(tabs)/lapor-meter",
    icon: Camera,
    badge: "Tgl 1–20",
  },
  {
    id: "pengaduan-trc",
    title: "Aduan & TRC",
    subtitle: "Pipa bocor & lacak tiket",
    route: "/(tabs)/pengaduan",
    icon: MessageSquareWarning,
    badge: "< 6 Jam",
  },
  {
    id: "kanal-bayar",
    title: "Kanal Pembayaran",
    subtitle: "QRIS, BJB, Bank & Ritel",
    route: "/(tabs)/tagihan",
    icon: WalletCards,
  },
  {
    id: "struktur-tarif",
    title: "Tarif Progresif",
    subtitle: "4 blok & golongan resmi",
    route: "/(tabs)/akun",
    icon: FileSpreadsheet,
  },
  {
    id: "kantor-cabang",
    title: "Kontak & Cabang",
    subtitle: "Call center 24 jam",
    route: "/(tabs)/akun",
    icon: MapPin,
  },
] as const;

export const KONTAK_RESMI = {
  perusahaan: "PERUMDA Tirtawening",
  kota: "Kota Bandung",
  callCenter: "(022) 2509030",
  whatsapp: "0811-200-0020",
  alamatPusat: "Jl. Badaksinga No. 10, Kec. Coblong, Kota Bandung 40132",
} as const;

export const PANDUAN_RINGKAS = [
  {
    id: "nolg",
    icon: Info,
    title: "Format 11 Digit Nomor Langganan",
    detail:
      "Selalu sertakan angka nol di depan sesuai lembar rekening fisik air (contoh: 00401700010).",
  },
  {
    id: "darurat",
    icon: PhoneCall,
    title: "Siaga Pipa Bocor Jalan Umum",
    detail:
      "Warga non-pelanggan tetap dapat mengirim laporan kebocoran pipa distribusi melalui tab Pengaduan.",
  },
  {
    id: "bantuan",
    icon: HelpCircle,
    title: "Batas Pembayaran Tanggal 20",
    detail:
      "Lunasi tagihan sebelum tanggal 20 setiap bulan untuk menghindari denda keterlambatan.",
  },
] as const;
