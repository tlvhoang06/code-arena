import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';

const socialIcons = [
  { rotate: '12.56deg', left: '-285px', top: '551px' },
  { rotate: '12.56deg', left: '-202px', top: '575px' },
  { rotate: '12.56deg', left: '-119px', top: '599px' },
  { rotate: '12.56deg', left: '-36px', top: '623px' },
  { rotate: '3.6deg', left: '47px', top: '647px' },
  { rotate: '1.56deg', left: '134px', top: '662px' },
  { rotate: '0deg', left: '220px', top: '665px' },
  { rotate: '0.09deg', left: '307px', top: '662px' },
  { rotate: '-9.48deg', left: '387px', top: '644px' },
  { rotate: '-14.55deg', left: '470px', top: '619px' },
  { rotate: '-21.55deg', left: '548px', top: '589px' },
  { rotate: '-26.7deg', left: '626px', top: '548px' },
  { rotate: '-35.98deg', left: '694px', top: '502px' },
  { rotate: '-37.93deg', left: '764px', top: '449px' },
  { rotate: '-37.93deg', left: '832px', top: '397px' },
  { rotate: '-37.93deg', left: '900px', top: '345px' },
  { rotate: '-36.97deg', left: '966px', top: '296px' },
  { rotate: '-36.43deg', left: '1035px', top: '249px' },
  { rotate: '-10.98deg', left: '1125px', top: '220px' },
  { rotate: '2.44deg', left: '1234px', top: '225px' },
  { rotate: '5.94deg', left: '1313px', top: '228px' },
  { rotate: '12deg', left: '1396px', top: '236px' },
  { rotate: '15.54deg', left: '1474px', top: '259px' },
  { rotate: '15.2deg', left: '1550px', top: '284px' },
  { rotate: '15.2deg', left: '1626px', top: '309px' },
  { rotate: '15.2deg', left: '1702px', top: '334px' },
  { rotate: '15.2deg', left: '1778px', top: '359px' }
];

const Header = () => {
  const [scale, setScale] = useState(1);
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 768;
      setIsMobile(mobile);
      
      if (mobile) {
        setScale(1); // Do not scale down on mobile, use responsive flex layout
      } else {
        const availableWidth = window.innerWidth - 160; 
        let newScale = availableWidth / 1440;
        const availableHeight = window.innerHeight - 56;
        const heightScale = availableHeight / 805; 
        newScale = Math.min(newScale, heightScale);
        setScale(newScale);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div style={isMobile ? { ...styles.fullWidthWrapper, height: 'auto', minHeight: 'calc(100vh - 56px)', padding: '20px', boxSizing: 'border-box', position: 'relative' } : styles.fullWidthWrapper}>
      <style>{`
        .cta-btn:hover {
          opacity: 0.9;
        }
      `}</style>

      <div style={isMobile ? {
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center'
      } : { ...styles.container, transform: `scale(${scale})` }}>

        {/* Hero Content */}
        <div style={isMobile ? {
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: '20px',
          width: '100%',
          paddingTop: '48px',
          zIndex: 20
        } : styles.heroContent}>
          <motion.h1 
            style={isMobile ? {
              fontFamily: "'Goudy Bookletter 1911', serif",
              fontWeight: 400,
              fontSize: '44px',
              lineHeight: '1.1',
              color: 'var(--gr-ink)'
            } : styles.heroTitle}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: false, amount: 0.5 }}
            variants={{
              visible: { transition: { staggerChildren: 0.08 } },
              hidden: {}
            }}
          >
            {"Turn social media into real business growth".split(" ").map((word, i, arr) => (
              <React.Fragment key={i}>
                <span
                  style={{
                    overflow: 'hidden',
                    display: 'inline-flex',
                    verticalAlign: 'top',
                    paddingBottom: '0.14em',
                    marginBottom: '-0.14em',
                  }}
                >
                  <motion.span
                    variants={{
                      hidden: { y: '-100%', opacity: 0 },
                      visible: { y: 0, opacity: 1, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } }
                    }}
                  >
                    {word}
                  </motion.span>
                </span>
                {i < arr.length - 1 && ' '}
              </React.Fragment>
            ))}
          </motion.h1>
          <motion.p 
            style={isMobile ? {
              fontFamily: "'Inter Tight', sans-serif",
              fontWeight: 500,
              fontSize: '16px',
              lineHeight: '1.5',
              color: 'var(--gr-ink-secondary)',
              opacity: 0.9
            } : styles.heroSubtitle}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: false, amount: 0.5 }}
            variants={{
              visible: { transition: { staggerChildren: 0.02, delayChildren: 0.3 } },
              hidden: {}
            }}
          >
            {"We help brands grow on social media with creative content, strategic campaigns, and data-driven marketing that turns followers into customers.".split(" ").map((word, i, arr) => (
              <React.Fragment key={i}>
                <span
                  style={{
                    overflow: 'hidden',
                    display: 'inline-flex',
                    verticalAlign: 'top',
                    paddingBottom: '0.14em',
                    marginBottom: '-0.14em',
                  }}
                >
                  <motion.span
                    variants={{
                      hidden: { y: '-100%', opacity: 0 },
                      visible: { y: 0, opacity: 1, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } }
                    }}
                  >
                    {word}
                  </motion.span>
                </span>
                {i < arr.length - 1 && ' '}
              </React.Fragment>
            ))}
          </motion.p>
          <Link
            to="/matches/1"
            className="animated-btn"
            style={{ ...(isMobile ? { ...styles.ctaWrapper, marginTop: 0 } : styles.ctaWrapper), textDecoration: 'none' }}
          >
            <div style={styles.ctaIconCircle}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M6 5L13 12L6 19" stroke="var(--gr-accent-fg)" strokeWidth="2.5" strokeLinecap="square" strokeDasharray="4 5" />
                <path d="M13 5L20 12L13 19" stroke="var(--gr-accent-fg)" strokeWidth="2.5" strokeLinecap="square" strokeDasharray="4 5" />
              </svg>
            </div>
            <div style={styles.ctaTextPill}>
              <span style={styles.ctaText}>Get a Free Strategy</span>
            </div>
          </Link>
        </div>

        {/* Social Media Curved Icons - Hidden on Mobile */}
        {!isMobile && (
          <motion.div style={styles.iconsContainer}
            initial={{ y: 200, opacity: 0 }}
            whileInView={{ y: 0, opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            {socialIcons.map((_icon, idx) => {
              const N = socialIcons.length;
              const startIdx = idx + 1; 

              const getSequence = <T,>(arr: T[], sIdx: number): T[] => {
                const seq: T[] = [];
                for (let i = 0; i <= arr.length; i++) {
                  seq.push(arr[(sIdx + i) % arr.length]);
                }
                return seq;
              };

              const xSeq = getSequence(socialIcons.map(s => parseInt(s.left)), startIdx);
              const ySeq = getSequence(socialIcons.map(s => parseInt(s.top)), startIdx);
              const rotateSeq = getSequence(socialIcons.map(s => s.rotate), startIdx);

              const segments = socialIcons.map((p1, i) => {
                if (i === N - 1) return 0.0001;
                const p2 = socialIcons[i + 1];
                const dx = parseInt(p2.left) - parseInt(p1.left);
                const dy = parseInt(p2.top) - parseInt(p1.top);
                return Math.sqrt(dx * dx + dy * dy);
              });
              
              const totalDistance = segments.reduce((sum, val) => sum + val, 0);
              const segmentTimes = segments.map(d => d / totalDistance);

              const times = [0];
              let currentTime = 0;
              for (let i = 0; i < N; i++) {
                const currentSegmentIdx = (startIdx + i) % N;
                currentTime += segmentTimes[currentSegmentIdx];
                if (currentTime > 1) currentTime = 1;
                times.push(currentTime);
              }
              times[times.length - 1] = 1;

              return (
                <motion.div key={idx} style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: '70.44px',
                  height: '70.44px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 10,
                  opacity: 1
                }}
                animate={{ x: xSeq, y: ySeq, rotate: rotateSeq, opacity: 1 }}
                transition={{ duration: 40, repeat: Infinity, ease: "linear", times: times }}
                >
                  <div
                    aria-hidden="true"
                    style={{
                      width: '100%',
                      height: '100%',
                      borderRadius: '18px',
                      backgroundColor: 'var(--gr-elevated)',
                      border: '1px solid var(--gr-border-strong)',
                    }}
                  />
                </motion.div>
              );
            })}
          </motion.div>
        )}

        {/* Hero Image Container */}
        <motion.div style={isMobile ? {
          width: '100%',
          height: '400px',
          backgroundColor: 'var(--gr-band-bg)',
          border: '1px solid var(--gr-band-border)',
          borderRadius: '24px',
          overflow: 'hidden',
          position: 'relative'
        } : styles.heroImageContainer}
          initial={{ y: 100, opacity: 0 }}
          whileInView={{ y: 0, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 1.0, ease: [0.22, 1, 0.36, 1] }}
        >
          <div style={isMobile ? {
            display: 'flex',
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '6px 12px',
            position: 'absolute',
            right: '12px',
            top: '12px',
            backgroundColor: 'var(--gr-surface)',
            border: '1px solid var(--gr-border)',
            borderRadius: '999px',
            zIndex: 20,
            boxShadow: '0 4px 12px rgba(0,0,0,0.08)'
          } : styles.viewsBadge}>
            <span style={styles.viewsText}>32M Views</span>
          </div>
          <div
            aria-label="Hero media placeholder"
            style={{
              ...(isMobile ? { ...styles.heroImage, borderRadius: 'inherit' } : styles.heroImage),
              backgroundColor: 'var(--gr-band-card)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span
              style={{
                fontFamily: "'Inter Tight', sans-serif",
                fontSize: '14px',
                fontWeight: 500,
                color: 'var(--gr-band-ink-muted)',
                letterSpacing: '0.04em',
              }}
            >
              MEDIA PLACEHOLDER
            </span>
          </div>
        </motion.div>

      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  fullWidthWrapper: {
    width: '100%',
    height: 'calc(100vh - 56px)',
    backgroundColor: 'var(--gr-canvas)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center', // This guarantees vertical centering
    overflow: 'hidden',
  },
  container: {
    width: '1440px',
    height: '805px',
    position: 'relative',
    transformOrigin: 'center center',
    flexShrink: 0, 
  },
  heroContent: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '32px',
    position: 'absolute',
    width: '640px',
    left: '0px', // Adjusted from 80px since container is now 1440px
    top: '112px',
    zIndex: 20
  },
  heroTitle: {
    width: '642.76px',
    height: '240px',
    fontFamily: "'Goudy Old Style', 'Goudy Bookletter 1911', serif",
    fontStyle: 'normal',
    fontWeight: 700,
    fontSize: '94px',
    lineHeight: '80px',
    letterSpacing: '-0.02em',
    color: 'var(--gr-ink)',
    flex: 'none',
    order: 0,
    alignSelf: 'stretch',
    flexGrow: 0,
    margin: 0,
  },
  heroSubtitle: {
    fontFamily: "'Inter Tight', sans-serif",
    fontWeight: 400,
    fontSize: '18px',
    lineHeight: '1.6',
    color: 'var(--gr-ink-secondary)',
    margin: 0,
    maxWidth: '560px'
  },
  ctaWrapper: {
    boxSizing: 'border-box',
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    padding: '6px',
    gap: '8px',
    border: '1.5px solid var(--gr-accent)',
    borderRadius: '100px',
    marginTop: '10px',
    cursor: 'pointer'
  },
  ctaIconCircle: {
    width: '54px',
    height: '54px',
    backgroundColor: 'var(--gr-accent)',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  ctaTextPill: {
    height: '54px',
    padding: '0 32px',
    backgroundColor: 'var(--gr-accent)',
    borderRadius: '100px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  ctaText: {
    fontFamily: "'Goudy Bookletter 1911', 'Goudy Old Style', serif",
    fontWeight: 700,
    fontSize: '22px',
    color: 'var(--gr-accent-fg)',
    letterSpacing: '0.01em',
    whiteSpace: 'nowrap'
  },
  iconsContainer: {
    position: 'absolute',
    width: '1600px', // Original width
    height: '805px',
    left: '-80px', // Shifts all absolute icon coordinates correctly onto the 1440px container
    top: '0px',
    pointerEvents: 'none'
  },
  heroImageContainer: {
    position: 'absolute',
    width: '480px',
    height: '680px',
    right: '0px', // Adjusted from 80px to align to right edge of 1440px container
    bottom: '0px',
    backgroundColor: 'var(--gr-band-bg)',
    border: '1px solid var(--gr-band-border)',
    borderRadius: '40px 40px 0px 0px',
    zIndex: 15,
  },
  heroImage: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    borderRadius: '40px 40px 0px 0px',
  },
  viewsBadge: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    padding: '8px 20px',
    position: 'absolute',
    right: '24px',
    top: '24px',
    backgroundColor: 'var(--gr-surface)',
    border: '1px solid var(--gr-border)',
    borderRadius: '999px',
    zIndex: 20,
    boxShadow: '0 4px 12px rgba(0,0,0,0.08)'
  },
  viewsText: {
    fontFamily: "'Inter Tight', sans-serif",
    fontWeight: 600,
    fontSize: '14px',
    color: 'var(--gr-ink)',
  }
};

export default Header;

