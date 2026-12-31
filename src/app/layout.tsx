import type { Metadata } from 'next';
import { SaveStatus } from '@/components/SaveStatus';
import './globals.css';

export const metadata: Metadata = {
  title: 'Tome of Lotus',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body>
        {children}
        <SaveStatus />
      </body>
    </html>
  );
}
