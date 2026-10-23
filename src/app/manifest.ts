import type { MetadataRoute } from "next";
import { SHOP } from "@/config/shop";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SHOP.name,
    short_name: SHOP.shortName,
    description: SHOP.tagline,
    // Opening the installed app goes straight to the shop's home screen
    start_url: "/admin",
    scope: "/",
    display: "standalone",
    background_color: "#eef3f1",
    theme_color: "#0b7a6e",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
