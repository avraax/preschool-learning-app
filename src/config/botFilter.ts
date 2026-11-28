// Is this request (or this browser) a crawler rather than a person? Shared by the client
// (`usagePing`, `bugReporter`) and the server (`api/usage.ts`, `api/bug-report.ts`), so it is pure and
// imports nothing. Server code reaches it, so its importers there use the `.js` specifier.
//
// WHY (owner, 2026-11-28). The counters had no bot filter, and on 2026-10-31 a crawler announcing
// itself as "LaraCityBot" ran the app's JavaScript headless and auto-uploaded two crash reports. A
// crawler that runs JS also posts `app_open`. This catches the HONEST ones, the bots that say what
// they are. A bot faking a normal browser passes this, which is why `usagePing` also holds every
// count until the first human tap.
//
// FALSE POSITIVES COST MORE THAN FALSE NEGATIVES. A matched real child loses their counts and crash
// reports silently, and nothing would ever show it. So each term is one no real browser sends.
// `cubot` is an Android phone brand whose model name sits in the UA, so it is stripped before the
// match. Do not add a bare `preview`, `mobile`, `fetch` or similar.

const BOT_UA =
  /bot\b|bot[/;_-]|crawl|spider|slurp|scrap|headless|phantomjs|lighthouse|pagespeed|facebookexternalhit|embedly|python-requests|python-urllib|aiohttp|curl\/|wget|go-http-client|okhttp|java\/|libwww|httpclient|node-fetch|axios\//i

/** True for a user-agent that says it is a crawler, a headless browser or a script. Empty counts. */
export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  const ua = (userAgent ?? '').trim()
  if (!ua) return true
  return BOT_UA.test(ua.replace(/cubot/gi, ''))
}

/**
 * The client check: the UA test, plus `navigator.webdriver`, which every automation driver
 * (Playwright, Puppeteer, Selenium) sets to true and no person's browser does. Contained, so a
 * throwing getter reads as "not a bot" rather than breaking the caller.
 */
export function isBotBrowser(): boolean {
  try {
    const nav = (globalThis as { navigator?: { userAgent?: string; webdriver?: boolean } }).navigator
    if (!nav) return false
    if (nav.webdriver === true) return true
    return isBotUserAgent(nav.userAgent)
  } catch {
    return false
  }
}
