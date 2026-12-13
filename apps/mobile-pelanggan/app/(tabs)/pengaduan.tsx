import * as React from "react";
import { View } from "react-native";
import {
  Clock,
  MessageSquareWarning,
  Search,
  Send,
} from "lucide-react-native";
import { PageHeader, ScreenContainer } from "@/components/layout";
import {
  Button,
  Card,
  Icon,
  Input,
  Label,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Text,
  Textarea,
} from "@/components/ui";
import { usePelangganStore } from "@/stores/use-pelanggan-store";

const TARGET_SLA = [
  { jenis: "Pipa Distribusi Bocor (TRC)", target: "< 6 Jam" },
  { jenis: "Air Keruh / Aliran Terhenti", target: "< 12 Jam" },
  { jenis: "Meter Rusak / Akurasi Stand", target: "1 – 2 Hari" },
] as const;

export default function PengaduanScreen() {
  const daftarSambungan = usePelangganStore((s) => s.daftarSambungan);
  const activeNolg = usePelangganStore((s) => s.activeNolg);
  const sambungan =
    daftarSambungan.find((s) => s.nolg === activeNolg) ?? daftarSambungan[0]!;

  const [tab, setTab] = React.useState("lapor");
  const [nomorTiket, setNomorTiket] = React.useState("");
  const [keluhan, setKeluhan] = React.useState("");

  return (
    <ScreenContainer
      header={
        <PageHeader
          title="Pengaduan & Lacak Tiket"
          subtitle="Layanan gangguan aliran, pipa bocor & TRC 24 jam"
          icon={MessageSquareWarning}
        />
      }
    >
      <Tabs value={tab} onValueChange={setTab} className="gap-3.5">
        <TabsList className="w-full flex-row rounded-xl bg-muted p-1">
          <TabsTrigger value="lapor" className="flex-1 rounded-lg">
            <Text className="text-xs font-semibold">Buat Aduan</Text>
          </TabsTrigger>
          <TabsTrigger value="lacak" className="flex-1 rounded-lg">
            <Text className="text-xs font-semibold">Lacak Tiket</Text>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="lapor" className="gap-3.5">
          <Card className="gap-3 rounded-2xl border border-border bg-card p-4 shadow-none">
            <View className="gap-1">
              <Label nativeID="aduan-nolg" className="text-xs font-semibold">
                Nomor Langganan (Opsional untuk Pipa Jalan Umum)
              </Label>
              <Input
                aria-labelledby="aduan-nolg"
                defaultValue={sambungan.nolg}
                keyboardType="number-pad"
                maxLength={11}
                placeholder="Kosongkan bila kebocoran fasilitas umum"
                className="rounded-xl font-mono text-sm"
              />
            </View>

            <View className="gap-1">
              <Label nativeID="aduan-detail" className="text-xs font-semibold">
                Uraian Gangguan & Patokan Lokasi
              </Label>
              <Textarea
                aria-labelledby="aduan-detail"
                value={keluhan}
                onChangeText={setKeluhan}
                placeholder="Jelaskan kondisi gangguan (cth: pipa bocor di depan rumah / aliran air mengecil sejak pagi)..."
                className="min-h-24 rounded-xl text-xs"
              />
            </View>

            <Button className="mt-1 rounded-xl">
              <Icon as={Send} size={15} className="text-primary-foreground" />
              <Text className="text-xs font-semibold">
                Kirim Tiket Pengaduan
              </Text>
            </Button>
          </Card>
        </TabsContent>

        <TabsContent value="lacak">
          <Card className="gap-3 rounded-2xl border border-border bg-card p-4 shadow-none">
            <Text className="text-xs font-bold text-foreground">
              Cek Progres Penanganan Tiket
            </Text>
            <Text className="text-[11px] text-muted-foreground">
              Masukkan nomor tiket pengaduan (contoh: BP0126-0041) atau 11 digit
              nomor langganan.
            </Text>
            <View className="flex-row items-center gap-2">
              <Input
                value={nomorTiket}
                onChangeText={setNomorTiket}
                placeholder="Nomor tiket / 11 digit NOLG..."
                className="flex-1 rounded-xl font-mono text-sm"
              />
              <Button className="rounded-xl px-4">
                <Icon
                  as={Search}
                  size={15}
                  className="text-primary-foreground"
                />
                <Text className="text-xs font-semibold">Lacak</Text>
              </Button>
            </View>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Standar Waktu Respons SLA */}
      <Card className="gap-2.5 rounded-2xl border border-border bg-card p-4 shadow-none">
        <Text className="text-xs font-bold text-foreground">
          Target Kecepatan Respons (SLA)
        </Text>
        {TARGET_SLA.map((sla) => (
          <View
            key={sla.jenis}
            className="flex-row items-center justify-between rounded-xl border border-border bg-background/75 px-3 py-2"
          >
            <View className="flex-row items-center gap-2">
              <Icon as={Clock} size={13} className="text-muted-foreground" />
              <Text className="text-xs text-foreground">{sla.jenis}</Text>
            </View>
            <Text className="font-mono text-[11px] font-bold text-foreground">
              {sla.target}
            </Text>
          </View>
        ))}
      </Card>
    </ScreenContainer>
  );
}
