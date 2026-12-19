import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { ElavanioProvider } from '@/context/ElavanioContext';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'ELAVANIO TOGO | Gestion des Opérations de Microfinance',
  description:
    'Plateforme modulaire et évolutive de gestion des opérations de microfinance pour ELAVANIO TOGO.',
  other: {
    'theme-color': '#0F2757',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#f3f4f5] text-slate-800">
        <ElavanioProvider>{children}</ElavanioProvider>
      </body>
    </html>
  );
}
