import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: "SpiceCraft Kitchen — Admin Portal",
  description:
    "Admin dashboard for SpiceCraft Kitchen food delivery menu, categories, and settings.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
