import type { Metadata } from "next";
import "@fontsource/reggae-one/400.css";
import "@fontsource/urbanist/400.css";
import "@fontsource/urbanist/700.css";
import "lenis/dist/lenis.css";
import "./globals.css";
import Backdrop from "@/components/Backdrop";
import Petals from "@/components/Petals";
import Nav from "@/components/Nav";
import SmoothScroll from "@/components/SmoothScroll";
import LoadingScreen from "@/components/LoadingScreen";

export const metadata: Metadata = {
  title: { default: "E-Weekend '27 | JU Entrepreneurship Cell", template: "%s | E-Weekend '27" },
  description: "Jadavpur University's Entrepreneurship Weekend: PitchGenix, Technokraft, Corporate Devs and Data Binge.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <LoadingScreen />
        <Backdrop />
        <Petals />
        <Nav />
        {children}
        <SmoothScroll />
      </body>
    </html>
  );
}
