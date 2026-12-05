import { it, expect } from 'bun:test';
import { drdService } from '../packages/backend/src/services/core/dashboard/drd.service';
it('filter kondisi konsisten semua periode', async () => {
  const base = await drdService.getPageData({ tab: 'tagihan', pageSize: '50' } as never);
  for (const p of base.periodes) {
    const g = async (kondisi?: string) => (await drdService.getPageData({ thbl: p, tab: 'tagihan', pageSize: '50', kondisi } as never)).total;
    const [all, normal, nol, taa] = [await g(), await g('NORMAL'), await g('NOL_PAKAI'), await g('TAA')];
    console.log(p, { all, normal, nol, taa });
    expect(normal).toBeLessThanOrEqual(all);
    expect(normal + nol).toBeLessThanOrEqual(all + taa);
    expect(normal + Math.max(0, nol - taa)).toBeLessThanOrEqual(all);
    expect(normal + nol + taa).toBeGreaterThanOrEqual(all);
  }
}, 60000);
