import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TransfilStock, demo",
    short_name: "TransfilStock",
    description: "Demo de un sistema de stock, con datos inventados.",
    lang: "es-AR",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f5f4",
    theme_color: "#ffffff",
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
