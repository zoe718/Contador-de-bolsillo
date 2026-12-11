import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const TITULO = "Contador de bolsillo: ¿tu ticket es deducible?";
const DESCRIPCION =
  "Tómale foto a tu ticket y en segundos sabes si es deducible ante el SAT, por qué, y qué hacer hoy para no perder el gasto.";

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRIPCION,
  applicationName: "Contador de bolsillo",
  openGraph: { title: TITULO, description: DESCRIPCION, locale: "es_MX", type: "website" },
};

export const viewport: Viewport = {
  themeColor: "#f3efe6",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-MX"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
