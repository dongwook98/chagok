import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "차곡",
    short_name: "차곡",
    description: "소상공인을 위한 무료 매장 운영 관리 웹앱",
    lang: "ko",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#F3F4F2",
    theme_color: "#0E8A60",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
