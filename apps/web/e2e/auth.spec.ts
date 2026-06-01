import { test, expect } from '@playwright/test'
import { signInAsJobSeeker } from './helpers/auth'

test.describe('Authentication', () => {
  test('redirects unauthenticated users to sign in', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/signin/)
  })

  test('shows role selection on sign in page', async ({ page }) => {
    await page.goto('/signin')
    await expect(page.getByRole('button', { name: 'Job Seeker' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Employer' })).toBeVisible()
  })

  test('job seeker can sign in with phone OTP', async ({ page }) => {
    await signInAsJobSeeker(page)
    await expect(page.getByText('Worknrby')).toBeVisible()
  })

  test('employer can sign in with phone OTP', async ({ page }) => {
    const phone = `8${Date.now().toString().slice(-9)}`

    await page.goto('/signin')
    await page.getByRole('button', { name: 'Employer' }).click()
    await page.locator('#phone').fill(phone)

    const sendOtpPromise = page.waitForResponse(
      (response) => response.url().includes('/auth/send-otp') && response.ok(),
    )
    await page.getByRole('button', { name: 'Send OTP' }).click()

    const sendData = (await (await sendOtpPromise).json()) as { otp?: string }
    expect(sendData.otp).toBeTruthy()

    await page.locator('#otp').fill(String(sendData.otp))
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page).toHaveURL(/\/(dashboard|employer\/onboarding)/, { timeout: 15_000 })
  })
})
