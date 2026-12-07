import React from 'react';
import { motion } from 'framer-motion';

const Pricing = () => {
  return (
    <section className="pricing-section">
      <style>{`
        .pricing-section {
          width: 100%;
          background: var(--gr-canvas);
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 80px 0;
          font-family: 'Inter Tight', sans-serif;
          position: relative;
        }

        .pricing-header {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 20px;
          margin-bottom: 60px;
        }

        .pricing-tag {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 5px;
        }

        .pricing-tag-dot {
          width: 8px;
          height: 8px;
          background: var(--gr-accent);
          border-radius: 2px;
        }

        .pricing-tag-text {
          font-weight: 400;
          font-size: 18px;
          line-height: 24px;
          text-align: center;
          text-transform: capitalize;
          color: var(--gr-ink);
        }

        .pricing-title-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 16px;
        }

        .pricing-title {
          font-family: 'Goudy Old Style', serif;
          font-weight: 700;
          font-size: 70px;
          line-height: 70px;
          text-align: center;
          letter-spacing: -0.02em;
          color: var(--gr-ink);
          margin: 0;
        }

        .pricing-subtitle {
          font-weight: 400;
          font-size: 16px;
          line-height: 26px;
          text-align: center;
          text-transform: capitalize;
          color: var(--gr-ink-secondary);
          max-width: 490px;
          margin: 0;
        }

        .pricing-cards {
          display: flex;
          flex-direction: column;
          gap: 20px;
          width: 899px;
        }

        .pricing-card {
          width: 100%;
          background: var(--gr-surface);
          border: 1px solid var(--gr-border);
          border-radius: 24px;
          display: flex;
          flex-direction: row;
          padding: 30px;
          position: relative;
          box-sizing: border-box;
          justify-content: space-between;
          transition: all 0.3s ease;
        }

        .pricing-card:hover {
          background: var(--gr-band-bg);
          border-color: var(--gr-band-border);
        }

        .pricing-card:hover .plan-name,
        .pricing-card:hover .price-amount,
        .pricing-card:hover .plan-description,
        .pricing-card:hover .included-title,
        .pricing-card:hover .feature-text {
          color: var(--gr-band-ink);
        }

        .pricing-card:hover .price-period {
          color: var(--gr-band-ink-muted);
        }

        .pricing-card:hover .feature-dot {
          background: var(--gr-band-accent);
        }

        .pricing-card:hover .get-started-btn {
          border-color: var(--gr-band-accent);
        }

        .pricing-card:hover .btn-text-container,
        .pricing-card:hover .btn-arrow-container {
          background: var(--gr-band-accent);
        }

        .pricing-card:hover .btn-text {
          color: var(--gr-band-accent-fg);
        }

        .pricing-card:hover .btn-arrow-container svg path,
        .pricing-card.enterprise .btn-arrow-container svg path {
          stroke: var(--gr-band-accent-fg);
        }
        
        .pricing-card.enterprise {
          background: var(--gr-band-bg);
          border: 1px solid var(--gr-band-border);
          color: var(--gr-band-ink);
        }

        .card-left {
          display: flex;
          flex-direction: column;
          gap: 20px;
          width: 324px;
        }

        .enterprise .card-left {
          width: 368px;
        }

        .plan-name {
          font-weight: 400;
          font-size: 18px;
          line-height: 24px;
          text-transform: capitalize;
          color: var(--gr-ink);
          margin: 0;
        }
        
        .enterprise .plan-name {
          color: var(--gr-band-ink);
        }

        .plan-price-container {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .price-row {
          display: flex;
          flex-direction: row;
          align-items: flex-end;
        }

        .price-amount {
          font-family: 'Goudy Old Style', serif;
          font-weight: 700;
          font-size: 40px;
          line-height: 50px;
          letter-spacing: -0.02em;
          color: var(--gr-ink);
          margin: 0;
        }
        
        .enterprise .price-amount {
          color: var(--gr-band-ink);
        }

        .price-period {
          font-weight: 400;
          font-size: 18px;
          line-height: 24px;
          text-align: center;
          text-transform: capitalize;
          color: var(--gr-ink-muted);
          margin: 0;
        }

        .enterprise .price-period {
          color: var(--gr-band-ink-muted);
        }

        .plan-description {
          font-weight: 400;
          font-size: 18px;
          line-height: 24px;
          text-transform: capitalize;
          color: var(--gr-ink-secondary);
          margin: 0;
        }
        
        .enterprise .plan-description {
          color: var(--gr-band-ink-muted);
        }

        .pricing-section .get-started-btn {
          display: flex;
          flex-direction: row;
          align-items: center;
          padding: 4px;
          gap: 2px;
          border: 1px solid var(--gr-accent);
          border-radius: 999px;
          width: max-content;
          cursor: pointer;
          margin-top: 50px;
        }

        .pricing-section .btn-text-container {
          display: flex;
          flex-direction: row;
          align-items: center;
          padding: 6px 16px;
          background: var(--gr-accent);
          border-radius: 999px;
        }

        .pricing-section .btn-text {
          font-family: 'Goudy Old Style', serif;
          font-weight: 700;
          font-size: 16px;
          line-height: 26px;
          color: var(--gr-accent-fg);
          margin: 0;
        }

        .pricing-section .btn-arrow-container {
          width: 38px;
          height: 38px;
          background: var(--gr-accent);
          border-radius: 999px;
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .pricing-card.enterprise .get-started-btn {
          border-color: var(--gr-band-accent);
        }

        .pricing-card.enterprise .btn-text-container,
        .pricing-card.enterprise .btn-arrow-container {
          background: var(--gr-band-accent);
        }

        .pricing-card.enterprise .btn-text {
          color: var(--gr-band-accent-fg);
        }

        .card-right {
          display: flex;
          flex-direction: column;
          gap: 20px;
          width: 188px;
        }

        .enterprise .card-right {
          width: 248px;
        }

        .included-title {
          font-weight: 500;
          font-size: 18px;
          line-height: 24px;
          text-transform: capitalize;
          color: var(--gr-ink);
          margin: 0;
        }
        
        .enterprise .included-title {
          color: var(--gr-band-ink);
        }

        .features-list {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .feature-item {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 5px;
        }

        .feature-dot {
          width: 8px;
          height: 8px;
          background: var(--gr-accent);
          border-radius: 2px;
        }
        
        .enterprise .feature-dot {
          background: var(--gr-band-accent);
        }

        .feature-text {
          font-weight: 400;
          font-size: 16px;
          line-height: 24px;
          text-align: center;
          text-transform: capitalize;
          color: var(--gr-ink-secondary);
          margin: 0;
        }
        
        .enterprise .feature-text {
          color: var(--gr-band-ink);
        }

        @media (max-width: 900px) {
          .pricing-section {
            padding: 60px 20px;
          }
          .pricing-cards {
            width: 100%;
          }
          .pricing-card {
            flex-direction: column;
            gap: 40px;
          }
          .card-left, .enterprise .card-left, .card-right, .enterprise .card-right {
            width: 100%;
          }
          .pricing-title {
            font-size: 40px;
            line-height: 46px;
          }
        }
      `}</style>

      <div className="pricing-header">
        <div className="pricing-tag">
          <div className="pricing-tag-dot"></div>
          <div className="pricing-tag-text">Pricing</div>
        </div>
        <div className="pricing-title-container">
          <motion.h2 
            className="pricing-title"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: false, amount: 0.5 }}
            variants={{
              visible: { transition: { staggerChildren: 0.05 } },
              hidden: {}
            }}
          >
            {"Plans for Every Stage".split(" ").map((word, i, arr) => (
              <React.Fragment key={i}>
                <span style={{ overflow: 'hidden', display: 'inline-flex', verticalAlign: 'bottom' }}>
                  <motion.span
                    variants={{
                      hidden: { y: '100%', opacity: 0 },
                      visible: { y: 0, opacity: 1, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } }
                    }}
                  >
                    {word}
                  </motion.span>
                </span>
                {i < arr.length - 1 && ' '}
              </React.Fragment>
            ))}
          </motion.h2>
          <motion.p className="pricing-subtitle"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.5 }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            Choose a plan that fits your brand today and scale your social media strategy as your business grows.
          </motion.p>
        </div>
      </div>

      <motion.div 
        className="pricing-cards"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: false, amount: 0.1 }}
        variants={{
          visible: { transition: { staggerChildren: 0.2 } },
          hidden: {}
        }}
      >
        {/* Starter Plan */}
        <motion.div 
          className="pricing-card"
          variants={{
            hidden: { opacity: 0, y: 50 },
            visible: { opacity: 1, y: 0, transition: { duration: 0.5 } }
          }}
        >
          <div className="card-left">
            <h3 className="plan-name">Starter</h3>
            <div className="plan-price-container">
              <div className="price-row">
                <p className="price-amount">$499</p>
                <p className="price-period">/ month</p>
              </div>
              <p className="plan-description">For brands building their social presence.</p>
            </div>
            <div className="get-started-btn animated-btn">
              <div className="btn-text-container">
                <p className="btn-text">Get Started</p>
              </div>
              <div className="btn-arrow-container">
                <svg width="9" height="12" viewBox="0 0 9 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M1 1L7.5 6L1 11" stroke="var(--gr-accent-fg)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="2 2"/>
                </svg>
              </div>
            </div>
          </div>
          <div className="card-right">
            <h4 className="included-title">What’s included</h4>
            <div className="features-list">
              <div className="feature-item">
                <div className="feature-dot"></div>
                <p className="feature-text">2 Social Platforms</p>
              </div>
              <div className="feature-item">
                <div className="feature-dot"></div>
                <p className="feature-text">12 Posts / Month</p>
              </div>
              <div className="feature-item">
                <div className="feature-dot"></div>
                <p className="feature-text">5 Target Audiences</p>
              </div>
              <div className="feature-item">
                <div className="feature-dot"></div>
                <p className="feature-text">3 Engagement Strategies</p>
              </div>
              <div className="feature-item">
                <div className="feature-dot"></div>
                <p className="feature-text">1 Content Calendar</p>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Professional Plan */}
        <motion.div 
          className="pricing-card"
          variants={{
            hidden: { opacity: 0, y: 50 },
            visible: { opacity: 1, y: 0, transition: { duration: 0.5 } }
          }}
        >
          <div className="card-left">
            <h3 className="plan-name">Professional</h3>
            <div className="plan-price-container">
              <div className="price-row">
                <p className="price-amount">$999</p>
                <p className="price-period">/ month</p>
              </div>
              <p className="plan-description">For brands ready to grow consistently.</p>
            </div>
            <div className="get-started-btn animated-btn">
              <div className="btn-text-container">
                <p className="btn-text">Get Started</p>
              </div>
              <div className="btn-arrow-container">
                <svg width="9" height="12" viewBox="0 0 9 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M1 1L7.5 6L1 11" stroke="var(--gr-accent-fg)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="2 2"/>
                </svg>
              </div>
            </div>
          </div>
          <div className="card-right">
            <h4 className="included-title">What’s included</h4>
            <div className="features-list">
              <div className="feature-item">
                <div className="feature-dot"></div>
                <p className="feature-text">4 Social Platforms</p>
              </div>
              <div className="feature-item">
                <div className="feature-dot"></div>
                <p className="feature-text">25 Posts / Month</p>
              </div>
              <div className="feature-item">
                <div className="feature-dot"></div>
                <p className="feature-text">10 Target Audiences</p>
              </div>
              <div className="feature-item">
                <div className="feature-dot"></div>
                <p className="feature-text">6 Engagement Strategies</p>
              </div>
              <div className="feature-item">
                <div className="feature-dot"></div>
                <p className="feature-text">2 Content Calendars</p>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Enterprise Plan */}
        <motion.div 
          className="pricing-card enterprise"
          variants={{
            hidden: { opacity: 0, y: 50 },
            visible: { opacity: 1, y: 0, transition: { duration: 0.5 } }
          }}
        >
          <div className="card-left">
            <h3 className="plan-name">Enterprise</h3>
            <div className="plan-price-container">
              <div className="price-row">
                <p className="price-amount">$1999</p>
                <p className="price-period">/ month</p>
              </div>
              <p className="plan-description">looking for a complete social growth solution.</p>
            </div>
            <div className="get-started-btn animated-btn">
              <div className="btn-text-container">
                <p className="btn-text">Get Started</p>
              </div>
              <div className="btn-arrow-container">
                <svg width="9" height="12" viewBox="0 0 9 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M1 1L7.5 6L1 11" stroke="var(--gr-accent-fg)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="2 2"/>
                </svg>
              </div>
            </div>
          </div>
          <div className="card-right">
            <h4 className="included-title">What’s included</h4>
            <div className="features-list">
              <div className="feature-item">
                <div className="feature-dot"></div>
                <p className="feature-text">Unlimited Social Platforms</p>
              </div>
              <div className="feature-item">
                <div className="feature-dot"></div>
                <p className="feature-text">50 Posts / Month</p>
              </div>
              <div className="feature-item">
                <div className="feature-dot"></div>
                <p className="feature-text">Unlimited Target Audiences</p>
              </div>
              <div className="feature-item">
                <div className="feature-dot"></div>
                <p className="feature-text">Advanced Engagement Strategies</p>
              </div>
              <div className="feature-item">
                <div className="feature-dot"></div>
                <p className="feature-text">Custom Content Calendars</p>
              </div>
            </div>
          </div>
        </motion.div>

      </motion.div>
    </section>
  );
};

export default Pricing;

