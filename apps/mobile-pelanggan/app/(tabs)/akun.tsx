import * as React from "react";
import { Pressable, View } from "react-native";
import { useColorScheme } from "nativewind";
import {
  Building2,
  Check,
  FileSpreadsheet,
  Moon,
  Phone,
  SlidersHorizontal,
  Sun,
} from "lucide-react-native";
import { PageHeader, ScreenContainer } from "@/components/layout";
import {
  Badge,
  Card,
  Icon,
  Separator,
  Switch,
  Text,
} from "@/components/ui";
import { KONTAK_RESMI } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { usePelangganStore } from "@/stores/use-pelanggan-store";

export default function LayananDanAkunScreen() {
  const { colorScheme, setColorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";

  const daftarSambungan = usePelangganStore((s) => s.daftarSambungan);
  const activeNolg = usePelangganStore((s) => s.activeNolg);
  const setActiveNolg = usePelangganStore((s) => s.setActiveNolg);

  return (
    <ScreenContainer
      header={
        <PageHeader
          title="Layanan & Pengaturan"
          subtitle="Sambungan terdaftar, preferensi tema & informasi resmi"
          icon={SlidersHorizontal}
        />
      }
    >
      {/* Daftar Sambungan Pelanggan */}
      <Card className="gap-3 rounded-2xl border border-border bg-card p-4 shadow-none">
        <Text className="text-xs font-bold text-foreground">
          Sambungan Air Terdaftar
        </Text>
        <View className="gap-2">
          {daftarSambungan.map((item) => {
            const active = item.nolg === activeNolg;
            return (
              <Pressable
                key={item.nolg}
                onPress={() => setActiveNolg(item.nolg)}
                className={cn(
                  "flex-row items-center justify-between rounded-xl border p-3",
                  active
                    ? "border-brand bg-brand/8 dark:border-brand-sky dark:bg-brand-sky/12"
                    : "border-border bg-background/70"
                )}
              >
                <View className="flex-1 pr-2">
                  <View className="flex-row items-center gap-2">
                    <Text className="text-xs font-bold text-foreground">
                      {item.label}
                    </Text>
                    <Badge variant="outline">
                      <Text className="font-mono text-[10px]">
                        {item.golonganKode}
                      </Text>
                    </Badge>
                  </View>
                  <Text className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                    {item.nolg} · {item.nama}
                  </Text>
                </View>
                {active ? (
                  <View className="h-6 w-6 items-center justify-center rounded-full bg-brand dark:bg-brand-sky">
                    <Icon
                      as={Check}
                      size={13}
                      className="text-white dark:text-zinc-950"
                    />
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </Card>

      {/* Preferensi Tampilan */}
      <Card className="rounded-2xl border border-border bg-card p-4 shadow-none">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2.5">
            <View className="h-8 w-8 items-center justify-center rounded-lg border border-border bg-muted/60">
              <Icon
                as={isDark ? Moon : Sun}
                size={15}
                className="text-foreground"
              />
            </View>
            <View>
              <Text className="text-xs font-bold text-foreground">
                Mode Tampilan Gelap
              </Text>
              <Text className="text-[11px] text-muted-foreground">
                Sesuaikan kenyamanan layar siang & malam
              </Text>
            </View>
          </View>
          <Switch
            checked={isDark}
            onCheckedChange={(checked) =>
              setColorScheme(checked ? "dark" : "light")
            }
          />
        </View>
      </Card>

      {/* Informasi Tarif & Kontak Kantor Pusat */}
      <Card className="gap-3 rounded-2xl border border-border bg-card p-4 shadow-none">
        <View className="flex-row items-center gap-2">
          <Icon as={FileSpreadsheet} size={15} className="text-foreground" />
          <Text className="text-xs font-bold text-foreground">
            Sistem 4 Blok Tarif Air Minum
          </Text>
        </View>
        <Text className="text-xs leading-5 text-muted-foreground">
          Blok I (0–10 m³) kebutuhan dasar bersubsidi · Blok II (11–20 m³)
          pemakaian rumah tangga wajar · Blok III (21–30 m³) · Blok IV (&gt;30
          m³).
        </Text>

        <Separator />

        <View className="gap-1.5">
          <View className="flex-row items-center gap-2">
            <Icon as={Building2} size={14} className="text-muted-foreground" />
            <Text className="text-xs font-semibold text-foreground">
              {KONTAK_RESMI.perusahaan} {KONTAK_RESMI.kota}
            </Text>
          </View>
          <Text className="text-xs text-muted-foreground">
            {KONTAK_RESMI.alamatPusat}
          </Text>
          <View className="mt-1 flex-row items-center gap-2">
            <Icon as={Phone} size={13} className="text-brand dark:text-brand-sky" />
            <Text className="font-mono text-xs font-semibold text-foreground">
              Call Center: {KONTAK_RESMI.callCenter} · WA:{" "}
              {KONTAK_RESMI.whatsapp}
            </Text>
          </View>
        </View>
      </Card>
    </ScreenContainer>
  );
}
