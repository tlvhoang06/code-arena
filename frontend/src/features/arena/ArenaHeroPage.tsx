import { MotionConfig } from 'framer-motion';
import {
  AboutUsGrowlio,
  FaqGrowlio,
  FooterGrowlio,
  HeaderGrowlio,
  OurProcessGrowlio,
  OurServicesGrowlio,
} from './growlio';
import './growlio/growlioTheme.css';

/**
 * Full-bleed 6-section CodeArena Hero showcase, synced to active palette tokens
 * and hosted under AppShell's single header.
 */
export function ArenaHeroPage() {
  return (
    <MotionConfig reducedMotion="user">
      <div
        data-testid="arena-hero-page"
        lang="vi"
        className="ca-growlio-root -mx-4 -my-6 flex flex-col overflow-x-clip sm:-mx-6"
      >
        <HeaderGrowlio />
        <div id="about" className="scroll-mt-14 ca-cv-auto">
          <AboutUsGrowlio />
        </div>
        <div id="services" className="scroll-mt-14">
          <OurServicesGrowlio />
        </div>
        <div id="process" className="scroll-mt-14 ca-cv-auto">
          <OurProcessGrowlio />
        </div>
        <div id="faq" className="scroll-mt-14 ca-cv-auto">
          <FaqGrowlio />
        </div>
        <div className="ca-cv-auto">
          <FooterGrowlio />
        </div>
      </div>
    </MotionConfig>
  );
}
