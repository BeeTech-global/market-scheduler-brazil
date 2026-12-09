import { Duration, Moment } from 'moment';
import moment from 'moment-business-days';
import momentTz from 'moment-timezone';

export default class MarketScheduler {
  // @cutTimeUtc expected to match "HH:mm" format
  constructor(
    public readonly openTimeUtc: string,
    public readonly cutTimeUtc: string,
    public readonly dateFormat: string,
    public readonly datetimeFormat: string,
    holidays: string[],
  ) {
    this.holidays = holidays;
  }

  public businessSubtract(date: string, days: number): string {
    return moment(date).businessSubtract(days).format(this.dateFormat);
  }

  public businessAdd(date: string, days: number): string {
    return moment(date).businessAdd(days).format(this.dateFormat);
  }

  public nextBusinessDay(): string {
    return this.businessAdd(moment().utc().format(), 1);
  }

  public isMarketOpen(): boolean {
    const now = moment().utc();

    return (
      now.isBusinessDay()
      && !this.partialHoliday(now)
      && now.isBefore(this.getClosingTime())
      && now.isAfter(this.getOpenTime())
    );
  }

  public isBeforeOpen(): boolean {
    const now = moment().utc();

    return now.isBefore(this.getOpenTime());
  }

  public isAfterClose(): boolean {
    const now = moment().utc();

    return now.isAfter(this.getClosingTime());
  }

  public isBusinessDay(): boolean {
    return moment().utc().isBusinessDay();
  }

  public today(): string {
    return moment().utc().format(this.dateFormat);
  }

  public now(): string {
    return moment().utc().format(this.datetimeFormat);
  }

  public isMarketOpenOnDate(date: string): boolean {
    return moment(date).isBusinessDay();
  }

  // @date should be a business day
  public getMarketOpeningDatetime(date: string): string {
    return `${moment(date).format(this.dateFormat)} ${this.openTimeUtc}:00`;
  }

  // @date should be a business day
  public getMarketClosingDatetime(date: string): string {
    return `${moment(date).format(this.dateFormat)} ${this.cutTimeUtc}:00`;
  }

  public addBusinessHours(
    start: string | Date,
    hours: number,
    openTime: string,
    closeTime: string,
    timezone: string,
  ): string {
    const open = moment.duration(openTime);
    const close = moment.duration(closeTime);

    if (!(hours > 0)) {
      throw new Error(`Invalid hours amount: ${hours}`);
    }

    if (open.asMilliseconds() >= close.asMilliseconds()) {
      throw new Error(`Invalid business window: ${openTime}-${closeTime}`);
    }

    if (!momentTz.tz.zone(timezone)) {
      throw new Error(`Invalid timezone: ${timezone}`);
    }

    const startMoment = momentTz.tz(start, timezone);

    if (!startMoment.isValid()) {
      throw new Error(`Invalid start date: ${start}`);
    }

    let cursor = startMoment.clone();
    const opening = cursor.clone().startOf('day').add(open);
    const closing = cursor.clone().startOf('day').add(close);

    if (!cursor.isBusinessDay() || cursor.isSameOrAfter(closing)) {
      cursor = this.nextBusinessDayOpening(cursor, open);
    } else if (cursor.isBefore(opening)) {
      cursor = opening;
    }

    let remaining = hours * 60;

    let minutesToCloseWindow = this.minutesUntilClosing(cursor, close);

    while (remaining > minutesToCloseWindow) {
      remaining -= minutesToCloseWindow;
      cursor = this.nextBusinessDayOpening(cursor, open);
      minutesToCloseWindow = this.minutesUntilClosing(cursor, close);
    }

    return cursor.add(remaining, 'minutes').toISOString();
  }

  public set holidays(holidays: string[]) {
    moment.updateLocale('us', {
      holidays,
      holidayFormat: this.dateFormat,
    });

    this.currentHolidays = holidays;
  }

  public get holidays(): string[] {
    return this.currentHolidays;
  }

  private currentHolidays: string[] = [];

  private nextBusinessDayOpening(day: Moment, open: Duration): Moment {
    return day.clone().startOf('day').nextBusinessDay().add(open);
  }

  private minutesUntilClosing(day: Moment, close: Duration): number {
    return day.clone().startOf('day').add(close).diff(day, 'minutes', true);
  }

  private getOpenTime(): Moment {
    const secondsAmount = moment.duration(this.openTimeUtc).asSeconds();

    return moment().utc().subtract(3, 'hours').startOf('day')
      .add(secondsAmount, 'seconds');
  }

  private getClosingTime(): Moment {
    const secondsAmount = moment.duration(this.cutTimeUtc).asSeconds();

    return moment().utc().subtract(3, 'hours').startOf('day')
      .add(secondsAmount, 'seconds');
  }

  private partialHoliday(now: Moment): boolean {
    return this.quartaFeiraDeCinzas(now);
  }

  private quartaFeiraDeCinzas(now: Moment): boolean {
    return now.isAfter('2025-03-05T00:00:00-03:00') && now.isBefore('2025-03-05T13:00:00-03:00');
  }
}
