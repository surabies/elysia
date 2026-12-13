import * as React from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import {
  ArrowUpRight,
  CalendarClock,
  Camera,
  CheckCircle2,
  Droplets,
  Radio,
  ReceiptText,
  ShieldAlert,
} from "lucide-react-native";
import {
  HomeHeader,
  ScreenContainer,
  SectionHeader,
} from "@/components/layout";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  Icon,
  Progress,
  Separator,
  Text,
} from "@/components/ui";
import {
  KONTAK_RESMI,
  PANDUAN_RINGKAS,
  QUICK_SERVICES,
} from "@/config/navigation";
import { cn } from "@/lib/utils";
import {
  formatRupiah,
  usePelangganStore,
} from "@/stores/use-pelanggan-store";

export default function BerandaPelangganScreen() {
  const router = useRouter();
  const daftarSambungan = usePelangganStore((s) => s.daftarSambungan);
  const activeNolg = usePelangganStore((s) => s.activeNolg);

  const sambungan = React.useMemo(
    () =>
      daftarSambungan.find((item) => item.nolg === activeNolg) ??
      daftarSambungan[0]!,
    [daftarSambungan, activeNolg]
  );

  const kuotaBlokPersen = Math.min(
    100,
    Math.round((sambungan.pemakaianM3 / 30) * 100)
  );
  const isLunas = sambungan.statusBayar === "LUNAS";

  return (
    <ScreenContainer header={<HomeHeader />}>
      {/* 1. Strip Siaran Operasional Ringkas */}
      <Pressable
        onPress={() => router.push("/(tabs)/pengaduan")}
        className="flex-row items-center justify-between gap-2.5 rounded-2xl border border-border bg-card px-3.5 py-2.5 active:bg-muted/50"
      >
        <View className="flex-1 flex-row items-center gap-2.5">
          <View className="h-7 w-7 items-center justify-center rounded-lg border border-brand/25 bg-brand/10 dark:border-brand-sky/30 dark:bg-brand-sky/15">
            <Icon
              as={Radio}
              size={14}
              className="text-brand dark:text-brand-sky"
            />
          </View>
          <View className="flex-1">
            <Text className="text-[11px] font-bold text-foreground">
              Siaran Jaringan Pipa · Siaga TRC 24 Jam
            </Text>
            <Text
              numberOfLines={1}
              className="text-[11px] text-muted-foreground"
            >
              Tekanan distribusi utama normal · Call Center{" "}
              {KONTAK_RESMI.callCenter}
            </Text>
          </View>
        </View>
        <Icon as={ArrowUpRight} size={15} className="text-muted-foreground" />
      </Pressable>

      {/* 2. Kartu Utama Rekening & Pemakaian Air Bulan Berjalan */}
      <Card className="overflow-hidden rounded-2xl border border-border bg-card py-0 shadow-none">
        <CardHeader className="px-4 pt-4 pb-3">
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-1.5">
              <Text className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                Rekening {sambungan.periodeLabel}
              </Text>
            </View>
            <View
              className={cn(
                "flex-row items-center gap-1 rounded-full border px-2.5 py-0.5",
                isLunas
                  ? "border-emerald-500/30 bg-emerald-500/10"
                  : "border-amber-500/35 bg-amber-500/10"
              )}
            >
              <View
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  isLunas ? "bg-emerald-500" : "bg-amber-500"
                )}
              />
              <Text
                className={cn(
                  "text-[10.5px] font-bold",
                  isLunas
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-amber-700 dark:text-amber-400"
                )}
              >
                {isLunas ? "Lunas Terverifikasi" : "Menunggu Pembayaran"}
              </Text>
            </View>
          </View>

          <View className="mt-1.5 flex-row items-baseline justify-between">
            <Text className="font-mono text-3xl font-extrabold tracking-tight text-foreground">
              {formatRupiah(sambungan.tagihanBulanIni)}
            </Text>
            <View className="flex-row items-center gap-1">
              <Icon
                as={CalendarClock}
                size={12}
                className="text-muted-foreground"
              />
              <Text className="text-[11px] text-muted-foreground">
                Jatuh tempo {sambungan.jatuhTempo}
              </Text>
            </View>
          </View>
        </CardHeader>

        <CardContent className="px-4 pb-3.5">
          {/* Panel Telemetri Stand & Kubikasi */}
          <View className="rounded-xl border border-border bg-background/80 p-3">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-1.5">
                <Icon
                  as={Droplets}
                  size={14}
                  className="text-brand dark:text-brand-sky"
                />
                <Text className="text-xs font-semibold text-foreground">
                  Volume Pemakaian Air
                </Text>
              </View>
              <Text className="font-mono text-xs font-bold text-foreground">
                {sambungan.pemakaianM3} m³
              </Text>
            </View>

            <Progress value={kuotaBlokPersen} className="mt-2.5 h-2" />

            <View className="mt-2 flex-row items-center justify-between">
              <Text className="font-mono text-[11px] text-muted-foreground">
                Stand: {sambungan.standAwal} → {sambungan.standAkhir} m³
              </Text>
              <Text className="text-[11px] text-muted-foreground">
                {sambungan.pemakaianM3 <= 20
                  ? "Blok II · Pemakaian Wajar"
                  : "Blok III · Di Atas Rata-Rata"}
              </Text>
            </View>
          </View>
        </CardContent>

        <Separator />

        <CardFooter className="flex-row gap-2.5 px-4 py-3">
          <Button
            className="flex-1 rounded-xl"
            onPress={() => router.push("/(tabs)/tagihan")}
          >
            <Icon
              as={ReceiptText}
              size={15}
              className="text-primary-foreground"
            />
            <Text className="text-xs font-semibold">Rincian Tagihan</Text>
          </Button>

          <Button
            variant="outline"
            className="flex-1 rounded-xl"
            onPress={() => router.push("/(tabs)/lapor-meter")}
          >
            <Icon
              as={sambungan.laporMandiriTerkirim ? CheckCircle2 : Camera}
              size={15}
              className="text-foreground"
            />
            <Text className="text-xs font-semibold">
              {sambungan.laporMandiriTerkirim
                ? "Stand Terkirim"
                : "Lapor Meter"}
            </Text>
          </Button>
        </CardFooter>
      </Card>

      {/* 3. Kisi Layanan Mandiri Pelanggan */}
      <View className="gap-3">
        <SectionHeader
          title="Layanan Mandiri"
          subtitle="Akses cepat fitur utama pelanggan PERUMDA Tirtawening"
          actionLabel="Semua Layanan"
          onActionPress={() => router.push("/(tabs)/akun")}
        />

        <View className="flex-row flex-wrap justify-between gap-y-2.5">
          {QUICK_SERVICES.map((service) => (
            <Pressable
              key={service.id}
              onPress={() => router.push(service.route)}
              className="w-[48.5%] justify-between rounded-2xl border border-border bg-card p-3.5 active:bg-muted/50"
            >
              <View className="flex-row items-start justify-between gap-2">
                <View className="h-9 w-9 items-center justify-center rounded-xl border border-border bg-muted/60">
                  <Icon
                    as={service.icon}
                    size={17}
                    className="text-foreground"
                  />
                </View>
                {service.badge ? (
                  <Badge variant="secondary" className="px-1.5 py-0.5">
                    <Text className="font-mono text-[9.5px] font-semibold">
                      {service.badge}
                    </Text>
                  </Badge>
                ) : null}
              </View>

              <View className="mt-3">
                <Text className="text-xs font-bold tracking-tight text-foreground">
                  {service.title}
                </Text>
                <Text
                  numberOfLines={1}
                  className="mt-0.5 text-[11px] text-muted-foreground"
                >
                  {service.subtitle}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      </View>

      {/* 4. Panduan Resmi Pelanggan (React Native Reusables Accordion) */}
      <View className="gap-2.5">
        <SectionHeader
          title="Informasi & Panduan Resmi"
          subtitle="Ketentuan penting pencatatan mandiri & pembayaran"
        />

        <Card className="rounded-2xl border border-border bg-card px-4 py-1 shadow-none">
          <Accordion type="single" collapsible defaultValue="nolg">
            {PANDUAN_RINGKAS.map((item, idx) => (
              <AccordionItem
                key={item.id}
                value={item.id}
                className={cn(
                  idx === PANDUAN_RINGKAS.length - 1 && "border-b-0"
                )}
              >
                <AccordionTrigger className="py-3">
                  <View className="flex-1 flex-row items-center gap-2.5 pr-2">
                    <View className="h-6 w-6 items-center justify-center rounded-lg border border-border bg-muted/60">
                      <Icon
                        as={item.icon}
                        size={13}
                        className="text-foreground"
                      />
                    </View>
                    <Text className="flex-1 text-xs font-semibold text-foreground">
                      {item.title}
                    </Text>
                  </View>
                </AccordionTrigger>
                <AccordionContent className="pb-3 pl-8.5">
                  <Text className="text-xs leading-5 text-muted-foreground">
                    {item.detail}
                  </Text>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Card>
      </View>

      {/* 5. Kartu Siaga Darurat Pipa Bocor */}
      <View className="flex-row items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5">
        <View className="flex-1 flex-row items-center gap-3">
          <View className="h-9 w-9 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10">
            <Icon
              as={ShieldAlert}
              size={17}
              className="text-amber-700 dark:text-amber-400"
            />
          </View>
          <View className="flex-1">
            <Text className="text-xs font-bold text-foreground">
              Temukan Pipa Bocor di Jalan?
            </Text>
            <Text className="mt-0.5 text-[11px] text-muted-foreground">
              Kirim titik lokasi ke Tim Reaksi Cepat 24 jam
            </Text>
          </View>
        </View>
        <Button
          size="sm"
          variant="outline"
          className="rounded-xl"
          onPress={() => router.push("/(tabs)/pengaduan")}
        >
          <Text className="text-xs font-semibold">Lapor TRC</Text>
        </Button>
      </View>
    </ScreenContainer>
  );
}
