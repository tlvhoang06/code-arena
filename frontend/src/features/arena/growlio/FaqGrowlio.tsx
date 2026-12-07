import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';

const FAQ = () => {
  const [scale, setScale] = useState(1);
  const [activeQuestion, setActiveQuestion] = useState(0);

  const faqs = [
    {
      question: 'What does an SMM agency do?',
      answer: 'We manage and grow your social media presence through strategy, content, advertising, community management, and performance tracking.'
    },
    {
      question: 'Which social platforms do you work with?',
      answer: 'We work across all major platforms including Instagram, TikTok, LinkedIn, Facebook, X (Twitter), and Pinterest to maximize your reach.'
    },
    {
      question: 'Can you create content for our brand?',
      answer: 'Yes, we have a dedicated creative team that produces high-quality photos, short-form videos, graphics, and written copy tailored to your brand voice.'
    },
    {
      question: 'Do you manage paid advertising?',
      answer: 'Absolutely. We design, launch, and optimize paid social campaigns to drive targeted traffic, leads, and conversions with a strong ROI.'
    },
    {
      question: 'How long does it take to see results?',
      answer: 'While early engagement spikes can happen in weeks, consistent brand growth and measurable ROI typically take 3 to 6 months of sustained strategy.'
    }
  ];

  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 768;
      setIsMobile(mobile);
      if (!mobile) {
        const availableWidth = window.innerWidth - 160; 
        let newScale = availableWidth / 1440;
        
        const availableHeight = window.innerHeight;
        const heightScale = availableHeight / 766;
        
        newScale = Math.min(newScale, heightScale);

        setScale(newScale);
      } else {
        setScale(1);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <>
      <style>{`
        .faq-section-wrapper {
          width: 100%;
          height: 100vh;
          background: var(--gr-canvas);
          display: flex;
          justify-content: center;
          align-items: center;
          overflow: hidden;
          font-family: 'Inter Tight', sans-serif;
        }

        .faq-container {
          width: 1440px;
          height: 766px;
          position: relative;
          transform-origin: center center;
          flex-shrink: 0;
        }

        .faq-header {
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          padding: 0px;
          gap: 20px;
          position: absolute;
          width: 844.16px;
          height: 182px;
          left: calc(50% - 844.16px/2);
          top: 80px;
        }

        .faq-tag {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 5px;
        }

        .faq-tag-dot {
          width: 8px;
          height: 8px;
          background: var(--gr-accent);
          border-radius: 2px;
        }

        .faq-tag-text {
          font-weight: 400;
          font-size: 18px;
          line-height: 24px;
          text-align: center;
          text-transform: capitalize;
          color: var(--gr-ink);
        }

        .faq-title-container {
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          gap: 16px;
          width: 100%;
        }

        .faq-title {
          font-family: 'Goudy Old Style', serif;
          font-weight: 700;
          font-size: 70px;
          line-height: 70px;
          text-align: center;
          letter-spacing: -0.02em;
          color: var(--gr-ink);
          margin: 0;
          width: 833px;
        }

        .faq-subtitle {
          font-weight: 400;
          font-size: 16px;
          line-height: 26px;
          text-align: center;
          text-transform: capitalize;
          color: var(--gr-ink-secondary);
          max-width: 600px;
          margin: 0;
        }

        .faq-content {
          display: flex;
          flex-direction: row;
          align-items: center;
          padding: 0px;
          gap: 20px;
          position: absolute;
          width: 1092px;
          height: 364px;
          left: 184px; 
          top: 322px;
        }

        .questions-card {
          width: 536px;
          height: 364px;
          background: var(--gr-band-bg);
          border: 1px solid var(--gr-band-border);
          border-radius: 16px;
          position: relative;
        }

        .questions-label {
          position: absolute;
          width: 81px;
          height: 30px;
          left: 30px;
          top: 30px;
          font-family: 'Goudy Old Style', serif;
          font-weight: 400;
          font-size: 20px;
          line-height: 30px;
          color: var(--gr-band-ink-muted);
          margin: 0;
        }

        .questions-list {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          padding: 0px;
          gap: 11px;
          position: absolute;
          width: 463px;
          height: 244px;
          left: 23px;
          top: 90px;
        }

        .question-item {
          font-family: 'Goudy Old Style', serif;
          font-weight: 400;
          font-size: 28px;
          line-height: 40px;
          color: var(--gr-band-ink);
          margin: 0;
          cursor: pointer;
          opacity: 0.55;
          transition: opacity 0.2s;
        }
        
        .question-item:hover {
          opacity: 0.85;
        }

        .question-item.active {
          opacity: 1;
          color: var(--gr-band-accent);
        }

        .answer-card {
          width: 536px;
          height: 364px;
          background: var(--gr-surface);
          border: 1px solid var(--gr-border);
          border-radius: 16px;
          position: relative;
        }

        .answer-label {
          position: absolute;
          height: 30px;
          left: 30px;
          top: 30px;
          font-family: 'Goudy Old Style', serif;
          font-weight: 400;
          font-size: 20px;
          line-height: 30px;
          color: var(--gr-ink-muted);
          margin: 0;
        }

        .answer-content {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          padding: 0px;
          gap: 11px;
          position: absolute;
          width: 438px;
          left: 30px;
          top: 90px;
        }

        .answer-title {
          font-family: 'Goudy Old Style', serif;
          font-weight: 400;
          font-size: 28px;
          line-height: 40px;
          color: var(--gr-ink);
          margin: 0;
        }

        .answer-text {
          font-weight: 400;
          font-size: 16px;
          line-height: 26px;
          color: var(--gr-ink-secondary);
          margin: 0;
        }

        .contact-cta {
          position: absolute;
          left: 0;
          top: 285px; /* Slightly adjusted to center vertically with button */
          width: 100%;
          padding: 0 20px 0 30px;
          box-sizing: border-box;
          display: flex;
          flex-direction: row;
          align-items: center;
          justify-content: space-between;
        }

        .contact-text {
          font-weight: 400;
          font-size: 16px;
          line-height: 26px;
          color: var(--gr-ink-secondary);
          margin: 0;
        }

        .contact-btn {
          display: flex;
          flex-direction: row;
          align-items: center;
          padding: 4px;
          gap: 2px;
          border: 1px solid var(--gr-accent);
          border-radius: 999px;
          cursor: pointer;
          transition: opacity 0.2s;
        }

        .contact-btn:hover {
          opacity: 0.8;
        }

        .contact-btn .btn-text-container {
          display: flex;
          flex-direction: row;
          align-items: center;
          padding: 6px 16px;
          background: var(--gr-accent);
          border-radius: 999px;
        }

        .contact-btn .btn-text {
          font-family: 'Goudy Old Style', serif;
          font-weight: 700;
          font-size: 16px;
          line-height: 26px;
          color: var(--gr-accent-fg);
          margin: 0;
          white-space: nowrap; /* Fixes text wrapping */
        }

        .contact-btn .btn-arrow-container {
          width: 38px;
          height: 38px;
          background: var(--gr-accent);
          border-radius: 999px;
          display: flex;
          justify-content: center;
          align-items: center;
        }
      `}</style>
      
      {isMobile ? (
        <div style={{ width: '100%', backgroundColor: 'var(--gr-canvas)', padding: '60px 20px', boxSizing: 'border-box' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px', marginBottom: '40px' }}>
            <div className="faq-tag">
              <div className="faq-tag-dot"></div>
              <div className="faq-tag-text">FAQ</div>
            </div>
            
            <motion.h2 
              className="faq-title"
              style={{ width: '100%', fontSize: '40px', lineHeight: '46px' }}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: false, amount: 0.5 }}
              variants={{
                visible: { transition: { staggerChildren: 0.05 } },
                hidden: {}
              }}
            >
              {"Everything You Need to Know".split(" ").map((word, i, arr) => (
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
            <motion.p className="faq-subtitle"
              style={{ width: '100%', maxWidth: '100%' }}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: false, amount: 0.5 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              We work closely with ambitious brands to create social strategies that make a real difference. Here’s what some of our clients say about working with us.
            </motion.p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%' }}>
            <div className="questions-card" style={{ width: '100%', height: 'auto', padding: '30px', minHeight: '300px', boxSizing: 'border-box' }}>
              <p className="questions-label" style={{ position: 'relative', left: 0, top: 0, marginBottom: '20px' }}>Questions</p>
              <div className="questions-list" style={{ position: 'relative', left: 0, top: 0, width: '100%', height: 'auto' }}>
                {faqs.map((faq, idx) => (
                  <p 
                    key={idx}
                    className={`question-item ${activeQuestion === idx ? 'active' : ''}`}
                    onClick={() => setActiveQuestion(idx)}
                    style={{ fontSize: '20px', lineHeight: '28px' }}
                  >
                    {faq.question}
                  </p>
                ))}
              </div>
            </div>

            <div className="answer-card" style={{ width: '100%', height: 'auto', padding: '30px', minHeight: '350px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxSizing: 'border-box' }}>
              <div>
                <p className="answer-label" style={{ position: 'relative', left: 0, top: 0, marginBottom: '20px' }}>Answer</p>
                <div className="answer-content" style={{ position: 'relative', left: 0, top: 0, width: '100%' }}>
                  <motion.h3 
                    className="answer-title"
                    style={{ fontSize: '24px', lineHeight: '32px' }}
                    key={`title-${activeQuestion}`}
                    initial="hidden"
                    animate="visible"
                    variants={{
                      visible: { transition: { staggerChildren: 0.02 } },
                      hidden: {}
                    }}
                  >
                    {faqs[activeQuestion].question.split(" ").map((word, i, arr) => (
                      <React.Fragment key={i}>
                        <span style={{ overflow: 'hidden', display: 'inline-flex', verticalAlign: 'bottom' }}>
                          <motion.span
                            variants={{
                              hidden: { y: '100%', opacity: 0 },
                              visible: { y: 0, opacity: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } }
                            }}
                          >
                            {word}
                          </motion.span>
                        </span>
                        {i < arr.length - 1 && ' '}
                      </React.Fragment>
                    ))}
                  </motion.h3>
                  
                  <motion.p 
                    className="answer-text"
                    key={`text-${activeQuestion}`}
                    initial="hidden"
                    animate="visible"
                    variants={{
                      visible: { transition: { staggerChildren: 0.01, delayChildren: 0.2 } },
                      hidden: {}
                    }}
                  >
                    {faqs[activeQuestion].answer.split(" ").map((word, i, arr) => (
                      <React.Fragment key={i}>
                        <span style={{ overflow: 'hidden', display: 'inline-flex', verticalAlign: 'bottom' }}>
                          <motion.span
                            variants={{
                              hidden: { y: '100%', opacity: 0 },
                              visible: { y: 0, opacity: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } }
                            }}
                          >
                            {word}
                          </motion.span>
                        </span>
                        {i < arr.length - 1 && ' '}
                      </React.Fragment>
                    ))}
                  </motion.p>
                </div>
              </div>
              
              <div className="contact-cta" style={{ position: 'relative', left: 0, top: 0, padding: 0, marginTop: '40px', flexWrap: 'wrap', gap: '15px', justifyContent: 'flex-start' }}>
                <p className="contact-text">Can't find what you're looking for?</p>
                
                <div className="contact-btn animated-btn">
                  <div className="btn-text-container">
                    <p className="btn-text">Contact Us</p>
                  </div>
                  <div className="btn-arrow-container">
                    <svg width="9" height="12" viewBox="0 0 9 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M1 1L7.5 6L1 11" stroke="var(--gr-accent-fg)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="2 2"/>
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="faq-section-wrapper">
          <div className="faq-container" style={{ transform: `scale(${scale})` }}>
        <div className="faq-header">
          <div className="faq-tag">
            <div className="faq-tag-dot"></div>
            <div className="faq-tag-text">FAQ</div>
          </div>
          <div className="faq-title-container">
            <motion.h2 
              className="faq-title"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: false, amount: 0.5 }}
              variants={{
                visible: { transition: { staggerChildren: 0.05 } },
                hidden: {}
              }}
            >
              {"Everything You Need to Know".split(" ").map((word, i, arr) => (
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
            <motion.p className="faq-subtitle"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: false, amount: 0.5 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              We work closely with ambitious brands to create social strategies that make a real difference. Here’s what some of our clients say about working with us.
            </motion.p>
          </div>
        </div>

        <div className="faq-content">
          <div className="questions-card">
            <p className="questions-label">Questions</p>
            <div className="questions-list">
              {faqs.map((faq, idx) => (
                <p 
                  key={idx}
                  className={`question-item ${activeQuestion === idx ? 'active' : ''}`}
                  onClick={() => setActiveQuestion(idx)}
                >
                  {faq.question}
                </p>
              ))}
            </div>
          </div>

          <div className="answer-card">
            <p className="answer-label">Answer</p>
            <div className="answer-content">
              <motion.h3 
                className="answer-title"
                key={`title-${activeQuestion}`}
                initial="hidden"
                animate="visible"
                variants={{
                  visible: { transition: { staggerChildren: 0.02 } },
                  hidden: {}
                }}
              >
                {faqs[activeQuestion].question.split(" ").map((word, i, arr) => (
                  <React.Fragment key={i}>
                    <span style={{ overflow: 'hidden', display: 'inline-flex', verticalAlign: 'bottom' }}>
                      <motion.span
                        variants={{
                          hidden: { y: '100%', opacity: 0 },
                          visible: { y: 0, opacity: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } }
                        }}
                      >
                        {word}
                      </motion.span>
                    </span>
                    {i < arr.length - 1 && ' '}
                  </React.Fragment>
                ))}
              </motion.h3>
              
              <motion.p 
                className="answer-text"
                key={`text-${activeQuestion}`}
                initial="hidden"
                animate="visible"
                variants={{
                  visible: { transition: { staggerChildren: 0.01, delayChildren: 0.2 } },
                  hidden: {}
                }}
              >
                {faqs[activeQuestion].answer.split(" ").map((word, i, arr) => (
                  <React.Fragment key={i}>
                    <span style={{ overflow: 'hidden', display: 'inline-flex', verticalAlign: 'bottom' }}>
                      <motion.span
                        variants={{
                          hidden: { y: '100%', opacity: 0 },
                          visible: { y: 0, opacity: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } }
                        }}
                      >
                        {word}
                      </motion.span>
                    </span>
                    {i < arr.length - 1 && ' '}
                  </React.Fragment>
                ))}
              </motion.p>
            </div>
            
            <div className="contact-cta">
              <p className="contact-text">Can't find what you're looking for?</p>
              
              <div className="contact-btn animated-btn">
                <div className="btn-text-container">
                  <p className="btn-text">Contact Us</p>
                </div>
                <div className="btn-arrow-container">
                  <svg width="9" height="12" viewBox="0 0 9 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M1 1L7.5 6L1 11" stroke="var(--gr-accent-fg)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="2 2"/>
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>

          </div>
        </div>
      )}
    </>
  );
};

export default FAQ;

