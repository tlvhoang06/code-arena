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
        <AboutUsGrowlio />
        <OurServicesGrowlio />
        <CaseStudiesGrowlio />
        <WhyChooseUsGrowlio />
        <OurProcessGrowlio />
        <PricingGrowlio />
        <TestimonialsGrowlio />
        <FaqGrowlio />
        <FooterGrowlio />
      </div>
    </MotionConfig>
  );
}
