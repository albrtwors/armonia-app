import type { Metadata, Viewport } from 'next';
import { Dancing_Script, Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/lib/auth';
import BottomNav from '@/components/BottomNav';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const dancing = Dancing_Script({
  subsets: ['latin'],
  variable: '--font-dancing',
  display: 'swap',
  weight: ['400', '600', '700'],
});
const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Armonía',
  description: 'Canciones, acordes y cancioneros en un solo lugar.',
};

export const viewport: Viewport = {
  themeColor: '#0F141E',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${inter.variable} ${dancing.variable} ${mono.variable}`}>
      <body className="bg-bg font-sans text-ink antialiased">
        <div className="flex min-h-screen justify-center">
          <div className="relative flex min-h-screen w-full max-w-md flex-col bg-panel shadow-phone">
            <AuthProvider>
              <main className="flex-1 px-4 pb-28 pt-6">{children}</main>
              <BottomNav />
            </AuthProvider>
          </div>
        </div>
      </body>
    </html>
  );
}
