import {
  AboutStatsSection,
  ArenaFooter,
  FaqSection,
  HeroSection,
  ModesStackSection,
  ProcessSection,
} from './landing';

/**
 * Full-bleed 6-section CodeArena Hero landing page (from feature/fe-hero-page, harmonized to Tensor tokens).
 */
export function ArenaHeroPage() {
  return (
    <div className="-mx-4 -my-6 flex flex-col sm:-mx-6">
      <HeroSection />
      <AboutStatsSection />
      <ModesStackSection />
      <ProcessSection />
      <FaqSection />
      <ArenaFooter />
    </div>
  );
}
