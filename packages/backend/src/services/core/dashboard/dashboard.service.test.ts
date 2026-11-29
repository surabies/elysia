import { describe, expect, it } from 'bun:test';
import { mapAvailablePeriodRows } from './dashboard.service';

describe('mapAvailablePeriodRows', () => {
  it('keeps an initialized active period available before readings exist', () => {
    const [period] = mapAvailablePeriodRows(
      [
        {
          thbl: '202612',
          total_cater: 0,
          total_drd: 0,
          total_dpm: 22534,
          is_active_period: true,
        },
      ],
      '202611',
    );

    expect(period).toMatchObject({
      thbl: '202612',
      isActivePeriod: true,
      isCurrentMonth: false,
      hasData: true,
      totalCater: 0,
      totalDrd: 0,
    });
  });

  it('adds the calendar month when no records exist for it', () => {
    const periods = mapAvailablePeriodRows([], '202611');

    expect(periods).toEqual([
      expect.objectContaining({
        thbl: '202611',
        isCurrentMonth: true,
        isActivePeriod: false,
        hasData: false,
      }),
    ]);
  });
});
