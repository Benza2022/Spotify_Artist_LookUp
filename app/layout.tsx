
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Spotify Artist Lookup",
  description: "Explore Spotify artists and their statistics."
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
