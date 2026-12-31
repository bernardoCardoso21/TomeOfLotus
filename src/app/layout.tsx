import type { Metadata } from 'next';
import { Source_Sans_3 } from 'next/font/google';
import { SaveStatus } from '@/components/SaveStatus';
import './globals.css';

const text = Source_Sans_3({
  subsets: ['latin', 'latin-ext'],
  style: ['normal', 'italic'],
  variable: '--font-text',
});

export const metadata: Metadata = {
  title: 'Tome of Lotus',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={text.variable}>
      <body>
        {children}
        <SaveStatus />
      </body>
    </html>
  );
}
