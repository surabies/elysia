import * as React from "react";
import { View } from "react-native";
import { ReceiptText, Search, WalletCards } from "lucide-react-native";
import { PageHeader, ScreenContainer } from "@/components/layout";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Icon,
  Input,
  Separator,
  Text,
} from "@/components/ui";
import {
  formatRupiah,
  usePelangganStore,
} from "@/stores/use-pelanggan-store";

const KANAL_BAYAR = [
  "QRIS Dinamis",
  "Bank BJB",
  "Mandiri",
  "BCA",
  "BRI",
  "BNI",
  "Indomaret",
  "Alfamart",
] as const;

export default function TagihanScreen() {
  const daftarSambungan = usePelangganStore((s) => s.daftarSambungan);
  const activeNolg = usePelangganStore((s) => s.activeNolg);
  const sambungan =
    daftarSambungan.find((s) => s.nolg === activeNolg) ?? daftarSambungan[0]!;

  const [nomorCari, setNomorCari] = React.useState(sambungan.nolg);

  React.useEffect(() => {
    setNomorCari(sambungan.nolg);
  }, [sambungan.nolg]);

  return (
    <ScreenContainer
      header={
        <PageHeader
          title="Cek Tagihan & Riwayat"
          subtitle="Rincian komponen rekening air & histori 12 bulan"
          icon={ReceiptText}
        />
      }
    >
      {/* Pencarian 11 Digit Nomor Langganan */}
      <Card className="rounded-2xl border border-border bg-card p-4 shadow-none">
        <Text className="text-xs font-bold text-foreground">
          Nomor Langganan (11 Digit)
        </Text>
        <Text className="mt-0.5 text-[11px] text-muted-foreground">
          Masukkan 11 digit nomor sambungan termasuk angka nol di depan.
        </Text>
        <View className="mt-3 flex-row items-center gap-2">
          <Input
            value={nomorCari}
            onChangeText={(val) => setNomorCari(val.replace(/\D/g, ""))}
            keyboardType="number-pad"
            maxLength={11}
            placeholder="Contoh: 00401700010"
            className="flex-1 rounded-xl font-mono text-sm"
          />
          <Button className="rounded-xl px-4">
            <Icon as={Search} size={15} className="text-primary-foreground" />
            <Text className="text-xs font-semibold">Cek</Text>
          </Button>
        </View>
      </Card>

      {/* Ringkasan Rincian Rekening Aktif */}
      <Card className="rounded-2xl border border-border bg-card py-0 shadow-none">
        <CardHeader className="px-4 pt-4 pb-3">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-xs font-bold text-foreground">
                {sambungan.nama}
              </Text>
              <Text className="font-mono text-[11px] text-muted-foreground">
                NOLG {sambungan.nolg} · Golongan {sambungan.golonganKode}
              </Text>
            </View>
            <Badge
              variant={
                sambungan.statusBayar === "LUNAS" ? "secondary" : "default"
              }
            >
              <Text className="text-[10px] font-semibold">
                {sambungan.statusBayar === "LUNAS" ? "LUNAS" : "TAGIHAN AKTIF"}
              </Text>
            </Badge>
          </View>
        </CardHeader>

        <Separator />

        <CardContent className="gap-2.5 px-4 py-3.5">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs text-muted-foreground">Periode</Text>
            <Text className="text-xs font-semibold text-foreground">
              {sambungan.periodeLabel}
            </Text>
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="text-xs text-muted-foreground">
              Pemakaian Terbaca
            </Text>
            <Text className="font-mono text-xs font-semibold text-foreground">
              {sambungan.standAwal} → {sambungan.standAkhir} (
              {sambungan.pemakaianM3} m³)
            </Text>
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="text-xs text-muted-foreground">Jatuh Tempo</Text>
            <Text className="text-xs font-semibold text-foreground">
              {sambungan.jatuhTempo}
            </Text>
          </View>
          <Separator className="my-1" />
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-bold text-foreground">
              Total Rekening
            </Text>
            <Text className="font-mono text-lg font-extrabold text-foreground">
              {formatRupiah(sambungan.tagihanBulanIni)}
            </Text>
          </View>
        </CardContent>
      </Card>

      {/* Mitra Pembayaran */}
      <Card className="rounded-2xl border border-border bg-card p-4 shadow-none">
        <View className="flex-row items-center gap-2">
          <Icon as={WalletCards} size={16} className="text-foreground" />
          <Text className="text-xs font-bold text-foreground">
            Saluran Pembayaran Terverifikasi
          </Text>
        </View>
        <View className="mt-3 flex-row flex-wrap gap-1.5">
          {KANAL_BAYAR.map((kanal) => (
            <View
              key={kanal}
              className="rounded-lg border border-border bg-background/80 px-2.5 py-1"
            >
              <Text className="text-[11px] font-medium text-foreground">
                {kanal}
              </Text>
            </View>
          ))}
        </View>
      </Card>
    </ScreenContainer>
  );
}
