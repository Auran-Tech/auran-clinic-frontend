import { expect, test } from '@playwright/test'

const email = process.env.E2E_CLINIC_EMAIL
const password = process.env.E2E_CLINIC_PASSWORD

test('clinic report filters open a branded preview from the live API', async ({
  page,
}) => {
  test.skip(!email || !password, 'Requires a local clinic test account')

  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Enter clinic' }).click()
  await expect(page).toHaveURL(/\/patients$/)

  await page.goto('/reports')
  await expect(page.getByRole('heading', { name: 'Reports' })).toBeVisible()
  await expect(page.locator('.reports-list-item')).toHaveCount(4)

  await page.locator('.reports-list-item').first().click()
  const filters = page.getByRole('dialog', { name: 'Filters · Visit report' })
  await expect(filters).toBeVisible()
  await filters.getByRole('button', { name: 'Export' }).click()

  const preview = page.getByRole('dialog', { name: 'Preview · Visit report' })
  await expect(preview).toBeVisible()
  await expect(preview.locator('.report-document-header').first()).toBeVisible()
  await expect(preview.locator('.report-preview-table-wrap table')).toBeVisible()
  await expect(preview.getByRole('button', { name: 'Export CSV' })).toBeVisible()
  await expect(
    preview.getByRole('button', { name: 'Export Excel (.xlsx)' }),
  ).toBeVisible()
  await expect(preview.getByRole('button', { name: 'Print / Save PDF' })).toBeVisible()
})
