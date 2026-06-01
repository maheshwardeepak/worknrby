import { expect, type Page } from '@playwright/test'

/** Sign in as a new job seeker using dev OTP from the API response. */
export async function signInAsJobSeeker(page: Page, phone?: string) {
  const testPhone = phone || `9${Date.now().toString().slice(-9)}`

  await page.goto('/signin')
  await page.getByRole('button', { name: 'Job Seeker' }).click()
  await page.locator('#phone').fill(testPhone)

  const sendOtpPromise = page.waitForResponse(
    (response) => response.url().includes('/auth/send-otp') && response.ok(),
  )
  await page.getByRole('button', { name: 'Send OTP' }).click()

  const sendResponse = await sendOtpPromise
  const sendData = (await sendResponse.json()) as { otp?: string; message?: string }
  if (!sendData.otp) {
    throw new Error(
      'Dev OTP not returned from API. Ensure the API runs with ENABLE_INMEMORY_OTP=true (default in development).',
    )
  }

  await page.locator('#otp').fill(String(sendData.otp))
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page).toHaveURL(/\/(dashboard|onboarding)/, { timeout: 15_000 })

  return { phone: testPhone }
}
