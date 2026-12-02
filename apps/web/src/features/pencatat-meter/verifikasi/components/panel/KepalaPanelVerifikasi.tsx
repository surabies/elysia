import { ChevronUp } from "lucide-react";
import { StatusDot } from "@cater/ui";
import { cn } from "@/lib/utils";

export function KepalaPanelVerifikasi({
  konteks,
  label,
  judul,
  deskripsi,
  terbuka,
  onToggle,
}: {
  konteks: string;
  label: string;
  judul: string;
  deskripsi: string;
  terbuka: boolean;
  onToggle: () => void;
}) {
  if (!terbuka) return null;

  return (
    <header className="group/header relative flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="text-[15px] font-semibold tracking-tight text-foreground">
          {judul}
        </h1>
        <span className="hidden sm:inline text-muted-foreground/35">·</span>
        <p className="truncate text-[12px] text-muted-foreground">
          {deskripsi}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden md:inline-flex items-center gap-2 rounded-full border border-(--reui-card-border) bg-(--reui-card-bg)/80 px-2.5 py-0.5 text-[11px]">
          <StatusDot state="ready" size="sm" showPulse />
          <span className="font-mono font-semibold tracking-wider text-foreground uppercase">
            PDAM Tirtawening
          </span>
          <span className="text-muted-foreground/40">•</span>
          <span className="font-mono text-muted-foreground">{konteks}</span>
        </div>

        <span className="hidden lg:inline-flex items-center gap-1.5 rounded-full border border-(--reui-card-border) bg-muted/45 px-2.5 py-0.5 text-[11px] text-muted-foreground">
          <span className="font-mono font-medium uppercase text-foreground/85">
            {label}
          </span>
          <span className="text-muted-foreground/40">·</span>
          <span>Verifikasi Pembacaan</span>
        </span>

        <button
          type="button"
          aria-label="Sembunyikan panel judul"
          title="Sembunyikan panel judul"
          onClick={onToggle}
          className={cn(
            "inline-flex size-6 items-center justify-center rounded-full border border-(--reui-card-border) bg-(--reui-card-bg)/80 text-muted-foreground transition-colors cursor-pointer",
            "hover:bg-muted hover:text-foreground",
          )}
        >
          <ChevronUp className="size-3.5" />
        </button>
      </div>
    </header>
  );
}
