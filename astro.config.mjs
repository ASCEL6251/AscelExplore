import { defineConfig } from 'astro/config';
import sceneAssets from './integrations/scene-assets.mjs';

export default defineConfig({
  devToolbar: { enabled: false },
  vite: {
    plugins: [sceneAssets],
    server: { watch: { ignored: ['**/public/d/**'] } }
  }
});
