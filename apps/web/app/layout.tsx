import './globals.css';
import type { Metadata, Viewport } from 'next';
export const metadata: Metadata = { title: 'Krikbuzz Live | The Match Centre', description: 'A real-time cricket match centre with live ball-by-ball, fan predictions and match intelligence.', manifest: '/manifest.json' };
export const viewport: Viewport = { themeColor: '#070b14', colorScheme: 'dark' };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html>; }
