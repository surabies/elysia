import { BroadcastFormPage } from '@/components/broadcast/BroadcastFormPage'

export const metadata = {
  title: 'Tambah Siaran & Iklan Baru | Tirtawening',
}

export default async function TambahBroadcastPage({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string | string[] }>
}) {
  const { kategori } = await searchParams
  const kategoriAwal = Array.isArray(kategori) ? kategori[0] : kategori
  return <BroadcastFormPage kategoriAwal={kategoriAwal} />
}
