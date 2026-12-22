import { defineConfig } from '@playwright/test';

const baseUrl = 'http://localhost:9001';

// Integration specs that pass where browsers alter canvas reads to resist
// fingerprinting (see openEditor). Piskel reads its pixels back from a canvas
// in many places (#1245): add a spec here once it passes in all three
// canvas-read projects.
const CANVAS_READ_SPECS: string[] = [];

/** A project running CANVAS_READ_SPECS with canvas reads altered by this protection */
const canvasReadProject = (protection: 'noise' | 'blank' | 'random') => ({
  name: `canvas-read-${protection}`,
  testDir: 'tests/e2e/playwright/integration',
  testMatch: CANVAS_READ_SPECS,
  metadata: { canvasReadProtection: protection },
});

export default defineConfig({
  outputDir: 'tests/e2e/playwright/tmp',
  snapshotPathTemplate: '{testDir}/{testFileDir}/snapshots/{arg}{ext}',
  retries: 3,
  // One worker per CPU on CI: 4 on Ubuntu, 3 on macOS. The default (half the
  // CPUs) gave 1 worker on macOS and doubled the run time. CI memory
  // use is logged by the sampler in ci.yml.
  // The visual tests keep 2 workers (--workers=2 in the "visual" npm script,
  // used by CI and the baselines workflow): their screenshots must match
  // exactly, and a fully loaded CPU could render timing-sensitive states
  // differently. They take about a minute, so more workers would gain little.
  workers: process.env.CI ? '100%' : undefined,

  projects: [
    {
      name: 'integration',
      testDir: 'tests/e2e/playwright/integration',
    },
    canvasReadProject('noise'),
    canvasReadProject('blank'),
    canvasReadProject('random'),
    {
      // Committed baselines come only from the pinned Linux container on CI.
      // VISUAL_LOCAL=1 compares against a gitignored directory instead, to
      // write and review states on a machine with different fonts.
      name: 'visual',
      testDir: 'tests/e2e/playwright/visual',
      snapshotPathTemplate: process.env.VISUAL_LOCAL
        ? 'tests/e2e/playwright/tmp-visual-local/{testFileDir}/{arg}{ext}'
        : '{testDir}/{testFileDir}/snapshots/{arg}{ext}',
      // A retry would hide an unstable screenshot.
      retries: 0,
      use: {
        browserName: 'chromium',
        viewport: { width: 1280, height: 720 },
        timezoneId: 'UTC',
        locale: 'en-US',
      },
      expect: {
        toHaveScreenshot: {
          animations: 'disabled',
          caret: 'hide',
          maxDiffPixels: 0,
          threshold: 0,
        },
      },
    },
  ],

  // Run a local server before starting the tests
  webServer: {
    command: 'npm run start:test',
    url: baseUrl,
    reuseExistingServer: true,
    stdout: 'ignore',
    stderr: 'pipe',
  },

  use: {
    baseURL: baseUrl
  },
});