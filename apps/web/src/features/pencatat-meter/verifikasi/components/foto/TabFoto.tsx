"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { FotoBukti, FotoKosong, FotoZoom } from "./FotoBukti";

export interface ItemTabFoto {
  kunci: string;
  label: string;
  url: string | null | undefined;
  keteranganKosong?: string;
}

export function TabFoto({
  item,
  varian,
}: {
  item: ItemTabFoto[];
  varian: "panel" | "zoom";
}) {
  const awal = (item.find((t) => t.url) ?? item[0])?.kunci;

  return (
    <Tabs
      defaultValue={awal}
      className={cn(
        "w-full min-w-0 gap-2",
        varian === "zoom" &&
          "h-full flex-1 min-h-0 flex flex-col overflow-hidden",
      )}
    >
      <TabsList
        className="grid h-9 w-full shrink-0 items-center gap-0.5 rounded-full bg-(--shell-pill) p-0.5"
        style={{
          gridTemplateColumns: `repeat(${item.length}, minmax(0, 1fr))`,
        }}
      >
        {item.map((t) => (
          <TabsTrigger
            key={t.kunci}
            value={t.kunci}
            className="min-w-0 h-8 rounded-full py-0 px-2.5 text-xs font-medium text-(--shell-ink-soft) transition-colors hover:text-(--shell-ink) data-[state=active]:bg-white data-[state=active]:text-(--shell-ink) data-[state=active]:shadow-2xs dark:data-[state=active]:bg-white/15"
            title={t.label}
          >
            <span className="truncate leading-none">{t.label}</span>
            {!t.url && (
              <span className="shrink-0 text-muted-foreground/60 leading-none">
                ·
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
      {item.map((t) => (
        <TabsContent
          key={t.kunci}
          value={t.kunci}
          className={cn(
            "w-full min-w-0 mt-0",
            varian === "zoom" &&
              "h-full flex-1 min-h-0 flex flex-col overflow-hidden",
          )}
        >
          {varian === "panel" ? (
            <FotoBukti
              url={t.url}
              label={t.label}
              keterangan={t.keteranganKosong}
            />
          ) : t.url ? (
            <FotoZoom url={t.url} label={t.label} />
          ) : (
            <FotoKosong
              label={t.label}
              keterangan={t.keteranganKosong}
              penuh={varian === "zoom"}
            />
          )}
        </TabsContent>
      ))}
    </Tabs>
  );
}
