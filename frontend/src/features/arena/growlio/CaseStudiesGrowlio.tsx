import React, { useState, useEffect, useRef } from 'react';
import { motion, useMotionValue, useTransform, animate } from 'framer-motion';

const AnimatedMetric = ({ metric, index, studyIndex }: { metric: string, index: number, studyIndex: number }) => {
  const match = metric.match(/^([^\d]*)(\d+)(.*)$/);
  
  if (match) {
    const prefix = match[1];
    const value = parseInt(match[2], 10);
    const suffix = match[3];

    const count = useMotionValue(0);
    const rounded = useTransform(count, Math.round);

    useEffect(() => {
      count.set(0);
      const timeout = setTimeout(() => {
        animate(count, value, { duration: 1.2, ease: 'easeOut' });
      }, 100 + index * 100);
      return () => {
        clearTimeout(timeout);
        count.stop();
      };
    }, [value, index, studyIndex, count]);

    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap' }}>
        {prefix}<motion.span>{rounded}</motion.span>{suffix}
      </span>
    );
  }

  return <span>{metric}</span>;
};

const CaseStudy = () => {
  const [scale, setScale] = useState(1);
  const [activeStudyIndex, setActiveStudyIndex] = useState(0);
  
  const navRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);

  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 768;
      setIsMobile(mobile);
      if (mobile) {
        setScale(1);
      } else {
        const screenWidth = window.innerWidth;
        const baseWidth = 1600;
        let newScale = screenWidth / baseWidth;
        if (newScale > 1.2) newScale = 1.2;
        setScale(newScale);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const caseStudiesData = [
    {
      name: 'Velora - Fashion',
      logo: 'Velora',
      description: 'We Helped Velora Build A Consistent Social Presence With Scroll-Stopping Content And Targeted Ad Campaigns, Resulting In Higher Engagement, Wider Reach, And A Significant Increase In Sales.',
      metrics: ['+185% - Engagement', '+320% - Reach', '+240% - Sales']
    },
    {
      name: 'NourishCo - Food',
      logo: 'NourishCo',
      description: 'NourishCo partnered with us to redesign their brand messaging and launch a multi-platform social media campaign, driving unprecedented organic growth and brand loyalty.',
      metrics: ['+150% - Engagement', '+210% - Reach', '+190% - Sales']
    },
    {
      name: 'LumaSkin - Beauty',
      logo: 'LumaSkin',
      description: 'Through influencer partnerships and a visually stunning content strategy, LumaSkin achieved record-breaking conversions during their summer product launch.',
      metrics: ['+200% - Engagement', '+400% - Reach', '+310% - Sales']
    },
    {
      name: 'Techora - Technology',
      logo: 'Techora',
      description: 'We positioned Techora as a thought leader in the B2B SaaS space with educational video content and highly targeted LinkedIn campaigns.',
      metrics: ['+120% - Leads', '+180% - Reach', '+145% - Signups']
    },
    {
      name: 'Rideon - Automotive',
      logo: 'Rideon',
      description: 'Rideon experienced a massive surge in dealership visits following our localized social media ad campaigns highlighting their new electric vehicle lineup.',
      metrics: ['+220% - Engagement', '+280% - Reach', '+170% - Visits']
    }
  ];

  const activeData = caseStudiesData[activeStudyIndex];

  const renderLogos = () => (
    <>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <span style={{ fontFamily: 'Arial, sans-serif', fontWeight: 700, fontSize: '22px', color: 'var(--gr-ink)', letterSpacing: '-0.5px' }}>Klarna</span>
        <div style={{ width: '4px', height: '4px', backgroundColor: 'var(--gr-ink)', borderRadius: '50%', marginLeft: '2px', alignSelf: 'flex-end', marginBottom: '6px' }}></div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', position: 'relative', marginTop: '-4px' }}>
        <span style={{ fontFamily: 'Arial, sans-serif', fontWeight: 700, fontSize: '24px', color: 'var(--gr-ink)', letterSpacing: '-1px', lineHeight: '22px' }}>amazon</span>
        <svg viewBox="0 0 100 30" width="60" height="18" style={{ position: 'absolute', bottom: '-12px', left: '2px' }}>
          <path d="M 0 15 Q 30 30 70 10 Q 55 25 80 15 Q 85 5 95 0 Q 95 15 80 20 Q 55 35 0 15 Z" fill="var(--gr-ink)" />
        </svg>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <div style={{ width: '22px', height: '22px', border: '2px solid var(--gr-ink)', borderRadius: '4px', display: 'flex', justifyContent: 'center', alignItems: 'center', position: 'relative' }}>
          <span style={{ fontFamily: 'Arial, sans-serif', fontWeight: 700, fontSize: '14px', color: 'var(--gr-ink)', marginTop: '1px' }}>N</span>
        </div>
        <span style={{ fontFamily: "'Inter Tight', sans-serif", fontWeight: 500, fontSize: '20px', color: 'var(--gr-ink)', letterSpacing: '-0.5px' }}>Notion</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px', width: '20px', height: '20px' }}>
          <div style={{ backgroundColor: 'var(--gr-ink)' }}></div>
          <div style={{ backgroundColor: 'var(--gr-ink)' }}></div>
          <div style={{ backgroundColor: 'var(--gr-ink)' }}></div>
          <div style={{ backgroundColor: 'var(--gr-ink)' }}></div>
        </div>
        <span style={{ fontFamily: '"Segoe UI", Arial, sans-serif', fontWeight: 600, fontSize: '20px', color: 'var(--gr-ink)', letterSpacing: '-0.5px' }}>Microsoft</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--gr-ink)" strokeWidth="1.5"><circle cx="12" cy="12" r="10"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/><path d="M2 12h20"/></svg>
        <span style={{ fontFamily: "'Inter Tight', sans-serif", fontWeight: 500, fontSize: '15px', color: 'var(--gr-ink)', letterSpacing: '2.5px' }}>MERCURY</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="var(--gr-ink)">
          <path d="M12 2L24 22H0L12 2Z" />
        </svg>
        <span style={{ fontFamily: "'Inter Tight', sans-serif", fontWeight: 700, fontSize: '20px', color: 'var(--gr-ink)', letterSpacing: '-0.5px' }}>Vercel</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center' }}>
        <span style={{ fontFamily: 'Arial, sans-serif', fontWeight: 800, fontSize: '20px', color: 'var(--gr-ink)', letterSpacing: '0px' }}>GROUPON</span>
      </div>
    </>
  );

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!navRef.current) return;
    setIsDragging(true);
    setStartX(e.pageX - navRef.current.offsetLeft);
    setScrollLeft(navRef.current.scrollLeft);
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !navRef.current) return;
    e.preventDefault();
    const x = e.pageX - navRef.current.offsetLeft;
    const walk = (x - startX) * 1.5;
    navRef.current.scrollLeft = scrollLeft - walk;
  };

  if (isMobile) {
    return (
      <div style={{ width: '100%', backgroundColor: 'var(--gr-canvas)', padding: '60px 20px', boxSizing: 'border-box' }}>
        <style>
          {`
            @keyframes scrollMarquee {
              0% { transform: translateX(0); }
              100% { transform: translateX(-50%); }
            }
            .hide-scrollbar::-webkit-scrollbar {
              display: none;
            }
            .hide-scrollbar {
              -ms-overflow-style: none;
              scrollbar-width: none;
            }
          `}
        </style>
        {/* Header Section */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px', marginBottom: '40px' }}>
          <div style={styles.pillRow}>
            <div style={styles.pillSquare}></div>
            <span style={styles.pillText}>Case studies</span>
          </div>
          <motion.h2 
            style={{ ...styles.mainTitle, width: '100%', fontSize: '36px', lineHeight: '42px' }}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: false, amount: 0.5 }}
            variants={{
              visible: { transition: { staggerChildren: 0.05 } },
              hidden: {}
            }}
          >
            {"Real Work. Real Growth.".split(" ").map((word, i, arr) => (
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
          <motion.p style={{ ...styles.subTitle, width: '100%', textAlign: 'center' }}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.5 }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            Explore How We Help Brands Turn Creative Ideas And Smart Social Strategies Into Measurable Results.
          </motion.p>
        </div>

        {/* Content Wrapper */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Top Nav Bar */}
          <div 
            ref={navRef}
            style={{ 
              ...styles.navBar, 
              width: '100%',
              padding: '12px 16px',
              height: 'auto',
              cursor: isDragging ? 'grabbing' : 'grab' 
            }} 
            className="hide-scrollbar"
            onMouseDown={handleMouseDown}
            onMouseLeave={handleMouseLeave}
            onMouseUp={handleMouseUp}
            onMouseMove={handleMouseMove}
          >
            {caseStudiesData.map((pill, index) => {
              const isActive = index === activeStudyIndex;
              return (
                <div 
                  key={index}
                  onClick={() => setActiveStudyIndex(index)}
                  style={{ 
                    ...styles.navPill, 
                    backgroundColor: isActive ? 'var(--gr-accent)' : 'var(--gr-canvas-alt)',
                    color: isActive ? 'var(--gr-accent-fg)' : 'var(--gr-ink)',
                    fontSize: '16px',
                    padding: '8px 16px'
                  }}
                >
                  {pill.name}
                </div>
              );
            })}
          </div>

          {/* Top Card Stacked */}
          <motion.div 
            style={{ width: '100%', backgroundColor: 'var(--gr-surface)', borderRadius: '24px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px', boxSizing: 'border-box' }}
            initial={{ opacity: 0, y: 100 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.1 }}
            transition={{ duration: 0.6 }}
          >
            <div style={{ width: '100%', aspectRatio: '16/9', borderRadius: '16px', overflow: 'hidden', backgroundColor: 'var(--gr-elevated)' }} />

            <div>
              <h3 style={{ ...styles.cardLogoText, fontSize: '28px', marginBottom: '16px' }}>{activeData.logo}</h3>
              <motion.div 
                key={`desc-mobile-${activeStudyIndex}`}
                style={{ ...styles.cardDescription, fontSize: '16px', lineHeight: '24px', marginBottom: '20px' }}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: false }}
                variants={{
                  visible: { transition: { staggerChildren: 0.02 } },
                  hidden: {}
                }}
              >
                {activeData.description.split(" ").map((word, i, arr) => (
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
              </motion.div>
              <motion.div 
                key={`metrics-mobile-${activeStudyIndex}`}
                style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false }}
                transition={{ duration: 0.4, delay: 0.1 }}
              >
                {activeData.metrics.map((metric, idx) => (
                  <div key={idx} style={{ ...styles.metricPill, fontSize: '14px', padding: '6px 12px' }}>
                    <AnimatedMetric metric={metric} index={idx} studyIndex={activeStudyIndex} />
                  </div>
                ))}
              </motion.div>
            </div>
          </motion.div>

          {/* Logo Marquee Bar */}
          <div style={{ ...styles.logoBarWrapper, width: '100%' }}>
            <div style={styles.logoBarScroller}>
              <div style={styles.marqueeTrack}>
                {renderLogos()}
              </div>
              <div style={styles.marqueeTrack}>
                {renderLogos()}
              </div>
            </div>
          </div>

          {/* Bottom Card Stacked */}
          <motion.div 
            style={{ width: '100%', aspectRatio: '16/9', borderRadius: '24px', overflow: 'hidden', marginTop: '10px' }}
            initial={{ opacity: 0, y: 100 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.1 }}
            transition={{ duration: 0.6 }}
          >
             <div
               aria-label="Case study demo placeholder"
               style={{ width: '100%', height: '100%', backgroundColor: 'var(--gr-elevated)' }}
             />
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.fullWidthWrapper}>
      <style>
        {`
          @keyframes scrollMarquee {
            0% { transform: translateX(0); }
            100% { transform: translateX(-50%); }
          }
          .hide-scrollbar::-webkit-scrollbar {
            display: none;
          }
          .hide-scrollbar {
            -ms-overflow-style: none;
            scrollbar-width: none;
          }
        `}
      </style>
      <div style={{ 
        ...styles.container, 
        transform: `scale(${scale})`,
        marginBottom: `${-1593 * (1 - scale)}px`
      }}>
        
        {/* Header Section */}
        <div style={styles.headerFrame}>
          <div style={styles.pillRow}>
            <div style={styles.pillSquare}></div>
            <span style={styles.pillText}>Case studies</span>
          </div>

          <div style={styles.titleGroup}>
            <motion.h2 
              style={styles.mainTitle}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: false, amount: 0.5 }}
              variants={{
                visible: { transition: { staggerChildren: 0.05 } },
                hidden: {}
              }}
            >
              {"Real Work. Real Growth.".split(" ").map((word, i, arr) => (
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
            <motion.p style={styles.subTitle}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: false, amount: 0.5 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              Explore How We Help Brands Turn Creative Ideas And Smart Social Strategies Into Measurable Results.
            </motion.p>
          </div>
        </div>

        {/* Content Wrapper */}
        <div style={styles.contentWrapper}>
          
          {/* Top Nav Bar */}
          <div 
            ref={navRef}
            style={{ 
              ...styles.navBar, 
              cursor: isDragging ? 'grabbing' : 'grab' 
            }} 
            className="hide-scrollbar"
            onMouseDown={handleMouseDown}
            onMouseLeave={handleMouseLeave}
            onMouseUp={handleMouseUp}
            onMouseMove={handleMouseMove}
          >
            {caseStudiesData.map((pill, index) => {
              const isActive = index === activeStudyIndex;
              return (
                <div 
                  key={index}
                  onClick={() => setActiveStudyIndex(index)}
                  style={{ 
                    ...styles.navPill, 
                    backgroundColor: isActive ? 'var(--gr-accent)' : 'var(--gr-canvas-alt)',
                    color: isActive ? 'var(--gr-accent-fg)' : 'var(--gr-ink)'
                  }}
                >
                  {pill.name}
                </div>
              );
            })}
          </div>

          {/* Top Card */}
          <motion.div 
            style={styles.topCard}
            initial={{ opacity: 0, y: 100 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.1 }}
            transition={{ duration: 0.6 }}
          >
            
            <div style={styles.cardMainImageWrapper}>
              <div style={{ width: '100%', height: '100%', backgroundColor: 'var(--gr-elevated)', borderRadius: '16px' }} />
            </div>

            <div style={styles.cardLogoWrapper}>
              <h3 style={styles.cardLogoText}>{activeData.logo}</h3>
            </div>

            <div style={styles.cardTextGroup}>
              <motion.div 
                key={`desc-desktop-${activeStudyIndex}`}
                style={styles.cardDescription}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: false }}
                variants={{
                  visible: { transition: { staggerChildren: 0.02 } },
                  hidden: {}
                }}
              >
                {activeData.description.split(" ").map((word, i, arr) => (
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
              </motion.div>

              <motion.div 
                key={`metrics-desktop-${activeStudyIndex}`}
                style={styles.metricsRow}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false }}
                transition={{ duration: 0.4, delay: 0.1 }}
              >
                {activeData.metrics.map((metric, idx) => (
                  <div key={idx} style={styles.metricPill}>
                    <AnimatedMetric metric={metric} index={idx} studyIndex={activeStudyIndex} />
                  </div>
                ))}
              </motion.div>
            </div>

          </motion.div>

          {/* Logo Marquee Bar */}
          <div style={styles.logoBarWrapper}>
            <div style={styles.logoBarScroller}>
              <div style={styles.marqueeTrack}>
                {renderLogos()}
              </div>
              <div style={styles.marqueeTrack}>
                {renderLogos()}
              </div>
            </div>
          </div>

          {/* Bottom Card */}
          <motion.div 
            style={styles.bottomCard}
            initial={{ opacity: 0, y: 100 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.1 }}
            transition={{ duration: 0.6 }}
          >
             <div
               aria-label="Case study demo placeholder"
               style={{ width: '100%', height: '100%', backgroundColor: 'var(--gr-elevated)', borderRadius: '24px' }}
             />
          </motion.div>

        </div>

      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  fullWidthWrapper: {
    width: '100%',
    minHeight: '100vh',
    backgroundColor: 'var(--gr-canvas)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'flex-start',
    overflow: 'hidden',
  },
  container: {
    width: '1600px',
    height: '1593px',
    position: 'relative',
    transformOrigin: 'top center',
    flexShrink: 0, 
  },
  headerFrame: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '20px',
    position: 'absolute',
    width: '844px',
    height: '182px',
    left: '50%',
    transform: 'translateX(-50%)',
    top: '80px',
  },
  pillRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: '5px',
    width: '115px',
    height: '24px',
  },
  pillSquare: {
    width: '8px',
    height: '8px',
    backgroundColor: 'var(--gr-accent)',
    borderRadius: '2px',
  },
  pillText: {
    fontFamily: "'Inter Tight', sans-serif",
    fontWeight: 400,
    fontSize: '18px',
    lineHeight: '24px',
    textAlign: 'center',
    textTransform: 'capitalize',
    color: 'var(--gr-ink)',
  },
  titleGroup: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '16px',
    width: '844px',
    height: '138px',
  },
  mainTitle: {
    fontFamily: "'Goudy Old Style', 'Goudy Bookletter 1911', serif",
    fontWeight: 700,
    fontSize: '70px',
    lineHeight: '70px',
    textAlign: 'center',
    letterSpacing: '-0.02em',
    color: 'var(--gr-ink)',
    margin: 0,
    width: '695px',
  },
  subTitle: {
    fontFamily: "'Inter Tight', sans-serif",
    fontWeight: 400,
    fontSize: '16px',
    lineHeight: '26px',
    textAlign: 'center',
    textTransform: 'capitalize',
    color: 'var(--gr-ink)',
    margin: 0,
    width: '516px',
  },
  contentWrapper: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '9px',
    position: 'absolute',
    width: '945px',
    height: '1191px',
    left: '50%',
    transform: 'translateX(-50%)',
    top: '322px',
  },
  navBar: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start', // allow it to scroll from left
    gap: '10px',
    width: '945px',
    height: '72px',
    backgroundColor: 'var(--gr-surface)',
    borderRadius: '999px',
    flexShrink: 0,
    padding: '0 20px',
    overflowX: 'auto',
    boxSizing: 'border-box',
    userSelect: 'none',
  },
  navPill: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    padding: '6px 16px',
    borderRadius: '999px',
    fontFamily: "'Inter Tight', sans-serif",
    fontWeight: 400,
    fontSize: '20px',
    lineHeight: '28px',
    textTransform: 'capitalize',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    transition: 'all 0.2s ease-in-out',
  },
  topCard: {
    width: '945px',
    height: '510px',
    backgroundColor: 'var(--gr-surface)',
    borderRadius: '24px',
    position: 'relative',
    flexShrink: 0,
  },
  cardMainImageWrapper: {
    position: 'absolute',
    width: '640px',
    height: '261px',
    left: '30px',
    top: '30px',
  },
  cardLogoWrapper: {
    position: 'absolute',
    width: '164px',
    height: '62px',
    left: '751px',
    top: '30px',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardLogoText: {
    fontFamily: "'Goudy Old Style', 'Goudy Bookletter 1911', serif",
    fontWeight: 700,
    fontSize: '32px', // slightly smaller to accommodate longer names safely
    color: 'var(--gr-ink)',
    margin: 0,
  },
  cardTextGroup: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '14px',
    position: 'absolute',
    width: '683px',
    height: '138px',
    left: '30px',
    top: '342px',
  },
  cardDescription: {
    fontFamily: "'Inter Tight', sans-serif",
    fontWeight: 400,
    fontSize: '20px',
    lineHeight: '28px',
    textTransform: 'capitalize',
    color: 'var(--gr-ink)',
    margin: 0,
    width: '100%',
  },
  metricsRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: '10px',
    width: '100%',
  },
  metricPill: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    padding: '6px 16px',
    backgroundColor: 'var(--gr-canvas-alt)',
    borderRadius: '999px',
    fontFamily: "'Inter Tight', sans-serif",
    fontWeight: 400,
    fontSize: '20px',
    lineHeight: '28px',
    textTransform: 'capitalize',
    color: 'var(--gr-ink)',
    whiteSpace: 'nowrap',
  },
  logoBarWrapper: {
    width: '945px',
    height: '72px',
    backgroundColor: 'var(--gr-surface)',
    borderRadius: '999px',
    flexShrink: 0,
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'center',
  },
  logoBarScroller: {
    display: 'flex',
    width: 'max-content',
    animation: 'scrollMarquee 20s linear infinite',
  },
  marqueeTrack: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: '60px',
    paddingRight: '60px',
    width: 'max-content',
    flexShrink: 0,
  },
  bottomCard: {
    width: '945px',
    height: '510px',
    backgroundColor: 'var(--gr-surface)',
    borderRadius: '24px',
    position: 'relative',
    flexShrink: 0,
  }
};

export default CaseStudy;

