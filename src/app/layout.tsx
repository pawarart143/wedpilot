import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'WedPilot', description: 'Wedding planner management software' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Playfair+Display:wght@600;700&display=swap" />
      </head>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
