import { test as base, expect } from '@playwright/test';

export const test = base.extend<{ checkErrors: void }>({
  checkErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('response', (response) => {
        if (response.status() >= 400 && !response.url().includes('missing-test-page')) {
          errors.push(`${response.status()} ${response.url()}`);
        }
      });
      page.on('console', (event) => {
        if (event.type() === 'error' && !event.location().url.includes('missing-test-page'))
          errors.push(event.text());
      });
      await use();
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };
