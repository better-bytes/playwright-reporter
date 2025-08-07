import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  retries: 2,
  reporter: [
    ['list'],
    ['html'],
    ['../dist/index.js', { 
      outputFile: 'test-results.json',
      verbose: true 
    }]
  ],
  use: {
    trace: 'on',
  },
});