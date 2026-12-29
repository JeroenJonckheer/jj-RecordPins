/*
 * Author: Jeroen Jonckheer
 * Records the README demo: builds the harness, serves the repo and lets e2e-demo/demo.spec.ts drive the control.
 * Frames end up in demo-output/frames; `npm run demo` turns them into media/demo.gif.
 */
import { defineConfig } from "@playwright/test";

const PORT = 5174;

export default defineConfig({
    testDir: "./e2e-demo",
    workers: 1,
    timeout: 60000,
    outputDir: "./demo-output/results",
    use: {
        baseURL: `http://127.0.0.1:${PORT}`,
        headless: true,
        viewport: { width: 1080, height: 800 },
    },
    webServer: {
        command: "npm run demo:serve",
        url: `http://127.0.0.1:${PORT}/harness/index.html`,
        reuseExistingServer: false,
        timeout: 60000,
    },
});
