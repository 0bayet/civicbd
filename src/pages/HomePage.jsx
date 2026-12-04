import Hero from "@/components/home/Hero";
import StatsBand from "@/components/home/StatsBand";
import TrackReportBar from "@/components/home/TrackReportBar";
import HomeDashboard from "@/components/home/HomeDashboard";
import CategoryGrid from "@/components/home/CategoryGrid";
import ImpactShowcase from "@/components/home/ImpactShowcase";
import HowItWorks from "@/components/home/HowItWorks";
import Divisions from "@/components/home/Divisions";
import CivicHeroes from "@/components/home/CivicHeroes";
import Faq from "@/components/home/Faq";
import usePageTitle from "@/hooks/usePageTitle";

export default function HomePage() {
  usePageTitle();
  return (
    <>
      <Hero />
      <StatsBand />
      <TrackReportBar />
      <HomeDashboard />
      <ImpactShowcase />
      <CategoryGrid />
      <HowItWorks />
      <Divisions />
      <CivicHeroes />
      <Faq />
    </>
  );
}
