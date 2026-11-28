import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isBotBrowser, isBotUserAgent } from './botFilter.ts'

// A matched real child loses their counts and crash reports silently, so the REAL browsers matter
// more than the bots. Every UA the app is actually used from must read as a person.
const PEOPLE = [
  // iPad on iPadOS 17 (desktop-class UA) and the native shell's WKWebView
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15',
  'Mozilla/5.0 (iPad; CPU OS 17_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Linux; Android 9; CUBOT X19) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.6; rv:132.0) Gecko/20100101 Firefox/132.0',
  'Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Safari/537.36',
]

const BOTS = [
  'LaraCityBot/1.0 (+https://laracity.ru; admin@laracity.ru)', // the one that crashed on 2026-10-31
  'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
  'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
  'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36',
  'Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)',
  'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  'Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse',
  'curl/8.4.0',
  'python-requests/2.31.0',
  '',
]

test('every real browser the app is used from reads as a person', () => {
  for (const ua of PEOPLE) assert.equal(isBotUserAgent(ua), false, `a real browser was filtered: ${ua}`)
})

test('crawlers, headless browsers and scripts read as bots', () => {
  for (const ua of BOTS) assert.equal(isBotUserAgent(ua), true, `a bot got through: ${ua}`)
})

test('navigator.webdriver marks an automated browser even with a normal UA', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { userAgent: PEOPLE[0], webdriver: true },
    })
    assert.equal(isBotBrowser(), true)
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { userAgent: PEOPLE[0], webdriver: false },
    })
    assert.equal(isBotBrowser(), false)
  } finally {
    if (original) Object.defineProperty(globalThis, 'navigator', original)
  }
})
