import { test, expect } from '@playwright/test';
import { type Role, serveASignedInAccount } from './account.ts';
import { checkTheCutEdge, openTheSidebar } from './frameSupport.ts';

test.describe('the signed-in sidebar and compact account footer', () => {
  const layouts = [
    {
      name: 'the phone drawer',
      viewport: { width: 320, height: 600 },
      roles: ['investor', 'company', 'both'] as Role[],
    },
    { name: 'the desktop sidebar', viewport: { width: 1440, height: 600 }, roles: ['both'] as Role[] },
  ];
  for (const layout of layouts)
    for (const role of layout.roles) {
      test(`keeps the ${role} account footer below the contained list in ${layout.name}`, async ({ page }) => {
        await page.setViewportSize(layout.viewport);
        await checkTheCutEdge(await openTheSidebar(page, role));
        if (role === 'investor') {
          await page.goto('/company/team');
          await expect(page.getByRole('heading', { name: 'Accept a company invitation', exact: true })).toBeFocused();
          await expect(page.getByRole('textbox', { name: 'Invitation code', exact: true })).toBeVisible();
        }
      });
    }
});

test('confirms account closure with the current password and preserves a refused session', async ({ page }) => {
  await serveASignedInAccount(page, 'investor');
  const passwords: unknown[] = [];
  let signedIn = true;
  await page.route('**/api/auth/verify/', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ valid: signedIn }) }),
  );
  await page.route('**/api/user-profiles/delete-account/', (route) => {
    const body = route.request().postDataJSON();
    passwords.push(body);
    if (body.currentPassword !== ' Current-Password-837! ')
      return route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ currentPassword: ['Current password is incorrect.'] }),
      });
    signedIn = false;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Closed.' }),
    });
  });
  await page.goto('/settings#data');
  await page.getByRole('button', { name: 'Delete (account)', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete account', exact: true });
  await expect(dialog.getByRole('button', { name: 'Delete', exact: true })).toBeDisabled();
  const password = dialog.getByLabel('Current password', { exact: true });
  await password.fill('discarded password');
  await dialog.getByRole('button', { name: 'Show current password' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Delete (account)', exact: true }).click();
  await expect(password).toHaveValue('');
  await expect(password).toHaveAttribute('type', 'password');
  expect(passwords).toEqual([]);
  await password.fill('wrong');
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Current password is incorrect.');
  await expect(page).toHaveURL(/\/settings(?:\?[^#]*)?#data$/);
  await password.fill(' Current-Password-837! ');
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page).toHaveURL(/\/signin$/);
  expect(passwords).toEqual([{ currentPassword: 'wrong' }, { currentPassword: ' Current-Password-837! ' }]);
});
