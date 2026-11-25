import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "catalog-rag-starter — Deterministic + Grounded Catalog Search",
  description:
    "Reference implementation pairing conservative domain-ontology search, source precedence, and tool-calling RAG.",
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
