import { CreatorCallToAction } from "../components/home/creator-cta";
import { DiscoveryFeed } from "../components/home/discovery-feed";
import { DiscoveryStats } from "../components/home/discovery-stats";
import { HeroSection } from "../components/home/hero-section";

export default function HomePage() {
  return (
    <div className="home-page">
      <HeroSection />
      <DiscoveryStats />
      <DiscoveryFeed />
      <CreatorCallToAction />
    </div>
  );
}
