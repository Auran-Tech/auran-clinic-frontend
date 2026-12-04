import { expect, test } from '@playwright/test'

const email = process.env.E2E_CLINIC_EMAIL
const password = process.env.E2E_CLINIC_PASSWORD

test('reviewed queue, visits, follow-up and administration interactions', async ({
  page,
}) => {
  test.skip(!email || !password, 'Requires a local clinic test account')

  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Enter clinic' }).click()
  await expect(page).toHaveURL(/\/patients$/)

  await page.goto('/queue')
  await page.getByRole('button', { name: /Active stages/ }).click()
  await expect(page.getByRole('dialog', { name: 'Filters' })).toBeHidden()
  await expect(page.getByRole('button', { name: /Active stages/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: /Assigned doctors/ }).click()
  await expect(page.getByRole('dialog', { name: 'Filters' })).toBeHidden()
  await expect(page.getByRole('button', { name: /Assigned doctors/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  await page.goto('/visits')
  const pendingResponse = page.waitForResponse((response) =>
    response.url().includes('pendingDocumentationOnly=true'),
  )
  await page.getByRole('button', { name: /Pending documentation/ }).click()
  const pendingResult = await pendingResponse
  expect(pendingResult.status()).toBe(200)
  const pendingData = (await pendingResult.json()).data
  expect(
    pendingData.visits.data.every((visit) =>
      ['Draft', 'Pending'].includes(visit.documentationStatus),
    ),
  ).toBe(true)
  await expect(page).toHaveURL(/\/visits$/)
  await expect(
    page.getByRole('button', { name: /Pending documentation/ }),
  ).toHaveAttribute('aria-pressed', 'true')

  await page.goto('/follow-ups')
  const actionButton = page.getByRole('button', { name: /^Actions:/ }).first()
  await expect(actionButton).toBeVisible()
  await actionButton.click()
  await expect(page.getByRole('menuitem', { name: 'Open patient' })).toBeVisible()
  await page.getByRole('button', { name: 'Grid' }).click()
  await page
    .getByRole('button', { name: /^Actions:/ })
    .first()
    .click()
  await expect(page.getByRole('menuitem', { name: 'Open patient' })).toBeVisible()

  await page.goto('/roles')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Roles & Permissions' }),
  ).toBeVisible()
  await expect(page.locator('.role-list .role-card').first()).toBeVisible()
  await expect(page.locator('.role-detail-panel')).toBeVisible()
  await expect(page.locator('.role-permission').first()).toBeVisible()

  await page.getByLabel('Account menu').click()
  await page.getByRole('button', { name: 'AR', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.locator('.role-group-filters button').first()).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true)
})

test('light default, shared filters, and read-only role details', async ({ page }) => {
  test.skip(!email || !password, 'Requires a local clinic test account')

  await page.goto('/login')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Enter clinic' }).click()
  await expect(page).toHaveURL(/\/patients$/)

  for (const route of [
    '/patients',
    '/queue',
    '/visits',
    '/pending-documentation',
    '/follow-ups',
    '/employees',
  ]) {
    await page.goto(route)
    await page
      .getByRole('button', { name: /^Filters(?: \s*\(\d+\))?$/ })
      .first()
      .click()
    await expect(page.locator('.auran-shared-filter-dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.auran-shared-filter-dialog')).toBeHidden()
  }

  await page.goto('/roles')
  await page
    .getByRole('textbox', { name: 'Search permission name or code' })
    .fill('Patient')
  await expect(page.locator('.role-permission').first()).toBeVisible()
  await expect(page.locator('.role-detail-panel button[role="switch"]')).toHaveCount(0)

  await page.goto('/profile')
  const languageField = page.getByRole('textbox', { name: /Language/ })
  await expect(languageField).toBeVisible()
  await expect(page.getByRole('textbox', { name: /Theme/ })).toBeVisible()
  await page
    .locator('label')
    .filter({ hasText: 'Language' })
    .locator('.p-dropdown')
    .click()
  await expect(page.getByRole('option', { name: 'Arabic' })).toBeVisible()

  await page.goto('/audit')
  await expect(page).toHaveURL(/\/patients$/)
})
