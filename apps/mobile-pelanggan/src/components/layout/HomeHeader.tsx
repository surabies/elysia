import * as React from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColorScheme } from "nativewind";
import {
  Bell,
  Check,
  ChevronDown,
  Droplets,
  Gauge,
  Moon,
  Sun,
  WifiOff,
} from "lucide-react-native";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { KONTAK_RESMI } from "@/config/navigation";
import { useNetworkStatus } from "@/hooks/use-network-status";
import { cn } from "@/lib/utils";
import { usePelangganStore } from "@/stores/use-pelanggan-store";

function getGreetingByHour(): string {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return "Selamat Pagi";
  if (hour >= 11 && hour < 15) return "Selamat Siang";
  if (hour >= 15 && hour < 18) return "Selamat Sore";
  return "Selamat Malam";
}

export function HomeHeader() {
  const insets = useSafeAreaInsets();
  const { colorScheme, toggleColorScheme } = useColorScheme();
  const { isOnline } = useNetworkStatus();
  const isDark = colorScheme === "dark";

  const daftarSambungan = usePelangganStore((s) => s.daftarSambungan);
  const activeNolg = usePelangganStore((s) => s.activeNolg);
  const setActiveNolg = usePelangganStore((s) => s.setActiveNolg);
  const notifikasi = usePelangganStore((s) => s.notifikasi);
  const tandaiSemuaNotifikasiDibaca = usePelangganStore(
    (s) => s.tandaiSemuaNotifikasiDibaca
  );

  const [sambunganDialogOpen, setSambunganDialogOpen] = React.useState(false);

  const sambunganAktif = React.useMemo(
    () =>
      daftarSambungan.find((item) => item.nolg === activeNolg) ??
      daftarSambungan[0]!,
    [daftarSambungan, activeNolg]
  );

  const unreadCount = React.useMemo(
    () => notifikasi.filter((n) => !n.dibaca).length,
    [notifikasi]
  );

  const sapaan = getGreetingByHour();

  return (
    <View
      style={{ paddingTop: Math.max(insets.top, 10) + 6 }}
      className="border-b border-border bg-card px-4 pb-3"
    >
      {/* BARIS 1: Brand Lockup Tirtawening + Status Jaringan + Tema & Notifikasi (Tanpa Avatar agar Ringkas) */}
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1 flex-row items-center gap-2.5">
          <View className="h-9 w-9 items-center justify-center rounded-xl border border-brand/25 bg-brand/10 dark:border-brand-sky/30 dark:bg-brand-sky/15">
            <Icon
              as={Droplets}
              size={18}
              className="text-brand dark:text-brand-sky"
            />
          </View>
          <View className="flex-1">
            <View className="flex-row items-center gap-1.5">
              <Text className="text-[15px] font-extrabold tracking-tight text-foreground">
                TIRTAWENING
              </Text>
              <View
                className={cn(
                  "flex-row items-center gap-1 rounded-full border px-1.5 py-0.5",
                  isOnline
                    ? "border-emerald-500/30 bg-emerald-500/10"
                    : "border-amber-500/35 bg-amber-500/10"
                )}
              >
                {isOnline ? (
                  <View className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                ) : (
                  <Icon
                    as={WifiOff}
                    size={10}
                    className="text-amber-600 dark:text-amber-400"
                  />
                )}
                <Text
                  className={cn(
                    "text-[9.5px] font-semibold",
                    isOnline
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-amber-700 dark:text-amber-400"
                  )}
                >
                  {isOnline ? "Online" : "Offline"}
                </Text>
              </View>
            </View>
            <Text className="text-[10px] font-semibold tracking-widest text-muted-foreground uppercase">
              {KONTAK_RESMI.kota} · {sapaan}
            </Text>
          </View>
        </View>

        {/* Klaster Utilitas Kanan: Tema & Pusat Pemberitahuan */}
        <View className="flex-row items-center gap-1.5">
          <Pressable
            onPress={toggleColorScheme}
            accessibilityRole="button"
            accessibilityLabel={
              isDark ? "Ubah ke tema terang" : "Ubah ke tema gelap"
            }
            className="h-9 w-9 items-center justify-center rounded-xl border border-border bg-muted/55 active:opacity-75"
          >
            <Icon
              as={isDark ? Sun : Moon}
              size={16}
              className="text-foreground"
            />
          </Pressable>

          <Dialog>
            <DialogTrigger asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Pemberitahuan layanan"
                className="relative h-9 w-9 items-center justify-center rounded-xl border border-border bg-muted/55 active:opacity-75"
              >
                <Icon as={Bell} size={16} className="text-foreground" />
                {unreadCount > 0 ? (
                  <View className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-brand ring-2 ring-card dark:bg-brand-sky" />
                ) : null}
              </Pressable>
            </DialogTrigger>

            <DialogContent className="w-[92%] max-w-md rounded-2xl border border-border bg-card p-4">
              <DialogHeader>
                <View className="flex-row items-center justify-between pr-6">
                  <DialogTitle className="text-base font-bold text-foreground">
                    Pemberitahuan Layanan
                  </DialogTitle>
                  {unreadCount > 0 ? (
                    <Badge variant="secondary">
                      <Text className="text-[10px] font-semibold">
                        {unreadCount} Baru
                      </Text>
                    </Badge>
                  ) : null}
                </View>
                <DialogDescription className="text-xs text-muted-foreground">
                  Informasi tagihan rekening, jadwal catat meter, dan siaran
                  pemeliharaan jaringan pipa resmi.
                </DialogDescription>
              </DialogHeader>

              <View className="my-1 gap-2.5">
                {notifikasi.map((item) => (
                  <View
                    key={item.id}
                    className={cn(
                      "rounded-xl border p-3",
                      item.dibaca
                        ? "border-border bg-background/60"
                        : "border-brand/30 bg-brand/5 dark:border-brand-sky/30 dark:bg-brand-sky/10"
                    )}
                  >
                    <View className="flex-row items-center justify-between gap-2">
                      <Text className="text-[10px] font-bold tracking-wider text-brand uppercase dark:text-brand-sky">
                        {item.kategori}
                      </Text>
                      <Text className="text-[10px] text-muted-foreground">
                        {item.waktu}
                      </Text>
                    </View>
                    <Text className="mt-1 text-xs font-semibold text-foreground">
                      {item.judul}
                    </Text>
                    <Text className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
                      {item.pesan}
                    </Text>
                  </View>
                ))}
              </View>

              <DialogFooter className="flex-row justify-end gap-2 pt-1">
                {unreadCount > 0 ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onPress={tandaiSemuaNotifikasiDibaca}
                  >
                    <Text className="text-xs">Tandai Semua Dibaca</Text>
                  </Button>
                ) : null}
                <DialogClose asChild>
                  <Button size="sm">
                    <Text className="text-xs">Tutup</Text>
                  </Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </View>
      </View>

      {/* BARIS 2: Pemilih Sambungan Pelanggan Aktif (Multi-Sambungan Enterprise) */}
      <Dialog open={sambunganDialogOpen} onOpenChange={setSambunganDialogOpen}>
        <DialogTrigger asChild>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Pilih nomor sambungan pelanggan aktif"
            className="mt-2.5 flex-row items-center justify-between rounded-xl border border-border bg-background/85 px-3 py-2 active:bg-muted/60"
          >
            <View className="flex-1 flex-row items-center gap-2.5">
              <View className="h-7 w-7 items-center justify-center rounded-lg border border-border bg-card">
                <Icon as={Gauge} size={14} className="text-foreground" />
              </View>
              <View className="flex-1">
                <View className="flex-row items-center gap-1.5">
                  <Text
                    numberOfLines={1}
                    className="text-xs font-semibold text-foreground"
                  >
                    {sambunganAktif.label} · {sambunganAktif.nama}
                  </Text>
                </View>
                <Text
                  numberOfLines={1}
                  className="mt-0.5 font-mono text-[11px] text-muted-foreground"
                >
                  No. Pelanggan: {sambunganAktif.nolg} · Gol.{" "}
                  {sambunganAktif.golonganKode}
                </Text>
              </View>
            </View>

            <View className="flex-row items-center gap-1.5 pl-2">
              <View className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5">
                <Text className="text-[9.5px] font-bold text-emerald-700 dark:text-emerald-400">
                  {sambunganAktif.status}
                </Text>
              </View>
              <Icon
                as={ChevronDown}
                size={15}
                className="text-muted-foreground"
              />
            </View>
          </Pressable>
        </DialogTrigger>

        <DialogContent className="w-[92%] max-w-md rounded-2xl border border-border bg-card p-4">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground">
              Pilih Sambungan Air Pelanggan
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Ganti nomor langganan aktif untuk melihat rincian tagihan, lapor
              angka meter, atau membuat pengaduan.
            </DialogDescription>
          </DialogHeader>

          <Separator className="my-1" />

          <View className="gap-2">
            {daftarSambungan.map((item) => {
              const selected = item.nolg === sambunganAktif.nolg;
              return (
                <Pressable
                  key={item.nolg}
                  onPress={() => {
                    setActiveNolg(item.nolg);
                    setSambunganDialogOpen(false);
                  }}
                  className={cn(
                    "flex-row items-center justify-between rounded-xl border p-3",
                    selected
                      ? "border-brand bg-brand/8 dark:border-brand-sky dark:bg-brand-sky/12"
                      : "border-border bg-background/70 active:bg-muted/60"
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
                    <Text className="mt-0.5 text-xs text-foreground/90">
                      {item.nama}
                    </Text>
                    <Text className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                      NOLG: {item.nolg}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="mt-0.5 text-[11px] text-muted-foreground"
                    >
                      {item.alamat}
                    </Text>
                  </View>

                  {selected ? (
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
        </DialogContent>
      </Dialog>
    </View>
  );
}
