import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const parentNodeModules = path.resolve(__dirname, '..', 'node_modules');

export default defineConfig({
  root: __dirname,
  plugins: [react()],
  resolve: {
    dedupe: [
      'react',
      'react-dom',
      'remotion',
      '@remotion/player',
      '@remotion/gsap',
      '@remotion/rough-notation',
      '@remotion/paths',
      '@remotion/three',
      'three',
      '@react-three/fiber',
      'gsap',
      'roughjs',
      'd3',
    ],
    alias: {
      react: path.join(parentNodeModules, 'react'),
      'react-dom': path.join(parentNodeModules, 'react-dom'),
      remotion: path.join(parentNodeModules, 'remotion'),
      '@remotion/player': path.join(parentNodeModules, '@remotion/player'),
      '@remotion/gsap': path.join(parentNodeModules, '@remotion/gsap'),
      '@remotion/rough-notation': path.join(parentNodeModules, '@remotion/rough-notation'),
      '@remotion/paths': path.join(parentNodeModules, '@remotion/paths'),
      '@remotion/three': path.join(parentNodeModules, '@remotion/three'),
      three: path.join(parentNodeModules, 'three'),
      '@react-three/fiber': path.join(parentNodeModules, '@react-three/fiber'),
      gsap: path.join(parentNodeModules, 'gsap'),
      roughjs: path.join(parentNodeModules, 'roughjs'),
      d3: path.join(parentNodeModules, 'd3'),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    fs: {
      allow: [path.resolve(__dirname, '..')],
    },
    proxy: {
      '/api': 'http://127.0.0.1:18962',
      '/media': 'http://127.0.0.1:18962',
    },
  },
  build: {
    outDir: path.resolve(__dirname, 'dist'),
    emptyOutDir: true,
    sourcemap: false,
  },
});
