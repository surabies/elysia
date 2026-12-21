'use client';

import * as React from 'react';
import { AlertCircle, CheckCircle2, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PageContainer } from '@/components/layout/page/PageContainer';
import { CloudinaryImageUploader } from '@/components/broadcast/CloudinaryImageUploader';
import { SettingLandingHeader } from './SettingLandingHeader';
import type {
  ImageAsset,
  LandingImageOverrides,
  LandingSectionsCMS,
} from '@/types/home';

interface ApiResponse {
  success?: boolean;
  data?: unknown;
  error?: string;
}

function isLandingSectionsCMS(value: unknown): value is LandingSectionsCMS {
  if (!value || typeof value !== 'object') return false;
  const cms = value as Partial<LandingSectionsCMS>;
  return (
    !!cms.benefits &&
    Array.isArray(cms.benefits.items) &&
    Array.isArray(cms.features)
  );
}

function imageOverride(
  src: string,
  publicId: string | undefined,
  fallbackAlt: string
): ImageAsset | undefined {
  if (!src.trim()) return undefined;
  if (!publicId?.trim()) {
    throw new Error('ID gambar Cloudinary tidak tersedia. Unggah ulang gambar tersebut.');
  }
  return {
    src: src.trim(),
    alt: fallbackAlt,
    publicId: publicId.trim(),
  };
}

export function LandingImagesSettingsView() {
  const [cms, setCms] = React.useState<LandingSectionsCMS | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [uploadCount, setUploadCount] = React.useState(0);
  const [isDirty, setIsDirty] = React.useState(false);

  React.useEffect(() => {
    let active = true;

    async function loadContent() {
      try {
        const response = await fetch('/api/broadcast/landing-sections/images', {
          cache: 'no-store',
        });
        const payload = (await response.json()) as ApiResponse;
        if (
          !response.ok ||
          payload.success !== true ||
          !isLandingSectionsCMS(payload.data)
        ) {
          throw new Error(
            payload.error || `Konten landing gagal dimuat (HTTP ${response.status}).`
          );
        }
        if (active) {
          setCms(payload.data);
          setLoadError(null);
        }
      } catch (error) {
        if (!active) return;
        const message =
          error instanceof Error ? error.message : 'Konten landing gagal dimuat.';
        setLoadError(message);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadContent();
    return () => {
      active = false;
    };
  }, []);

  const updateBenefitImage = React.useCallback(
    (id: string, value: ImageAsset | undefined) => {
      setCms((current) =>
        current
          ? {
              ...current,
              benefits: {
                ...current.benefits,
                items: current.benefits.items.map((item) =>
                  item.id === id ? { ...item, imageOverride: value } : item
                ),
              },
            }
          : current
      );
      setIsDirty(true);
    },
    []
  );

  const updateFeatureImage = React.useCallback(
    (id: string, value: ImageAsset | undefined) => {
      setCms((current) =>
        current
          ? {
              ...current,
              features: current.features.map((section) =>
                section.id === id
                  ? { ...section, imageOverride: value }
                  : section
              ),
            }
          : current
      );
      setIsDirty(true);
    },
    []
  );

  const handleUploadingChange = React.useCallback((uploading: boolean) => {
    setUploadCount((count) => Math.max(0, count + (uploading ? 1 : -1)));
  }, []);

  const saveImages = async () => {
    if (!cms || isLoading || loadError || isSaving || uploadCount > 0) return;

    setIsSaving(true);
    try {
      const updates: LandingImageOverrides = {
        benefits: Object.fromEntries(
          cms.benefits.items.map((item) => [
            item.id,
            item.imageOverride ?? null,
          ])
        ),
        features: Object.fromEntries(
          cms.features.map((section) => [
            section.id,
            section.imageOverride ?? null,
          ])
        ),
      };
      const response = await fetch('/api/broadcast/landing-sections/images', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      const payload = (await response.json()) as ApiResponse;
      if (
        !response.ok ||
        payload.success !== true ||
        !isLandingSectionsCMS(payload.data)
      ) {
        throw new Error(
          payload.error || `Gambar landing gagal disimpan (HTTP ${response.status}).`
        );
      }

      setCms(payload.data);
      setIsDirty(false);
      try {
        localStorage.setItem('elysia_landing_cms', JSON.stringify(payload.data));
      } catch (error) {
        console.warn('[LANDING_IMAGES_CACHE_WRITE]', error);
      }
      window.dispatchEvent(new Event('elysia:landing-cms-updated'));
      toast.success('Gambar landing berhasil disimpan.');
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gambar landing gagal disimpan.';
      console.error('[LANDING_IMAGES_SAVE]', error);
      toast.error('Gagal menyimpan gambar landing', { description: message });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <PageContainer>
      <div className="space-y-6">
        <SettingLandingHeader
          title="Gambar Konten Landing Page"
          description="Pengaturan internal untuk mengubah gambar pada section yang sudah tampil di landing page publik. Halaman atau section baru tidak dibuat dari sini."
          badge="CMS Gambar Landing"
        />

        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm text-muted-foreground">
          Unggahan di sini hanya mengganti media visual pada section landing
          publik yang judulnya sama; teks dan tombol section tidak berubah.
          Gambar bawaan tetap tampil sebelum gambar kustom disimpan. Untuk
          Pelaporan Stand Meter dan Pengaduan, mockup publik tetap tampil jika
          belum ada gambar pengganti.
        </div>

        {isLoading && (
          <p role="status" className="text-sm text-muted-foreground">
            Memuat pengaturan gambar landing...
          </p>
        )}

        {loadError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/5 p-4 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-medium">Data CMS gagal dimuat.</p>
              <p>{loadError} Simpan dinonaktifkan agar data bawaan tidak menimpa data tersimpan.</p>
            </div>
          </div>
        )}

        {cms && !loadError && (
          <>
            <section className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  {cms.benefits.title}
                </h2>
                <p className="text-sm text-muted-foreground">
                  Atur setiap gambar pada carousel manfaat secara terpisah.
                </p>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {cms.benefits.items.map((item) => {
                  const fallbackSrc = item.image?.src ?? '';
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border bg-card p-4"
                    >
                      <h3 className="mb-3 text-sm font-medium">{item.title}</h3>
                      <CloudinaryImageUploader
                        label="Gambar kartu manfaat"
                        keterangan="Menghapus gambar kustom akan mengembalikan gambar bawaan."
                        value={item.imageOverride?.src ?? fallbackSrc}
                        publicId={item.imageOverride?.publicId}
                        modul="landing"
                        jenis="konten"
                        identifier={`benefit-${item.id}`}
                        allowManualUrl={false}
                        disabled={isSaving}
                        onUploadingChange={handleUploadingChange}
                        onChange={(src, publicId) => {
                          try {
                            updateBenefitImage(
                              item.id,
                              src === fallbackSrc
                                ? undefined
                                : imageOverride(src, publicId, item.title)
                            );
                          } catch (error) {
                            toast.error(
                              error instanceof Error
                                ? error.message
                                : 'Gambar tidak valid.'
                            );
                          }
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Media Section Landing Publik
                </h2>
                <p className="text-sm text-muted-foreground">
                  Pilih gambar untuk mengganti media visual pada section publik
                  yang sudah ada. Konten section tidak diduplikasi.
                </p>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {cms.features.map((section) => {
                  const fallbackSrc =
                    section.media.type === 'image' ? section.media.src : '';
                  return (
                    <div
                      key={section.id}
                      className="rounded-xl border border-border bg-card p-4"
                    >
                      <h3 className="mb-1 text-sm font-medium">{section.title}</h3>
                      <p className="mb-3 text-xs text-muted-foreground">
                        {fallbackSrc
                          ? 'Gambar lokal bawaan digunakan selama belum ada gambar kustom.'
                          : 'Mockup interaktif bawaan tetap tampil selama belum ada gambar kustom.'}
                      </p>
                      <CloudinaryImageUploader
                        label={
                          fallbackSrc
                            ? 'Gambar pengganti (opsional)'
                            : 'Gambar pengganti mockup (opsional)'
                        }
                        keterangan={
                          fallbackSrc
                            ? 'Hapus gambar kustom untuk kembali ke gambar bawaan landing.'
                            : 'Tanpa gambar kustom, mockup interaktif di landing publik tetap tampil.'
                        }
                        value={section.imageOverride?.src ?? fallbackSrc}
                        publicId={section.imageOverride?.publicId}
                        modul="landing"
                        jenis="konten"
                        identifier={`feature-${section.id}`}
                        allowManualUrl={false}
                        disabled={isSaving}
                        onUploadingChange={handleUploadingChange}
                        onChange={(src, publicId) => {
                          try {
                            updateFeatureImage(
                              section.id,
                              src === fallbackSrc
                                ? undefined
                                : imageOverride(src, publicId, section.title)
                            );
                          } catch (error) {
                            toast.error(
                              error instanceof Error
                                ? error.message
                                : 'Gambar tidak valid.'
                            );
                          }
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {isDirty ? (
              <>
                <AlertCircle className="size-4 text-amber-600" />
                Perubahan belum disimpan.
              </>
            ) : cms && !loadError ? (
              <>
                <CheckCircle2 className="size-4 text-emerald-600" />
                Data tersimpan.
              </>
            ) : null}
          </div>
          <Button
            type="button"
            onClick={() => void saveImages()}
            disabled={
              !cms ||
              !!loadError ||
              isLoading ||
              isSaving ||
              !isDirty ||
              uploadCount > 0
            }
          >
            {isSaving || uploadCount > 0 ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            {uploadCount > 0
              ? 'Menunggu upload selesai...'
              : isSaving
                ? 'Menyimpan...'
                : 'Simpan Gambar'}
          </Button>
        </div>
      </div>
    </PageContainer>
  );
}
