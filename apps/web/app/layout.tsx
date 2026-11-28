import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ClipForge AI - Turn Long Videos Into Viral Short Clips',
  description: 'AI-powered video clipping SaaS platform. Automatically convert long-form videos, podcasts, and recordings into viral 9:16 short clips with animated captions.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-background text-foreground antialiased selection:bg-primary/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}

