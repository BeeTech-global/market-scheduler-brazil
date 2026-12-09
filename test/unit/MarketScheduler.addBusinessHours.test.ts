import momentTz from 'moment-timezone';
import BrazilianHolidays from '../../src/BrazilianHolidays';
import MarketScheduler from '../../src/MarketScheduler';

const OPEN = '09:00';
const CLOSE = '17:00';
const TIMEZONE = 'America/Sao_Paulo';

let marketScheduler: MarketScheduler;

const addFourHours = (start: string | Date): string => marketScheduler
  .addBusinessHours(start, 4, OPEN, CLOSE, TIMEZONE);

describe('MarketScheduler.addBusinessHours', () => {
  beforeEach(() => {
    const holidays = new BrazilianHolidays(2026, 2027).getAll();
    marketScheduler = new MarketScheduler('12:00', '19:00', 'YYYY-MM-DD', 'YYYY-MM-DD HH:mm:ss', holidays);
  });

  describe('card scenarios (start sent as UTC ISO with milliseconds)', () => {
    it('1 - same day: Tuesday 10:00 BRT + 4h ends Tuesday 14:00 BRT', () => {
      expect(addFourHours('2026-12-01T13:00:00.120Z')).toBe('2026-12-01T17:00:00.120Z');
    });

    it('2 - pauses at window close: Tuesday 15:00 BRT + 4h ends Wednesday 11:00 BRT', () => {
      expect(addFourHours('2026-12-01T18:00:00.120Z')).toBe('2026-12-02T14:00:00.120Z');
    });

    it('3 - skips weekend: Friday 15:00 BRT + 4h ends Monday 11:00 BRT', () => {
      expect(addFourHours('2026-12-04T18:00:00.120Z')).toBe('2026-12-07T14:00:00.120Z');
    });

    it('4 - skips 20/11 holiday: Thursday 19/11 15:00 BRT + 4h ends Monday 23/11 11:00 BRT', () => {
      expect(addFourHours('2026-11-19T18:00:00.120Z')).toBe('2026-11-23T14:00:00.120Z');
    });

    it('5 - near closing: 16:50 BRT + 4h ends next business day 12:50 BRT', () => {
      expect(addFourHours('2026-12-01T19:50:00.120Z')).toBe('2026-12-02T15:50:00.120Z');
    });
  });

  describe('start normalization', () => {
    it('starts counting at opening when start is before the window', () => {
      expect(addFourHours('2026-12-01T10:30:00.120Z')).toBe('2026-12-01T16:00:00.000Z');
    });

    it('starts counting next business day when start is after the window', () => {
      expect(addFourHours('2026-12-01T23:00:00.120Z')).toBe('2026-12-02T16:00:00.000Z');
    });

    it('starts counting next business day when UTC date is already the next day', () => {
      expect(addFourHours('2026-12-02T02:30:00.120Z')).toBe('2026-12-02T16:00:00.000Z');
    });

    it('starts counting on Monday when start is on a weekend', () => {
      expect(addFourHours('2026-12-05T13:00:00.120Z')).toBe('2026-12-07T16:00:00.000Z');
    });

    it('starts counting next business day when start is exactly at closing', () => {
      expect(addFourHours('2026-12-01T20:00:00.000Z')).toBe('2026-12-02T16:00:00.000Z');
    });

    it('starts counting next business day when start is milliseconds after closing', () => {
      expect(addFourHours('2026-12-01T20:00:00.120Z')).toBe('2026-12-02T16:00:00.000Z');
    });

    it('starts counting after a holiday when start is on a holiday', () => {
      expect(addFourHours('2026-11-20T13:00:00.120Z')).toBe('2026-11-23T16:00:00.000Z');
    });
  });

  describe('boundaries and calendar rules', () => {
    it('ends exactly at closing on the same day', () => {
      expect(addFourHours('2026-12-01T16:00:00.000Z')).toBe('2026-12-01T20:00:00.000Z');
    });

    it('keeps milliseconds when start is one millisecond before closing', () => {
      expect(addFourHours('2026-12-01T19:59:59.999Z')).toBe('2026-12-02T15:59:59.999Z');
    });

    it('spans several business days', () => {
      expect(marketScheduler.addBusinessHours('2026-12-01T13:00:00.120Z', 20, OPEN, CLOSE, TIMEZONE))
        .toBe('2026-12-03T17:00:00.120Z');
    });

    it('supports fractional hours', () => {
      expect(marketScheduler.addBusinessHours('2026-12-01T19:30:00.120Z', 1.5, OPEN, CLOSE, TIMEZONE))
        .toBe('2026-12-02T13:00:00.120Z');
    });

    it('treats Ash Wednesday as a full business day', () => {
      expect(addFourHours('2026-02-18T12:00:00.120Z')).toBe('2026-02-18T16:00:00.120Z');
    });

    it('skips 24/12 and 25/12', () => {
      expect(addFourHours('2026-12-23T18:00:00.120Z')).toBe('2026-12-28T14:00:00.120Z');
    });

    it('skips 31/12 and 01/01', () => {
      expect(addFourHours('2026-12-30T18:00:00.120Z')).toBe('2027-01-04T14:00:00.120Z');
    });
  });

  describe('input formats', () => {
    it('gives the same result for a string with -03:00 offset', () => {
      expect(addFourHours('2026-12-01T15:00:00.120-03:00')).toBe('2026-12-02T14:00:00.120Z');
    });

    it('gives the same result for a Date', () => {
      expect(addFourHours(new Date('2026-12-01T18:00:00.120Z'))).toBe('2026-12-02T14:00:00.120Z');
    });

    it('reads a string without offset as wall time in the given timezone', () => {
      expect(addFourHours('2026-12-01 10:00:00')).toBe('2026-12-01T17:00:00.000Z');
    });
  });

  describe('output timezone', () => {
    it('returns an ISO 8601 string in UTC', () => {
      expect(addFourHours('2026-12-01T13:00:00.120Z')).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    });

    it('returns the expected wall time when converted back to the given timezone', () => {
      const result = addFourHours('2026-12-01T18:00:00.120Z');

      expect(momentTz(result).tz(TIMEZONE).format('YYYY-MM-DDTHH:mm:ss.SSSZ')).toBe('2026-12-02T11:00:00.120-03:00');
    });

    it('applies the window in the given timezone, not in UTC', () => {
      const result = marketScheduler.addBusinessHours('2026-12-01T00:00:00Z', 4, OPEN, CLOSE, 'Asia/Tokyo');

      expect(result).toBe('2026-12-01T04:00:00.000Z');
      expect(momentTz(result).tz('Asia/Tokyo').format()).toBe('2026-12-01T13:00:00+09:00');
    });
  });

  describe('validation', () => {
    it.each([0, -1, NaN])('rejects hours = %p', (hours) => {
      expect(() => marketScheduler.addBusinessHours('2026-12-01T13:00:00.120Z', hours, OPEN, CLOSE, TIMEZONE))
        .toThrow('Invalid hours amount');
    });

    it('rejects a window where opening is not before closing', () => {
      expect(() => marketScheduler.addBusinessHours('2026-12-01T13:00:00.120Z', 4, CLOSE, OPEN, TIMEZONE))
        .toThrow('Invalid business window');
    });

    it('rejects an unknown timezone', () => {
      expect(() => marketScheduler.addBusinessHours('2026-12-01T13:00:00.120Z', 4, OPEN, CLOSE, 'Mars/Olympus'))
        .toThrow('Invalid timezone');
    });

    it('rejects an invalid start date', () => {
      expect(() => addFourHours('not a date')).toThrow('Invalid start date');
    });
  });
});
