import { defineConfig, devices } from '@playwright/test';

const PORT = 4319;
const DRIVE_PORT = 4320;

/** Um build sem conta Google (padrão) e outro com Client ID, para o fluxo direto do Drive. */
const server = (port: number, clientId: string) => ({
  command: `bunx vite build --outDir node_modules/.e2e-${port} && bunx vite preview --outDir node_modules/.e2e-${port} --port ${port} --strictPort --bypass-lock`,
  env: { VITE_GOOGLE_CLIENT_ID: clientId },
  url: `http://localhost:${port}/`,
  timeout: 120_000,
});

// Densidade 1x no celular: sem placa de vídeo, cada pixel é desenhado pela CPU.
// WebGPU por software (SwiftShader): roda em máquina sem placa de vídeo.
const webgpu = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader'];
const webgl = ['--disable-features=WebGPU', '--enable-unsafe-swiftshader'];

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 180_000,
  expect: { timeout: 60_000 },
  workers: 1,
  use: { baseURL: `http://localhost:${PORT}/`, locale: 'pt-BR', trace: 'retain-on-failure' },
  webServer: [server(PORT, ''), server(DRIVE_PORT, 'teste.apps.googleusercontent.com')],
  projects: [
    { name: 'desktop-webgpu', testMatch: 'app.spec.ts', use: { ...devices['Desktop Chrome'], channel: 'chromium', viewport: { width: 1440, height: 900 }, launchOptions: { args: webgpu } } },
    { name: 'mobile-webgl', testMatch: 'app.spec.ts', use: { ...devices['Pixel 7'], deviceScaleFactor: 1, launchOptions: { args: webgl } } },
    { name: 'responsive', testMatch: 'responsive.spec.ts', use: { ...devices['Desktop Chrome'], channel: 'chromium', launchOptions: { args: webgl } } },
    { name: 'drive', testMatch: 'drive.spec.ts', use: { ...devices['Pixel 7'], deviceScaleFactor: 1, baseURL: `http://localhost:${DRIVE_PORT}/`, launchOptions: { args: webgl } } },
  ],
});
