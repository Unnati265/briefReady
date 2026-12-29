import type { Metadata } from 'next';
import Script from 'next/script';
import type { ReactNode } from 'react';
import { HandshakeCanvas } from '@/components/HandshakeCanvas';
import { StepTransitionProvider } from '@/components/StepTransitionProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'BriefReady // Quote-Locked Scope Verifier',
  description: 'Vague request in. Honest brief out.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Sora:wght@200;300;400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Script src="https://unpkg.com/three@0.160.0/build/three.min.js" strategy="afterInteractive" />
        <HandshakeCanvas />
        <StepTransitionProvider>{children}</StepTransitionProvider>
      </body>
    </html>
  );
}
