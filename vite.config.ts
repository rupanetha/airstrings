import { cpSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Keep the matching JS and WASM files together. MediaPipe resolves the
// runtime dynamically, and the camera should work without a CDN.
const vision = 'node_modules/@mediapipe/tasks-vision';
cpSync(vision + '/wasm', 'static/wasm', { recursive: true });
cpSync(vision + '/vision_bundle.mjs', 'static/vision_bundle.mjs');
cpSync(
  'node_modules/@fontsource-variable/space-grotesk/LICENSE',
  'static/space-grotesk-license.txt',
);
cpSync('node_modules/@fontsource/ibm-plex-mono/LICENSE', 'static/ibm-plex-mono-license.txt');

export default defineConfig({
  base: './',
  publicDir: 'static',
  plugins: [react(), tailwindcss()],
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
});
