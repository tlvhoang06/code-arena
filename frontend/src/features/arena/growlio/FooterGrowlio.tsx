import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { LANGUAGE_ICONS } from './LanguageIcons';

const FOOTER_FLOATING_POSITIONS = [
  { left: '48px', top: '180px' },
  { left: '190px', top: '68px' },
  { left: '140px', top: '460px' },
  { left: '18px', top: '620px' },
  { left: '1200px', top: '340px' },
  { left: '1320px', top: '110px' },
];

const NAV_ANCHORS = [
  { label: 'Giới thiệu', href: '#about' },
  { label: 'Tính năng', href: '#services' },
  { label: 'Quy trình', href: '#process' },
  { label: 'FAQ', href: '#faq' },
];

const ROUTE_LINKS = [
  { label: 'Practice Dojo', to: '/practice' },
  { label: 'Contests', to: '/contests' },
  { label: 'Leaderboard', to: '/leaderboard' },
  { label: 'Đăng ký', to: '/register' },
];

const Footer = () => {
  const [scale, setScale] = useState(1);
  const containerRef = useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 768;
      setIsMobile(mobile);

      if (!mobile) {
        const availableWidth = window.innerWidth - 160;
        setScale(availableWidth / 1440);
      } else {
        setScale(1);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const calculatePupilOffset = (eyeCenterX: number, eyeCenterY: number) => {
    if (!containerRef.current) return { x: 0, y: 0 };

    const rect = containerRef.current.getBoundingClientRect();
    const absEyeX = rect.left + eyeCenterX * scale;
    const absEyeY = rect.top + eyeCenterY * scale;

    const dx = (mousePos.x - absEyeX) / scale;
    const dy = (mousePos.y - absEyeY) / scale;

    const angle = Math.atan2(dy, dx);
    const Rx = (263.87 - 98.62) / 2;
    const Ry = (438 - 98.62) / 2;
    const maxDist =
      (Rx * Ry) / Math.sqrt(Math.pow(Ry * Math.cos(angle), 2) + Math.pow(Rx * Math.sin(angle), 2));

    const distToMouse = Math.sqrt(dx * dx + dy * dy);
    const dist = Math.min(distToMouse * 0.3, maxDist);

    return {
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
    };
  };

  const leftPupilOffset = calculatePupilOffset(557, 1020);
  const rightPupilOffset = calculatePupilOffset(883, 1020);

  return (
    <>
      <style>{`
        .footer-section-wrapper {
          width: 100%;
          background: var(--gr-band-outer);
          display: flex;
          justify-content: center;
          align-items: flex-start;
          overflow: hidden;
          font-family: 'Inter Tight', sans-serif;
          position: relative;
        }

        .footer-container {
          width: 1440px;
          height: 1720px;
          position: absolute;
          top: 0;
          transform-origin: top center;
          flex-shrink: 0;
        }

        .footer-ellipse {
          position: absolute;
          width: 1989px;
          height: 1989px;
          left: calc(50% - 1989px/2);
          top: 560px;
          background: var(--gr-band-bg);
          border: 1px solid var(--gr-band-border);
          border-radius: 50%;
        }

        .footer-header {
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 0px;
          gap: 36px;
          position: absolute;
          width: 820px;
          left: 310px;
          top: 130px;
        }

        .footer-title {
          font-family: 'Goudy Old Style', 'Goudy Bookletter 1911', serif;
          font-weight: 700;
          font-size: 112px;
          line-height: 108px;
          text-align: center;
          letter-spacing: -0.02em;
          color: var(--gr-band-ink);
          margin: 0;
        }

        .footer-section-wrapper .get-started-btn,
        .footer-mobile-wrapper .get-started-btn {
          display: flex;
          flex-direction: row;
          align-items: center;
          padding: 6px;
          gap: 3px;
          border: 1.5px solid var(--gr-band-accent);
          border-radius: 999px;
          cursor: pointer;
          transition: opacity 0.2s;
        }

        .footer-section-wrapper .get-started-btn:hover,
        .footer-mobile-wrapper .get-started-btn:hover {
          opacity: 0.9;
        }

        .footer-section-wrapper .btn-text-container,
        .footer-mobile-wrapper .btn-text-container {
          display: flex;
          flex-direction: row;
          align-items: center;
          padding: 9px 24px;
          background: var(--gr-band-accent);
          border-radius: 999px;
        }

        .footer-section-wrapper .btn-text,
        .footer-mobile-wrapper .btn-text {
          font-family: 'Inter Tight', sans-serif;
          font-weight: 700;
          font-size: 20px;
          color: var(--gr-band-accent-fg);
          margin: 0;
        }

        .footer-section-wrapper .btn-arrow-container,
        .footer-mobile-wrapper .btn-arrow-container {
          width: 54px;
          height: 54px;
          background: var(--gr-band-accent);
          border-radius: 999px;
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .eyes-container {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 62px;
          position: absolute;
          width: 590px;
          height: 438px;
          left: calc(50% - 590px/2);
          top: 760px;
        }

        .eye {
          width: 263.87px;
          height: 438px;
          background: var(--gr-band-ink);
          border-radius: 50%;
          position: relative;
          overflow: hidden;
        }

        .pupil {
          position: absolute;
          width: 98.62px;
          height: 98.62px;
          background: var(--gr-band-outer);
          border-radius: 50%;
          left: calc(50% - 98.62px/2);
          top: calc(50% - 98.62px/2);
          transition: transform 0.1s ease-out;
        }

        .floating-icon {
          position: absolute;
          width: 70px;
          height: 70px;
          display: flex;
          justify-content: center;
          align-items: center;
          border-radius: 18px;
          background: var(--gr-band-card);
          border: 1px solid var(--gr-band-border);
        }

        .footer-links-row {
          position: absolute;
          width: 100%;
          height: 200px;
          left: 0;
          top: 1410px;
        }

        .footer-col {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 13px;
          position: absolute;
        }

        .col-title {
          font-weight: 600;
          font-size: 16px;
          line-height: 24px;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          color: var(--gr-band-ink);
          margin: 0;
        }

        .col-links {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .link-item {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          text-decoration: none;
          transition: opacity 0.2s;
        }

        .link-item:hover {
          opacity: 0.72;
        }

        .link-dot {
          width: 8px;
          height: 8px;
          background: var(--gr-band-accent);
          border-radius: 2px;
          flex-shrink: 0;
        }

        .link-text {
          font-weight: 400;
          font-size: 16px;
          line-height: 24px;
          color: var(--gr-band-ink);
          margin: 0;
        }

        .company-info {
          display: flex;
          flex-direction: column;
          gap: 10px;
          width: 260px;
        }

        .company-text {
          font-weight: 400;
          font-size: 16px;
          line-height: 24px;
          color: var(--gr-band-ink-muted);
          margin: 0;
        }

        .copyright {
          position: absolute;
          left: 50%;
          transform: translateX(-50%);
          top: 1656px;
          font-weight: 400;
          font-size: 14px;
          color: var(--gr-band-ink-muted);
          margin: 0;
        }

        .logo-container {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 14px;
          position: absolute;
          left: 50%;
          transform: translateX(-50%);
          top: 1440px;
        }

        .logo-text {
          font-weight: 700;
          font-size: 52px;
          letter-spacing: -0.02em;
          color: var(--gr-band-ink);
          margin: 0;
        }
      `}</style>

      {isMobile ? (
        <div
          className="footer-mobile-wrapper"
          style={{
            width: '100%',
            backgroundColor: 'var(--gr-band-outer)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            overflow: 'hidden',
            position: 'relative',
            paddingTop: '60px',
          }}
        >
          <motion.h2
            style={{
              fontSize: '42px',
              lineHeight: '48px',
              textAlign: 'center',
              color: 'var(--gr-band-ink)',
              margin: '0 20px 32px',
              fontFamily: '"Goudy Old Style", serif',
              fontWeight: 700,
            }}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
          >
            Sẵn sàng bước vào đấu trường?
          </motion.h2>

          <motion.div
            style={{ marginBottom: '52px', zIndex: 2 }}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
          >
            <Link
              to="/register"
              className="get-started-btn animated-btn"
              style={{ textDecoration: 'none' }}
            >
              <div className="btn-text-container">
                <p className="btn-text">Bắt đầu ngay</p>
              </div>
              <div className="btn-arrow-container">
                <svg width="14" height="19" viewBox="0 0 14 19" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path
                    d="M1.5415 1.54199L11.8123 9.76074L1.5415 17.9795"
                    stroke="var(--gr-band-accent-fg)"
                    strokeWidth="3.08333"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="3.08 3.08"
                  />
                </svg>
              </div>
            </Link>
          </motion.div>

          <div
            style={{
              width: '100%',
              backgroundColor: 'var(--gr-band-bg)',
              borderTop: '1px solid var(--gr-band-border)',
              padding: '48px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '32px',
              alignItems: 'center',
              borderRadius: '32px 32px 0 0',
              boxSizing: 'border-box',
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '28px', width: '100%', maxWidth: '400px' }}>
              <div className="footer-col" style={{ position: 'relative' }}>
                <h4 className="col-title">Khám phá</h4>
                <div className="col-links">
                  {NAV_ANCHORS.map((item) => (
                    <a key={item.href} href={item.href} className="link-item">
                      <span className="link-dot" aria-hidden="true" />
                      <span className="link-text" style={{ fontSize: '14px' }}>{item.label}</span>
                    </a>
                  ))}
                </div>
              </div>

              <div className="footer-col" style={{ position: 'relative' }}>
                <h4 className="col-title">Điều hướng</h4>
                <div className="col-links">
                  {ROUTE_LINKS.map((item) => (
                    <Link key={item.to} to={item.to} className="link-item">
                      <span className="link-dot" aria-hidden="true" />
                      <span className="link-text" style={{ fontSize: '14px' }}>{item.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <div className="company-info" style={{ width: '100%', maxWidth: '400px', textAlign: 'center', alignItems: 'center' }}>
              <p className="company-text" style={{ fontSize: '14px' }}>
                Nền tảng luyện tập thuật toán, chấm tự động go-judge và theo dõi ELO thời gian thực.
              </p>
            </div>

            <div className="logo-container" style={{ position: 'relative', left: 'auto', top: 'auto', transform: 'none' }}>
              <svg width="36" height="33" viewBox="0 0 66 61" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M33 0L64.1769 30.5L33 61L1.82309 30.5L33 0Z" fill="var(--gr-band-accent)" />
                <path d="M33 13.725L49.5 30.5L33 47.275L16.5 30.5L33 13.725Z" fill="var(--gr-band-bg)" />
              </svg>
              <h2 className="logo-text" style={{ fontSize: '32px' }}>CodeArena</h2>
            </div>

            <p className="copyright" style={{ position: 'relative', left: 'auto', top: 'auto', transform: 'none', textAlign: 'center', fontSize: '13px' }}>
              © 2026 CodeArena.
            </p>
          </div>
        </div>
      ) : (
        <div className="footer-section-wrapper" style={{ height: 1720 * scale }}>
          <div className="footer-container" ref={containerRef} style={{ transform: `scale(${scale})` }}>
            <motion.div
              className="footer-ellipse"
              initial={{ y: 800, opacity: 0 }}
              whileInView={{ y: 0, opacity: 1 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
            />

            {FOOTER_FLOATING_POSITIONS.map((pos, idx) => {
              const lang = LANGUAGE_ICONS[idx % LANGUAGE_ICONS.length];
              return (
                <div
                  key={lang.id}
                  className="floating-icon"
                  aria-hidden="true"
                  style={{ left: pos.left, top: pos.top }}
                >
                  {lang.render()}
                </div>
              );
            })}

            <div className="footer-header">
              <motion.h2
                className="footer-title"
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.25 }}
                variants={{
                  visible: { transition: { staggerChildren: 0.05, delayChildren: 0.15 } },
                  hidden: {},
                }}
              >
                {'Sẵn sàng bước vào đấu trường?'.split(' ').map((word, i, arr) => (
                  <React.Fragment key={i}>
                    <span
                      style={{
                        overflow: 'hidden',
                        display: 'inline-flex',
                        verticalAlign: 'bottom',
                        paddingBottom: '0.12em',
                        marginBottom: '-0.12em',
                      }}
                    >
                      <motion.span
                        variants={{
                          hidden: { y: '100%', opacity: 0 },
                          visible: { y: 0, opacity: 1, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
                        }}
                      >
                        {word}
                      </motion.span>
                    </span>
                    {i < arr.length - 1 && ' '}
                  </React.Fragment>
                ))}
              </motion.h2>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.5, delay: 0.3 }}
              >
                <Link
                  to="/register"
                  className="get-started-btn animated-btn"
                  style={{ textDecoration: 'none' }}
                >
                  <div className="btn-text-container">
                    <p className="btn-text">Bắt đầu ngay</p>
                  </div>
                  <div className="btn-arrow-container">
                    <svg width="14" height="19" viewBox="0 0 14 19" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path
                        d="M1.5415 1.54199L11.8123 9.76074L1.5415 17.9795"
                        stroke="var(--gr-band-accent-fg)"
                        strokeWidth="3.08333"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray="3.08 3.08"
                      />
                    </svg>
                  </div>
                </Link>
              </motion.div>
            </div>

            <div className="eyes-container" aria-hidden="true">
              <div className="eye">
                <div
                  className="pupil"
                  style={{ transform: `translate(${leftPupilOffset.x}px, ${leftPupilOffset.y}px)` }}
                />
              </div>
              <div className="eye">
                <div
                  className="pupil"
                  style={{ transform: `translate(${rightPupilOffset.x}px, ${rightPupilOffset.y}px)` }}
                />
              </div>
            </div>

            <motion.div
              className="footer-links-row"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.05 }}
              variants={{
                visible: { transition: { staggerChildren: 0.08, delayChildren: 0.15 } },
                hidden: {},
              }}
            >
              <motion.div
                className="footer-col"
                style={{ left: '0px' }}
                variants={{
                  hidden: { opacity: 0, y: 24 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
                }}
              >
                <h4 className="col-title">Khám phá</h4>
                <div className="col-links">
                  {NAV_ANCHORS.map((item) => (
                    <a key={item.href} href={item.href} className="link-item">
                      <span className="link-dot" aria-hidden="true" />
                      <span className="link-text">{item.label}</span>
                    </a>
                  ))}
                </div>
              </motion.div>

              <motion.div
                className="footer-col"
                style={{ left: '190px' }}
                variants={{
                  hidden: { opacity: 0, y: 24 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
                }}
              >
                <h4 className="col-title">CodeArena</h4>
                <div className="company-info">
                  <p className="company-text">
                    Luyện thuật toán trên Monaco Editor, chấm tự động go-judge và tích lũy ELO minh bạch.
                  </p>
                </div>
              </motion.div>

              <motion.div
                className="footer-col"
                style={{ left: '1080px' }}
                variants={{
                  hidden: { opacity: 0, y: 24 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
                }}
              >
                <h4 className="col-title">Điều hướng</h4>
                <div className="col-links">
                  {ROUTE_LINKS.map((item) => (
                    <Link key={item.to} to={item.to} className="link-item">
                      <span className="link-dot" aria-hidden="true" />
                      <span className="link-text">{item.label}</span>
                    </Link>
                  ))}
                </div>
              </motion.div>
            </motion.div>

            <motion.div
              className="logo-container"
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.45, delay: 0.2 }}
            >
              <svg width="58" height="53" viewBox="0 0 66 61" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M33 0L64.1769 30.5L33 61L1.82309 30.5L33 0Z" fill="var(--gr-band-accent)" />
                <path d="M33 13.725L49.5 30.5L33 47.275L16.5 30.5L33 13.725Z" fill="var(--gr-band-bg)" />
              </svg>
              <h2 className="logo-text">CodeArena</h2>
            </motion.div>

            <p className="copyright">© 2026 CodeArena.</p>
          </div>
        </div>
      )}
    </>
  );
};

export default Footer;
