// Decides whether this browser is a real visitor on the live site, so the
// Firebase visit log (portfolio_users_prod) only holds real traffic.
//
// Without it, every local dev session and every automated browser (Playwright,
// Puppeteer, Selenium, Lighthouse, crawlers that run JS) was written to prod:
// each fresh automated profile shows up as a brand-new one-visit user.
// PostHog filters headless browsers itself; Firebase does not.

const PRODUCTION_HOSTS = new Set(['shravanrevanna.me', 'www.shravanrevanna.me']);

// `bot/` and `\bbot\b` catch Googlebot/2.1 or "compatible; bot" without matching phone
// names that merely contain "bot" (e.g. Cubot).
const AUTOMATED_UA = /HeadlessChrome|Lighthouse|PageSpeed|Playwright|Puppeteer|bot\/|\bbot\b|crawler|spider/i;

interface VisitorEnv {
  hostname: string;
  userAgent: string;
  webdriver: boolean;
}

export function isRecordableEnv({ hostname, userAgent, webdriver }: VisitorEnv): boolean {
  if (webdriver) return false;
  if (AUTOMATED_UA.test(userAgent)) return false;
  return PRODUCTION_HOSTS.has(hostname);
}

export function isRecordableVisitor(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return isRecordableEnv({
    hostname: window.location.hostname,
    userAgent: navigator.userAgent,
    webdriver: navigator.webdriver === true,
  });
}
