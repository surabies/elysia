import { applyWilayahSelection, resolveScopedWilayahList } from "@cater/backend/lib/auth/wilayah-scope"
import { PageContainer } from "@/components/layout/index"
import { auth } from "@/lib/auth/index"
import { PetaClientWrapper } from "./components/PetaClientWrapper"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import {
  batasKecamatanFC,
  batasKelurahanFC,
  ringkasanKoordinatPelanggan,
  ruteFC,
  pipaJaringanFC,
  sumberAirFC,
  statistikPipaJaringan,
  statistikStatusPelanggan,
  titikEksPelangganFC,
  titikPengaduanFC,
  titikPelangganFC,
  titikPotensiFC,
  daftarKebocoranAktifPeta,
  ringkasanAsetPeta,
  ringkasanLaporanPeta,
} from "@/server/services/geo/peta-wilayah.service"

export async function PetaWilayahView() {
  const [session, cookieStore] = await Promise.all([auth(), cookies()])
  if (!session?.user) redirect("/login")

  const scope = applyWilayahSelection(
    session.user.wilayahScope,
    cookieStore.get("cater_pw")?.value,
  )
  const scopeOptions = { scope }
  const effectivePws = resolveScopedWilayahList(
    scope,
    undefined,
    "geo.peta-wilayah.page",
  )
  const surveyCoverageNotice =
    "Data survei pelanggan potensial dan eks-pelanggan ditampilkan hanya jika pemetaan wilayahnya tersedia pada master; scope saat ini belum memiliki pemerataan sumber."
  const assetScopeAvailable = effectivePws === null
  const assetCoverageNotice = assetScopeAvailable
    ? "Data pipa dan sumber air ditampilkan untuk seluruh cakupan. Master aset belum memiliki pemetaan wilayah pelayanan yang tervalidasi."
    : `Data pipa dan sumber air belum dipetakan per wilayah; layer aset disembunyikan untuk ${effectivePws.join(", ") || "scope kosong"} agar tidak menampilkan data lintas-PW.`

  const [
    kelurahan,
    kecamatan,
    rute,
    pipa,
    sumberAir,
    statistikPipa,
    statistikStatus,
    pelanggan,
    statistikPelanggan,
    potensi,
    eksPelanggan,
    pengaduan,
    daftarKebocoran,
    ringkasan,
    aset,
  ] = await Promise.all([
    batasKelurahanFC(scopeOptions),
    batasKecamatanFC(scopeOptions),
    ruteFC(scopeOptions),
    assetScopeAvailable
      ? pipaJaringanFC()
      : Promise.resolve({ type: "FeatureCollection" as const, features: [] }),
    assetScopeAvailable
      ? sumberAirFC()
      : Promise.resolve({ type: "FeatureCollection" as const, features: [] }),
    assetScopeAvailable
      ? statistikPipaJaringan()
      : Promise.resolve({
          totalSegmen: 0,
          totalPanjangKm: 0,
          panjangPerMaterial: [],
          panjangPerFungsi: [],
          totalSumberAir: 0,
        }),
    statistikStatusPelanggan(scopeOptions),
    titikPelangganFC(25000, scopeOptions),
    ringkasanKoordinatPelanggan(scopeOptions),
    titikPotensiFC(scopeOptions),
    titikEksPelangganFC(scopeOptions),
    titikPengaduanFC(scopeOptions),
    daftarKebocoranAktifPeta(scopeOptions),
    ringkasanLaporanPeta(scopeOptions),
    ringkasanAsetPeta(scopeOptions),
  ])

  return (
    <PageContainer
      penuh
      tanpaHeader
      className="flex h-[calc(100dvh-3.5rem)] min-h-0 flex-1 flex-col overflow-hidden p-0"
    >
      <PetaClientWrapper
        kelurahan={kelurahan}
        kecamatan={kecamatan}
        rute={rute}
        pipa={pipa}
        sumberAir={sumberAir}
        statistikPipa={statistikPipa}
        statistikStatus={statistikStatus}
        pelanggan={pelanggan}
        statistikPelanggan={statistikPelanggan}
        potensi={potensi}
        eksPelanggan={eksPelanggan}
        pengaduan={pengaduan}
        daftarKebocoran={daftarKebocoran}
        ringkasan={ringkasan}
        aset={aset}
        surveyCoverageNotice={surveyCoverageNotice}
        assetCoverageNotice={assetCoverageNotice}
        assetScopeAvailable={assetScopeAvailable}
      />
    </PageContainer>
  )
}
