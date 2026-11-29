export interface PbpkChangeInput {
  nolg: string;
  standAwal?: number;
  standAkhir?: number;
  ruteKode?: string;
  noUrutRute?: number;
}

export function validatePbpkChangeItems(items: readonly PbpkChangeInput[]) {
  if (items.length === 0) {
    throw new Error('Tidak ada perubahan PBPK yang dikirim.');
  }

  const seenNolg = new Set<string>();
  const seenAssignments = new Set<string>();

  for (const item of items) {
    const cleanNolg = item.nolg.trim();
    if (!cleanNolg) {
      throw new Error('Nomor pelanggan PBPK tidak boleh kosong.');
    }
    if (seenNolg.has(cleanNolg)) {
      throw new Error(`Pelanggan ${cleanNolg} dikirim lebih dari satu kali.`);
    }
    seenNolg.add(cleanNolg);

    const hasStandAwal = item.standAwal !== undefined;
    const hasStandAkhir = item.standAkhir !== undefined;
    const hasRute = item.ruteKode !== undefined;
    const hasUrutan = item.noUrutRute !== undefined;
    if (hasStandAwal !== hasStandAkhir) {
      throw new Error(`Stand awal dan akhir pelanggan ${cleanNolg} harus dikirim berpasangan.`);
    }
    if (hasRute !== hasUrutan) {
      throw new Error(`Rute dan nomor urut pelanggan ${cleanNolg} harus dikirim berpasangan.`);
    }
    if (!hasStandAwal && !hasRute) {
      throw new Error(`Tidak ada perubahan stand atau rute untuk pelanggan ${cleanNolg}.`);
    }

    if (hasStandAwal) {
      const standAwal = item.standAwal;
      const standAkhir = item.standAkhir;
      if (
        typeof standAwal !== 'number' ||
        !Number.isFinite(standAwal) ||
        typeof standAkhir !== 'number' ||
        !Number.isFinite(standAkhir) ||
        standAwal < 0
      ) {
        throw new Error(`Stand pelanggan ${cleanNolg} tidak valid.`);
      }
      if (standAkhir < standAwal) {
        throw new Error(
          `Stand akhir (${standAkhir}) pada pelanggan ${cleanNolg} tidak boleh lebih kecil dari stand awal (${standAwal}).`
        );
      }
    }

    if (hasRute) {
      const ruteKode = item.ruteKode?.trim();
      const noUrutRute = item.noUrutRute;
      if (!ruteKode) {
        throw new Error(`Rute pelanggan ${cleanNolg} harus dipilih.`);
      }
      if (
        !Number.isInteger(noUrutRute) ||
        (noUrutRute ?? 0) < 1
      ) {
        throw new Error(`Nomor urut rute pelanggan ${cleanNolg} harus bilangan bulat positif.`);
      }

      const assignmentKey = `${ruteKode}:${noUrutRute}`;
      if (seenAssignments.has(assignmentKey)) {
        throw new Error(
          `Rute ${ruteKode} memiliki nomor urut ${noUrutRute} lebih dari satu kali dalam perubahan ini.`
        );
      }
      seenAssignments.add(assignmentKey);
    }
  }
}
