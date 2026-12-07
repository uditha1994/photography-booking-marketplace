import { expect, type Page, test } from '@playwright/test';
import { PASSWORD } from '../environment.js';

// The smallest phone in common use in Sri Lanka is about this wide.
test.use({ viewport: { width: 360, height: 780 } });

const PUBLIC = [
  '/',
  '/find',
  '/family',
  '/family/colombo',
  '/photographers/lagoon-light',
  '/how-it-works',
  '/terms',
  '/refunds',
  '/privacy',
  '/sign-in',
  '/sign-up',
  '/join',
];

const VENDOR = [
  '/vendor',
  '/vendor/bookings',
  '/vendor/calendar',
  '/vendor/earnings',
  '/vendor/packages',
  '/vendor/packages/new',
  '/vendor/portfolio',
  '/vendor/profile',
  '/vendor/verification',
];

async function signIn(page: Page, email: string) {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname !== '/sign-in');
}

/** Each page loads, and nothing on it is wider than the screen. */
async function check(page: Page, paths: string[]) {
  for (const path of paths) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBeLessThan(400);
    const wide = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const overflow = document.documentElement.scrollWidth - width;
      const culprits = [...document.querySelectorAll('body *')]
        .filter((element) => element.getBoundingClientRect().right > width + 1)
        .slice(0, 3)
        .map((element) => `${element.tagName.toLowerCase()}.${element.className}`);
      return { overflow, culprits };
    });
    // The culprits only help find the cause. Some may be clipped by a parent.
    expect(wide.overflow, `${path} scrolls sideways: ${wide.culprits.join(', ')}`).toBe(0);
    // E2E_SCREENSHOTS=<folder> keeps a picture of each page, for a look by eye.
    if (process.env.E2E_SCREENSHOTS) {
      const name = path === '/' ? 'home' : path.slice(1).replaceAll('/', '-');
      await page.screenshot({ path: `${process.env.E2E_SCREENSHOTS}/${name}.png`, fullPage: true });
    }
  }
}

test('public pages fit a phone', async ({ page }) => {
  await check(page, PUBLIC);
});

test('client pages fit a phone', async ({ page }) => {
  await signIn(page, 'client@example.test');
  await check(page, ['/account']);
});

test('vendor pages fit a phone', async ({ page }) => {
  await signIn(page, 'vendor@example.test');
  await check(page, VENDOR);
});
