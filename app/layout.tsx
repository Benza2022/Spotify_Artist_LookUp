import type { Metadata } from "next";
import "@fontsource-variable/nunito";
import "@fontsource-variable/nunito-sans";
import "./globals.css";
export const metadata: Metadata = {
  title: "ConcertLe — Build Your Own Music Festival",
  description: "Book artists with a monthly listener budget, design the perfect festival, and challenge your friends to match your lineup."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
