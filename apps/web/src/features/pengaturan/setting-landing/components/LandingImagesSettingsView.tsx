'use client';

import * as React from 'react';
import { AlertCircle, Loader2, Save } from 'lucide-react';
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

  const canSave =
    !!cms &&
    !loadError &&
    !isLoading &&
    !isSaving &&
    isDirty &&
    uploadCount === 0;

  return (
    <PageContainer>
      <div className="space-y-6">
        <SettingLandingHeader
          title="Gambar Landing Page"
          description="Kelola media visual untuk empat fitur yang sudah tampil pada landing page publik."
          badge="CMS Gambar Landing"
          extraAction={
            <Button
              type="button"
              onClick={() => void saveImages()}
              disabled={!canSave}
              className="cursor-pointer gap-1.5 text-xs bg-foreground text-background hover:bg-foreground/90 font-medium"
            >
              {isSaving || uploadCount > 0 ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Save className="size-3.5" />
              )}
              {uploadCount > 0
                ? 'Menunggu upload selesai...'
                : isSaving
                  ? 'Menyimpan...'
                  : 'Simpan Perubahan'}
            </Button>
          }
        />

        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm text-muted-foreground">
          Setiap kartu di bawah mewakili satu fitur di landing publik. Upload
          mengirim file ke Cloudinary; klik <strong>Simpan Perubahan</strong>{' '}
          untuk menyimpan gambar terpilih ke pengaturan landing. Jika gambar
          kustom belum dipilih, gambar atau mockup bawaan tetap digunakan.
        </div>

        {isDirty && !loadError && (
          <p role="status" className="text-xs text-amber-700 dark:text-amber-400">
            Ada perubahan gambar yang belum disimpan.
          </p>
        )}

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
          <div className="grid items-stretch gap-4 md:grid-cols-2">
            <section className="space-y-4 rounded-xl border border-border bg-card p-5">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  1. {cms.benefits.title}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Carousel ini berisi {cms.benefits.items.length} gambar. Atur
                  tiap slide di dalam kartu fitur yang sama.
                </p>
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                {cms.benefits.items.map((item, index) => {
                  const fallbackSrc = item.image?.src ?? '';
                  return (
                    <div
                      key={item.id}
                      className="min-w-0 space-y-2 rounded-lg border border-border/70 bg-muted/10 p-3"
                    >
                      <h3 className="text-xs font-semibold text-foreground">
                        Gambar {index + 1}
                      </h3>
                      <p className="line-clamp-2 min-h-8 text-xs text-muted-foreground">
                        {item.title}
                      </p>
                      <CloudinaryImageUploader
                        label={`Gambar slide ${index + 1}`}
                        keterangan="Gambar bawaan tetap tampil sampai gambar kustom disimpan."
                        value={item.imageOverride?.src ?? fallbackSrc}
                        publicId={item.imageOverride?.publicId}
                        modul="landing"
                        jenis="konten"
                        identifier={`benefit-${item.id}`}
                        allowManualUrl={false}
                        compact
                        hideRemove={!item.imageOverride}
                        removeLabel="Kembali ke bawaan"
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

            {cms.features.map((section, index) => {
              const fallbackSrc =
                section.media.type === 'image' ? section.media.src : '';
              return (
                <section
                  key={section.id}
                  className="space-y-4 rounded-xl border border-border bg-card p-5"
                >
                  <div>
                    <h2 className="text-base font-semibold text-foreground">
                      {index + 2}. {section.title}
                    </h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {section.media.type === 'mockup'
                        ? 'Gambar kustom akan menggantikan mockup interaktif pada section publik ini.'
                        : 'Gambar kustom akan menggantikan gambar bawaan pada section publik ini.'}
                    </p>
                  </div>
                  <CloudinaryImageUploader
                    label={
                      section.media.type === 'mockup'
                        ? 'Gambar pengganti mockup'
                        : 'Gambar section'
                    }
                    keterangan="Tanpa gambar kustom, media bawaan landing tetap digunakan."
                    value={section.imageOverride?.src ?? fallbackSrc}
                    publicId={section.imageOverride?.publicId}
                    modul="landing"
                    jenis="konten"
                    identifier={`feature-${section.id}`}
                    allowManualUrl={false}
                    hideRemove={!section.imageOverride}
                    removeLabel="Kembali ke bawaan"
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
                </section>
              );
            })}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
