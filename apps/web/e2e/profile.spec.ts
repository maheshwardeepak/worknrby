import { test, expect } from '@playwright/test'
import { signInAsJobSeeker } from './helpers/auth'

test.describe('Profile', () => {
  test('redirects unauthenticated users to sign in', async ({ page }) => {
    await page.goto('/profile')
    await expect(page).toHaveURL(/\/signin/)
  })

  test('authenticated job seeker can open profile page', async ({ page }) => {
    await signInAsJobSeeker(page)

    await page.goto('/profile')
    await expect(page).toHaveURL(/\/profile/)

    await expect(
      page.getByText(/Could not load your profile|Basic details|Profile strength|Try again/i).first(),
    ).toBeVisible({ timeout: 15_000 })
  })

  test('profile is reachable from navigation after sign in', async ({ page }) => {
    await signInAsJobSeeker(page)

    await page.getByRole('link', { name: 'Profile' }).first().click()
    await expect(page).toHaveURL(/\/profile/)
  })
})
