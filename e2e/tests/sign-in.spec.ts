import { expect, test } from '@playwright/test';

test('too many wrong passwords for one account are stopped, with a clear message', async ({
  page,
}) => {
  // An address per project, so the projects do not share the account's limit.
  const email = `guess-${test.info().project.name}@example.test`;
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  const alert = page.getByRole('alert').filter({ hasText: /./ });

  for (let attempt = 1; attempt <= 10; attempt += 1) {
    await page.getByLabel('Password', { exact: true }).fill(`wrong-password-${attempt}`);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(alert).toHaveText('The email or password is not correct.');
  }

  await page.getByLabel('Password', { exact: true }).fill('wrong-password-11');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(alert).toHaveText('Too many sign-in attempts. Wait 15 minutes, then try again.');
});
