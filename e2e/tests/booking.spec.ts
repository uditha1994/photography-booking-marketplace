import {
  type Browser,
  type BrowserContextOptions,
  expect,
  type Page,
  test,
} from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { PASSWORD } from '../environment.js';

const CLIENT = 'client@example.test';
const VENDOR = 'lagoon-light@example.test';
const PACKAGE = 'Birthday party, 3 hours';
const SLIP = fileURLToPath(new URL('../fixtures/slip.png', import.meta.url));

/** A date in Colombo some weeks ahead, different for each project so the runs do not clash. */
function eventDate(daysAhead: number): string {
  const colombo = new Date(Date.now() + (5.5 * 60 + daysAhead * 24 * 60) * 60_000);
  return colombo.toISOString().slice(0, 10);
}

/** The project's screen and address, for the second person's browser. */
function asProject(): BrowserContextOptions {
  const { baseURL, viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } =
    test.info().project.use;
  return { baseURL, viewport, userAgent, deviceScaleFactor, isMobile, hasTouch };
}

async function signedIn(browser: Browser, email: string, next: string): Promise<Page> {
  const context = await browser.newContext(asProject());
  const page = await context.newPage();
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === next);
  return page;
}

/** No part of the page is wider than the screen. */
async function fitsTheScreen(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `${page.url()} scrolls sideways`).toBeLessThanOrEqual(0);
}

test('a client books a photographer, from request to confirmed', async ({ browser }) => {
  const date = eventDate(test.info().project.name === 'phone' ? 30 : 31);

  // The client finds the package and sends a request.
  const client = await signedIn(browser, CLIENT, '/photographers/lagoon-light');
  await fitsTheScreen(client);
  await client
    .getByRole('listitem')
    .filter({ hasText: PACKAGE })
    .getByRole('link', { name: 'See this package' })
    .click();
  await expect(client.getByRole('heading', { level: 1, name: PACKAGE })).toBeVisible();
  await fitsTheScreen(client);
  await client.getByLabel('Date').fill(date);
  await client.getByLabel('Venue').fill('Galle Face Hotel');
  await client.getByRole('button', { name: 'Send request' }).click();
  await client.waitForURL(/\/account\/bookings\/SB-[A-Z0-9]{6}$/);
  const reference = client.url().split('/').pop()!;
  await expect(client.getByText('Request sent by you')).toBeVisible();
  await fitsTheScreen(client);

  // A phone number in a message stays hidden from the photographer until confirmation.
  await client.getByLabel('Message to Lagoon Light').fill('Please call me on 0771234567.');
  await client.getByRole('button', { name: 'Send message' }).click();
  await expect(client.getByLabel('Message to Lagoon Light')).toHaveValue('');

  // The photographer sees the request without the number, and accepts.
  const vendor = await signedIn(browser, VENDOR, `/vendor/bookings/${reference}`);
  await expect(vendor.getByText('Please call me on')).toBeVisible();
  await expect(vendor.getByText('0771234567')).toHaveCount(0);
  await expect(vendor.getByText(CLIENT)).toHaveCount(0);
  await fitsTheScreen(vendor);
  await vendor.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(vendor.getByText(/Waiting for Demo Client to pay/)).toBeVisible();

  // The client pays the deposit and sends the slip.
  await client.reload();
  await expect(client.getByText('Lagoon Light accepted.')).toBeVisible();
  await client.getByLabel('Photo of the bank slip').setInputFiles(SLIP);
  await client.getByRole('button', { name: 'Send the slip' }).click();
  await expect(client.getByText('Your slip is with Lagoon Light.')).toBeVisible();
  await expect(client.getByText(VENDOR)).toHaveCount(0);

  // The photographer opens the slip, then confirms the money arrived.
  await vendor.reload();
  const slip = await vendor.request.get(
    (await vendor.getByRole('link', { name: 'See the slip' }).first().getAttribute('href'))!,
  );
  expect(slip.status()).toBe(200);
  expect(slip.headers()['content-type']).toBe('image/png');
  await vendor.getByRole('button', { name: 'Deposit received, confirm' }).click();
  await expect(vendor.getByText('The date is held in your calendar.')).toBeVisible();
  await expect(vendor.getByRole('link', { name: CLIENT })).toBeVisible();

  // Now each side sees the other's contact details.
  await client.reload();
  await expect(client.getByText('The date is yours.')).toBeVisible();
  await expect(client.getByRole('link', { name: VENDOR })).toBeVisible();
  await fitsTheScreen(client);

  // Someone else cannot open the booking.
  const stranger = await browser.newContext(asProject());
  const anonymous = await stranger.newPage();
  await anonymous.goto(`/account/bookings/${reference}`);
  await expect(anonymous).toHaveURL(/\/sign-in/);
});
