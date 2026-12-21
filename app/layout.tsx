import type { Metadata } from "next";
import "@fontsource-variable/nunito";
import "@fontsource-variable/nunito-sans";
import "@fontsource/monoton";
import "@fontsource/bebas-neue";
import "@fontsource/orbitron/700.css";
import "@fontsource/archivo-black";
import "@fontsource/rye";
import "@fontsource/playfair-display/700.css";
import "@fontsource/fraunces/700.css";
import "@fontsource/oswald/700.css";
import "@fontsource/cinzel/700.css";
import "./globals.css";
export const metadata: Metadata = {
  title: "ConcertLe — Build Your Own Music Festival",
  description: "Book artists with a monthly listener budget, design the perfect festival, and challenge your friends to match your lineup."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
