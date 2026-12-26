import Hero from "@/components/Hero";
import Portal from "@/components/Portal";
import Deck from "@/components/Deck";
import About from "@/components/About";
import Timeline from "@/components/Timeline";
import Gallery from "@/components/Gallery";
import Finale from "@/components/Finale";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <>
      <main>
        <Hero />
        <About />
        <Portal />
        <Deck />
        <Finale />
        <Timeline />
        <Gallery />
      </main>
      <Footer />
    </>
  );
}
