import { isRecordableEnv } from '../visitor-filter';

const CHROME_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36';
const INSTAGRAM_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23F84 Instagram 457.1.0.40.70';

describe('isRecordableEnv', () => {
  it('records real browsers on the live site', () => {
    expect(isRecordableEnv({ hostname: 'shravanrevanna.me', userAgent: CHROME_MAC, webdriver: false })).toBe(true);
    expect(isRecordableEnv({ hostname: 'www.shravanrevanna.me', userAgent: INSTAGRAM_IPHONE, webdriver: false })).toBe(true);
    const cubot = 'Mozilla/5.0 (Linux; Android 13; CUBOT KINGKONG 9) AppleWebKit/537.36 Chrome/158.0.0.0 Mobile';
    expect(isRecordableEnv({ hostname: 'shravanrevanna.me', userAgent: cubot, webdriver: false })).toBe(true);
  });

  it('skips local dev and preview hosts', () => {
    for (const hostname of ['localhost', '127.0.0.1', '192.168.1.6', 'myselfshravan.github.io']) {
      expect(isRecordableEnv({ hostname, userAgent: CHROME_MAC, webdriver: false })).toBe(false);
    }
  });

  it('skips automated browsers even on the live site', () => {
    // Playwright and Selenium set navigator.webdriver with a normal-looking UA.
    expect(isRecordableEnv({ hostname: 'shravanrevanna.me', userAgent: CHROME_MAC, webdriver: true })).toBe(false);
    for (const userAgent of [
      CHROME_MAC.replace('Chrome/', 'HeadlessChrome/'),
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      'Mozilla/5.0 ... Chrome-Lighthouse',
    ]) {
      expect(isRecordableEnv({ hostname: 'shravanrevanna.me', userAgent, webdriver: false })).toBe(false);
    }
  });
});
