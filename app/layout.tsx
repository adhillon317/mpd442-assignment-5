import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Print Master",
  description: "Drop a 3D model. Code measures it, an AI team picks print settings, and one row is saved.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
