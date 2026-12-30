import type { ReactNode } from 'react';
import { CANONICAL_URL } from '@/lib/seo/site';
import './globals.css';

export const metadata = {
  metadataBase: new URL(CANONICAL_URL),
  title: { default: 'Somespai - Marketplace P2P d\'espais', template: '%s · Somespai' },
  description: 'Trasters, garatges, sales, estudis i jardins. Lloga i posa de lloguer els teus espais propers de forma fàcil i directa.',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/favicon-48x48.png', sizes: '48x48', type: 'image/png' },
      { url: '/favicon-96x96.png', sizes: '96x96', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
    shortcut: '/favicon.ico',
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: 'Somespai — Marketplace P2P d\'espais',
    description: 'Troba els millors trasters, sales, jardins i estudis a prop teu per llogar.',
    url: CANONICAL_URL,
    siteName: 'Somespai',
    locale: 'ca_ES',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Somespai',
    description: 'Marketplace P2P d\'espais',
  }
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
