import marketSchedulerBrazil from '../../src';
import MarketScheduler from '../../src/MarketScheduler';

describe('package entrypoint', () => {
  it('exports the configured market scheduler as the default import', () => {
    expect(marketSchedulerBrazil).toBeInstanceOf(MarketScheduler);
    expect(marketSchedulerBrazil.cutTimeUtc).toBe('19:00');
  });

  it('exports the configured market scheduler to require', () => {
    // eslint-disable-next-line global-require, @typescript-eslint/no-var-requires
    const required = require('../../src');

    expect(required).toBe(marketSchedulerBrazil);
    expect(typeof required.addBusinessHours).toBe('function');
  });
});
