import { test, expect } from '@playwright/test';

test.describe('Enticlinx E2E Flow', () => {
  test('complete extraction workflow', async ({ page }) => {
    // Navigate to the app
    await page.goto('/');

    // Login flow
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button:has-text("Sign In")');

    // Wait for login success and navigation
    await page.waitForURL('**/dashboard');

    // Create a new note
    await page.click('a:has-text("New Note")');
    await page.waitForURL('**/notes/new');

    // Fill note details
    await page.fill('input[placeholder*="Record Title"]', 'Test Clinical Note');
    await page.fill('textarea[placeholder*="AWAITING CLINICAL NARRATIVE INPUT"]', 
      'Patient presents with severe hypertension and type 2 diabetes mellitus. Blood pressure is 180/110. Glucose levels elevated.');

    // Submit the note
    await page.click('button:has-text("Initialize Extraction")');

    // Wait for extraction to complete
    await page.waitForSelector('[data-testid="extraction-results"]', { timeout: 30000 });

    // Verify entities are highlighted
    const highlightedEntities = await page.locator('.entity-highlight').count();
    expect(highlightedEntities).toBeGreaterThan(0);

    // Verify ICD codes are displayed
    await expect(page.locator('text=/ICD/')).toBeVisible();
  });
});