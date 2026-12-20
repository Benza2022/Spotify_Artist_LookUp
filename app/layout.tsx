import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dreamfest — Build Your Dream Music Festival",
  description: "Book Spotify artists with a monthly listener budget and create your dream festival schedule."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
