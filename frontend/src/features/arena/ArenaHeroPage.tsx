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
        className="ca-growlio-root -mx-4 -my-6 flex flex-col overflow-x-clip sm:-mx-6"
      >
        <HeaderGrowlio />
        <div id="about" className="scroll-mt-14">
          <AboutUsGrowlio />
        </div>
        <div id="services" className="scroll-mt-14">
          <OurServicesGrowlio />
        </div>
        <CaseStudiesGrowlio />
        <WhyChooseUsGrowlio />
        <div id="process" className="scroll-mt-14">
          <OurProcessGrowlio />
        </div>
        <PricingGrowlio />
        <TestimonialsGrowlio />
        <div id="faq" className="scroll-mt-14">
          <FaqGrowlio />
        </div>
        <FooterGrowlio />
      </div>
    </MotionConfig>
  );
}
