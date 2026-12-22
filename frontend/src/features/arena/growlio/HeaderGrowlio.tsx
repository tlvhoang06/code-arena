import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { heroPreviewMobileUrl } from '@/shared/assets';
import { LANGUAGE_ICONS } from './LanguageIcons';

// 12 evenly spaced waypoints tracing the original curved ribbon path
const CURVE_WAYPOINTS = [
  { rotate: '12.56deg', left: '-220px', top: '570px' },
  { rotate: '10deg', left: '-50px', top: '619px' },
  { rotate: '2.5deg', left: '120px', top: '659px' },
  { rotate: '0deg', left: '295px', top: '663px' },
  { rotate: '-13deg', left: '465px', top: '620px' },
  { rotate: '-28deg', left: '630px', top: '546px' },
  { rotate: '-37deg', left: '780px', top: '436px' },
  { rotate: '-37deg', left: '930px', top: '322px' },
  { rotate: '-22deg', left: '1085px', top: '234px' },
  { rotate: '4deg', left: '1275px', top: '226px' },
  { rotate: '14deg', left: '1465px', top: '258px' },
  { rotate: '15.2deg', left: '1665px', top: '320px' },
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
        setScale(1);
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
    <div
      style={
        isMobile
          ? {
              ...styles.fullWidthWrapper,
              height: 'auto',
              minHeight: 'calc(100vh - 56px)',
              padding: '20px',
              boxSizing: 'border-box',
              position: 'relative',
            }
          : styles.fullWidthWrapper
      }
    >
      <div
        style={
          isMobile
            ? {
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '32px',
              }
            : { ...styles.container, transform: `scale(${scale})` }
        }
      >
        {/* Hero Content */}
        <div
          style={
            isMobile
              ? {
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: '20px',
                  width: '100%',
                  paddingTop: '32px',
                  zIndex: 20,
                }
              : styles.heroContent
          }
        >
          <motion.h1
            style={
              isMobile
                ? {
                    fontFamily: "'Goudy Bookletter 1911', serif",
                    fontWeight: 700,
                    fontSize: '42px',
                    lineHeight: '1.15',
                    color: 'var(--gr-ink)',
                    margin: 0,
                  }
                : styles.heroTitle
            }
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.4 }}
            variants={{
              visible: { transition: { staggerChildren: 0.06 } },
              hidden: {},
            }}
          >
            {'Đấu trường thuật toán thời gian thực'.split(' ').map((word, i, arr) => (
              <React.Fragment key={i}>
                <span
                  style={{
                    overflow: 'hidden',
                    display: 'inline-flex',
                    verticalAlign: 'top',
                    paddingBottom: '0.16em',
                    marginBottom: '-0.16em',
                  }}
                >
                  <motion.span
                    variants={{
                      hidden: { y: '-100%', opacity: 0 },
                      visible: {
                        y: 0,
                        opacity: 1,
                        transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
                      },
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
            style={
              isMobile
                ? {
                    fontFamily: "'Inter Tight', sans-serif",
                    fontWeight: 500,
                    fontSize: '16px',
                    lineHeight: '1.55',
                    color: 'var(--gr-ink-secondary)',
                    margin: 0,
                  }
                : styles.heroSubtitle
            }
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.5 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            Luyện bài trên Monaco Editor, chấm tự động qua go-judge và tích lũy ELO minh bạch.
          </motion.p>

          <Link
            to="/practice"
            className="animated-btn"
            style={{
              ...(isMobile ? { ...styles.ctaWrapper, marginTop: 0 } : styles.ctaWrapper),
              textDecoration: 'none',
            }}
          >
            <div style={styles.ctaIconCircle} aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path
                  d="M6 5L13 12L6 19"
                  stroke="var(--gr-accent-fg)"
                  strokeWidth="2.5"
                  strokeLinecap="square"
                  strokeDasharray="4 5"
                />
                <path
                  d="M13 5L20 12L13 19"
                  stroke="var(--gr-accent-fg)"
                  strokeWidth="2.5"
                  strokeLinecap="square"
                  strokeDasharray="4 5"
                />
              </svg>
            </div>
            <div style={styles.ctaTextPill}>
              <span style={styles.ctaText}>Bắt đầu luyện tập</span>
            </div>
          </Link>
        </div>

        {/* 12 Curved Programming Language Icons - Desktop */}
        {!isMobile && (
          <motion.div
            style={styles.iconsContainer}
            aria-hidden="true"
            initial={{ y: 180, opacity: 0 }}
            whileInView={{ y: 0, opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.75, delay: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            {CURVE_WAYPOINTS.map((_point, idx) => {
              const lang = LANGUAGE_ICONS[idx % LANGUAGE_ICONS.length];
              const N = CURVE_WAYPOINTS.length;
              const startIdx = idx;

              const getSequence = <T,>(arr: T[], sIdx: number): T[] => {
                const seq: T[] = [];
                for (let i = 0; i <= arr.length; i++) {
                  seq.push(arr[(sIdx + i) % arr.length]);
                }
                return seq;
              };

              const xSeq = getSequence(CURVE_WAYPOINTS.map((s) => parseInt(s.left, 10)), startIdx);
              const ySeq = getSequence(CURVE_WAYPOINTS.map((s) => parseInt(s.top, 10)), startIdx);
              const rotateSeq = getSequence(CURVE_WAYPOINTS.map((s) => s.rotate), startIdx);

              const segments = CURVE_WAYPOINTS.map((p1, i) => {
                if (i === N - 1) return 0.0001;
                const p2 = CURVE_WAYPOINTS[i + 1];
                const dx = parseInt(p2.left, 10) - parseInt(p1.left, 10);
                const dy = parseInt(p2.top, 10) - parseInt(p1.top, 10);
                return Math.sqrt(dx * dx + dy * dy);
              });

              const totalDistance = segments.reduce((sum, val) => sum + val, 0);
              const segmentTimes = segments.map((d) => d / totalDistance);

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
                <motion.div
                  key={lang.id}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    width: '70px',
                    height: '70px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 10,
                  }}
                  animate={{ x: xSeq, y: ySeq, rotate: rotateSeq }}
                  transition={{ duration: 42, repeat: Infinity, ease: 'linear', times }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      borderRadius: '18px',
                      backgroundColor: 'var(--gr-elevated)',
                      border: '1px solid var(--gr-border-strong)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '2px',
                      boxShadow: '0 8px 20px rgba(0, 0, 0, 0.2)',
                    }}
                  >
                    {lang.render()}
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        )}

        {/* Right Mobile Preview Frame */}
        <motion.div
          style={
            isMobile
              ? {
                  width: '100%',
                  maxWidth: '340px',
                  height: '520px',
                  backgroundColor: 'var(--gr-band-bg)',
                  border: '1px solid var(--gr-band-border)',
                  borderRadius: '28px',
                  overflow: 'hidden',
                  position: 'relative',
                }
              : styles.heroImageContainer
          }
          initial={{ y: 90, opacity: 0 }}
          whileInView={{ y: 0, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.75, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <div
            style={
              isMobile
                ? {
                    ...styles.viewsBadge,
                    bottom: '14px',
                    padding: '6px 12px',
                  }
                : styles.viewsBadge
            }
          >
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                backgroundColor: 'var(--gr-accent)',
                marginRight: '8px',
                display: 'inline-block',
              }}
              aria-hidden="true"
            />
            <span style={styles.viewsText}>Practice Dojo · Live</span>
          </div>

          <img
            src={heroPreviewMobileUrl}
            alt="Xem trước giao diện CodeArena trên thiết bị di động"
            style={
              isMobile
                ? {
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition: 'top center',
                    display: 'block',
                  }
                : styles.heroImage
            }
          />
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
    alignItems: 'center',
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
    gap: '28px',
    position: 'absolute',
    width: '700px',
    left: '0px',
    top: '120px',
    zIndex: 20,
  },
  heroTitle: {
    width: '100%',
    fontFamily: "'Goudy Old Style', 'Goudy Bookletter 1911', serif",
    fontStyle: 'normal',
    fontWeight: 700,
    fontSize: '76px',
    lineHeight: '84px',
    letterSpacing: '-0.02em',
    color: 'var(--gr-ink)',
    margin: 0,
  },
  heroSubtitle: {
    fontFamily: "'Inter Tight', sans-serif",
    fontWeight: 400,
    fontSize: '19px',
    lineHeight: '1.6',
    color: 'var(--gr-ink-secondary)',
    margin: 0,
    maxWidth: '540px',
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
    marginTop: '8px',
    cursor: 'pointer',
  },
  ctaIconCircle: {
    width: '54px',
    height: '54px',
    backgroundColor: 'var(--gr-accent)',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaTextPill: {
    height: '54px',
    padding: '0 32px',
    backgroundColor: 'var(--gr-accent)',
    borderRadius: '100px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    fontFamily: "'Inter Tight', sans-serif",
    fontWeight: 700,
    fontSize: '19px',
    color: 'var(--gr-accent-fg)',
    letterSpacing: '0.01em',
    whiteSpace: 'nowrap',
  },
  iconsContainer: {
    position: 'absolute',
    width: '1600px',
    height: '805px',
    left: '-80px',
    top: '0px',
    pointerEvents: 'none',
  },
  heroImageContainer: {
    position: 'absolute',
    width: '400px',
    height: '690px',
    right: '24px',
    bottom: '0px',
    backgroundColor: 'var(--gr-band-bg)',
    borderTop: '1px solid var(--gr-band-border)',
    borderLeft: '1px solid var(--gr-band-border)',
    borderRight: '1px solid var(--gr-band-border)',
    borderBottom: 'none',
    borderRadius: '36px 36px 0px 0px',
    overflow: 'hidden',
    zIndex: 15,
    boxShadow: '0 -12px 48px rgba(0, 0, 0, 0.32)',
  },
  heroImage: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    objectPosition: 'top center',
    display: 'block',
  },
  viewsBadge: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    padding: '7px 14px',
    position: 'absolute',
    left: '50%',
    bottom: '18px',
    transform: 'translateX(-50%)',
    whiteSpace: 'nowrap',
    backgroundColor: 'var(--gr-surface)',
    border: '1px solid var(--gr-border)',
    borderRadius: '999px',
    zIndex: 20,
    boxShadow: '0 4px 12px rgba(0,0,0,0.28)',
  },
  viewsText: {
    fontFamily: "'Inter Tight', sans-serif",
    fontWeight: 600,
    fontSize: '12.5px',
    color: 'var(--gr-ink)',
  },
};

export default Header;
