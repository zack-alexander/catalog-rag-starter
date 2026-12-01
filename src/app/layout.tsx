import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Syne, Figtree } from "next/font/google";
import "./globals.css";

const display = Syne({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "600", "700", "800"],
});

const body = Figtree({
  subsets: ["latin"],
  variable: "--font-body",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "catalog-rag-starter — Catalog Search & Price Match",
  description:
    "Grounded CRE catalog search plus a deterministic clothing-first Price Match engine with live-vs-ad conflict disclosure.",
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
