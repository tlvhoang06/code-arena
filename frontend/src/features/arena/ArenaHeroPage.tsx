import { MotionConfig } from 'framer-motion';
import {
  AboutUsGrowlio,
  CaseStudiesGrowlio,
  FaqGrowlio,
  FooterGrowlio,
  HeaderGrowlio,
  OurProcessGrowlio,
  OurServicesGrowlio,
  PricingGrowlio,
  TestimonialsGrowlio,
  WhyChooseUsGrowlio,
} from './growlio';
import './growlio/growlioTheme.css';

/**
 * Full-bleed 10-section Growlio editorial Hero page from feature/fe-hero-page,
 * remapped to Tensor color tokens and hosted under AppShell's single header.
 */
export function ArenaHeroPage() {
  return (
    <MotionConfig reducedMotion="user">
      <div
        data-testid="arena-hero-page"
        lang="en"
        className="ca-growlio-root -mx-4 -my-6 flex flex-col overflow-x-clip sm:-mx-6"
      >
        <HeaderGrowlio />
        <div id="about" className="scroll-mt-14 ca-cv-auto">
          <AboutUsGrowlio />
        </div>
        <div id="services" className="scroll-mt-14 ca-cv-auto">
          <OurServicesGrowlio />
        </div>
        <div className="ca-cv-auto">
          <CaseStudiesGrowlio />
        </div>
        <div className="ca-cv-auto">
          <WhyChooseUsGrowlio />
        </div>
        <div id="process" className="scroll-mt-14 ca-cv-auto">
          <OurProcessGrowlio />
        </div>
        <div className="ca-cv-auto">
          <PricingGrowlio />
        </div>
        <div className="ca-cv-auto">
          <TestimonialsGrowlio />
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
