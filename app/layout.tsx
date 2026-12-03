import type { Metadata, Viewport } from 'next';
import './globals.css';
import AppShell from '@/components/layout/AppShell';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#ffffff',
};

export const metadata: Metadata = {
  title: 'KOSKOOL | School Shoes, Sports & Canvas Footwear for School Kids',
  description:
    "Explore KOSKOOL's collection of school shoes, PT sports shoes, and canvas socks shoes for school-going boys and girls. Aaao school chale hum.",
  keywords: [
    'KOSKOOL',
    'school shoes',
    'boys school shoes',
    'girls school shoes',
    'kids school shoes',
    'sports shoes',
    'PT shoes',
    'fabric shoes',
    'laces school shoes',
    'velcro school shoes',
    'knitting school shoes',
    'customised school shoes',
  ],
  authors: [{ name: 'KOSKOOL - Owner Vipul Singla' }],
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/logo-circle.png', sizes: '32x32', type: 'image/png' },
      { url: '/icon.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/logo-circle.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="scroll-smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Poppins:wght@600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen flex flex-col bg-white text-gray-900 antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
