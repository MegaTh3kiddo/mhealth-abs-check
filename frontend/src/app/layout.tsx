import type { Metadata, Viewport } from 'next';
import { Inter, Vazirmatn } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/lib/auth-context';
import { AppShell } from '@/components/AppShell';
import { BuildVersionWatcher } from '@/components/BuildVersionWatcher';
import { ToastProvider } from '@/design-system/components/feedback';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const vazirmatn = Vazirmatn({ subsets: ['arabic', 'latin'], variable: '--font-vazirmatn', display: 'swap' });

export const metadata: Metadata = {
  title: 'داور | سامانه هوشمند داوری علمی — Davar by Nestor Labs',
  description:
    'داور (Davar): سامانه جامع ارسال مقاله، ارزیابی هوشمند (AI)، داوری دوسوکور همتا و مدیریت علمی کنگره‌ها و نشریات — طراحی‌شده توسط تیم نستور لبز (Nestor Labs)',
  icons: {
    icon: '/davar-logo.jpg',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f8fb' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0e17' },
  ],
};

/* Applies persisted theme + language before first paint to avoid flash / layout jump */
const bootScript = `(function(){try{var d=document.documentElement;var t=localStorage.getItem('pr_theme');if(t==='dark')d.classList.add('dark');var l=localStorage.getItem('pr_lang')||'fa';d.lang=l;d.dir=l==='fa'?'rtl':'ltr';}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className={`${inter.variable} ${vazirmatn.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body className="min-h-screen bg-background text-foreground">
        <AuthProvider>
          <ToastProvider>
            <BuildVersionWatcher />
            <AppShell>{children}</AppShell>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
