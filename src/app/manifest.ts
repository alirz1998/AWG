import type { MetadataRoute } from 'next'

// Dark olive from --background in globals.css, so the splash and theme match the app.
const brand = '#25241b'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'AWG Kundenportal',
    short_name: 'AWG',
    description: 'Kunden-Onboarding-Plattform für AWG',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: brand,
    theme_color: brand,
    lang: 'de',
    dir: 'ltr',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
