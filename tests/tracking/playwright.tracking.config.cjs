// Playwright config for the tracking tests only (the theme's main config targets the live site).
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: __dirname,
  testMatch: process.env.BASE_URL ? /live-walk\.spec\.cjs$/ : /(kevin-analytics|custom-pixel)\.spec\.cjs$/,
  timeout: process.env.BASE_URL ? 180000 : 30000,
  reporter: 'list',
  use: { ...devices['Desktop Chrome'] },
});
