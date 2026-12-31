import type { MetadataRoute } from 'next';

// PWA-lite: permite "adicionar à tela inicial" com cara de app no celular.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Poupefarma — Delivery de Farmácia',
    short_name: 'Poupefarma',
    description: 'Peça medicamentos, higiene e beleza com retirada rápida na Poupefarma.',
    start_url: '/home',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#CD0301',
    icons: [
      { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
    ],
  };
}
