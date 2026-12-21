import type { Metadata } from "next";
import { Inter, Raleway } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const raleway = Raleway({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-raleway",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Inovare Nova Jornada — Gestão de Escalas 42h/40h",
    template: "%s | Inovare Nova Jornada",
  },
  description:
    "Plataforma de gestão de escalas, simulação de jornada, cálculo de horas extras e geração de documentos trabalhistas para adequação à EC 141/2026 e Portaria MTE 2.141/2026. Desenvolvido para clientes da Inovare Contabilidade e Consultoria.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${raleway.variable}`}>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        {children}
        <Toaster
          richColors
          position="top-right"
          toastOptions={{
            classNames: {
              toast: "font-sans border-border shadow-lg",
            },
          }}
        />
      </body>
    </html>
  );
}
