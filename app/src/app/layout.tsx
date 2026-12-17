import type { Metadata } from 'next';
import './globals.css';
import localFont from 'next/font/local';
const inter=localFont({src:'./fonts/inter-latin.woff2',variable:'--font-inter',display:'swap',weight:'100 900'});



export const metadata: Metadata = {
  title: 'Sistema de Préstamos',
  description: 'Gestión de préstamos con amortización francesa, TEA 30%',
};

const uuidRespaldo = "(function(){var c=window.crypto;if(!c||typeof c.randomUUID==='function'||!c.getRandomValues)return;" +
  "c.randomUUID=function(){var b=c.getRandomValues(new Uint8Array(16)),h=[],i;b[6]=b[6]&15|64;b[8]=b[8]&63|128;" +
  "for(i=0;i<16;i++)h.push((b[i]+256).toString(16).slice(1));" +
  "return h.slice(0,4).join('')+'-'+h.slice(4,6).join('')+'-'+h.slice(6,8).join('')+'-'+h.slice(8,10).join('')+'-'+h.slice(10).join('');};})();";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        {/* Celulares anteriores a iOS 15.4 o Chrome 92 no tienen crypto.randomUUID; la caja lo usa para cada cobro. */}
        <script dangerouslySetInnerHTML={{__html: uuidRespaldo}} />
      </head>
      <body className={inter.variable}>{children}</body>
    </html>
  );
}
