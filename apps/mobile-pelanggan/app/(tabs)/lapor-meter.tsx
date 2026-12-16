import * as React from "react";
import { View } from "react-native";
import { Camera, CheckCircle2, Gauge, Info } from "lucide-react-native";
import { PageHeader, ScreenContainer } from "@/components/layout";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  Icon,
  Label,
  SearchField,
  Text,
} from "@/components/ui";
import { usePelangganStore } from "@/stores/use-pelanggan-store";

export default function LaporMeterScreen() {
  const daftarSambungan = usePelangganStore((s) => s.daftarSambungan);
  const activeNolg = usePelangganStore((s) => s.activeNolg);
  const sambungan =
    daftarSambungan.find((s) => s.nolg === activeNolg) ?? daftarSambungan[0]!;

  const [angkaStand, setAngkaStand] = React.useState("");

  return (
    <ScreenContainer
      header={
        <PageHeader
          title="Lapor Stand Meter Mandiri"
          subtitle="Kirim foto fisik & angka meter tanggal 1–20"
          icon={Camera}
          rightSlot={
            <Badge variant="secondary">
              <Text className="font-mono text-[10px] font-semibold">
                Tgl 1–20
              </Text>
            </Badge>
          }
        />
      }
    >
      {/* Panduan Angka Hitam vs Merah */}
      <Card className="rounded-2xl border border-border bg-zinc-950 p-4 shadow-none">
        <View className="flex-row items-center justify-between">
          <Text className="font-mono text-[10px] text-zinc-400 uppercase">
            Hitam (m³) · Laporkan
          </Text>
          <Text className="font-mono text-[10px] text-red-400 uppercase">
            Merah · Abaikan
          </Text>
        </View>
        <View className="mt-2.5 flex-row items-center justify-center gap-1.5">
          {["0", "1", "4", "3", "8"].map((digit, i) => (
            <View
              key={i}
              className="h-8 w-7 items-center justify-center rounded-md bg-zinc-800"
            >
              <Text className="font-mono text-base font-bold text-white">
                {digit}
              </Text>
            </View>
          ))}
          <Text className="mx-0.5 font-mono text-base text-zinc-500">,</Text>
          {["6", "2"].map((digit, i) => (
            <View
              key={i}
              className="h-8 w-7 items-center justify-center rounded-md border border-red-800/60 bg-red-950"
            >
              <Text className="font-mono text-base font-bold text-red-400">
                {digit}
              </Text>
            </View>
          ))}
        </View>
        <Text className="mt-2 text-center font-mono text-[11px] text-zinc-400">
          Stand bulan lalu sambungan {sambungan.nolg}:{" "}
          <Text className="font-mono text-[11px] font-bold text-white">
            {sambungan.standAkhir} m³
          </Text>
        </Text>
      </Card>

      {/* Form Input Stand & Foto */}
      <Card className="gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-none">
        <View className="gap-1.5">
          <Label nativeID="nolg-aktif" className="text-xs font-semibold">
            Sambungan Aktif
          </Label>
          <View className="rounded-xl border border-border bg-muted/45 px-3 py-2.5">
            <Text className="text-xs font-semibold text-foreground">
              {sambungan.nama} ({sambungan.nolg})
            </Text>
            <Text className="mt-0.5 text-[11px] text-muted-foreground">
              {sambungan.alamat}
            </Text>
          </View>
        </View>

        <View className="gap-1.5">
          <Label nativeID="stand-baru" className="text-xs font-semibold">
            Angka Stand Meter Terkini (m³)
          </Label>
          <SearchField
            aria-labelledby="stand-baru"
            leftIcon={Gauge}
            value={angkaStand}
            onChangeText={(v) => setAngkaStand(v.replace(/\D/g, ""))}
            keyboardType="number-pad"
            returnKeyType="done"
            placeholder={`Minimal ${sambungan.standAkhir}`}
            className="font-mono"
            hint="m³"
          />
        </View>

        <View className="gap-2 pt-1">
          <Button
            variant="outline"
            className="h-11 flex-row items-center gap-2 rounded-xl"
          >
            <Icon as={Camera} size={16} className="text-foreground" />
            <Text numberOfLines={1} className="text-xs font-semibold">
              Ambil Foto Fisik Meter Air
            </Text>
          </Button>
          <Button className="h-11 flex-row items-center gap-2 rounded-xl">
            <Icon
              as={CheckCircle2}
              size={16}
              className="text-primary-foreground"
            />
            <Text numberOfLines={1} className="text-xs font-semibold">
              Kirim Laporan ke Verifikator
            </Text>
          </Button>
        </View>
      </Card>

      <Alert icon={Info} className="rounded-2xl border-border bg-card">
        <AlertTitle className="text-xs font-bold">
          Verifikasi 3 Lapis Petugas Cater
        </AlertTitle>
        <AlertDescription className="text-xs text-muted-foreground">
          Setiap kiriman foto meter diperiksa verifikator sebelum menjadi dasar
          penerbitan rekening resmi bulan berjalan.
        </AlertDescription>
      </Alert>
    </ScreenContainer>
  );
}
