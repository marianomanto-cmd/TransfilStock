import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "TransfilStock, demo", template: "%s en TransfilStock" },
  description: "Demo de un sistema de stock para taller metalúrgico. Todos los datos son inventados.",
  applicationName: "TransfilStock",
  robots: { index: false, follow: false },
  formatDetection: { telephone: false },
  appleWebApp: { capable: true, title: "TransfilStock", statusBarStyle: "default" },
};
export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function Raiz({ children }: { children: ReactNode }) {
  return (
    <html lang="es-AR">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
