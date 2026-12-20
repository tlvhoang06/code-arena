import React, { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { Code2, Palette, Swords, TrendingUp } from 'lucide-react';
import {
  heroPreviewDashboardUrl,
  heroPreviewMobileUrl,
  heroPreviewProfileUrl,
  heroPreviewSettingsUrl,
} from '@/shared/assets';

interface FeatureCardSpec {
  id: string;
  title: string;
  desc: string;
  badges: readonly string[];
  icon: typeof Code2;
  imageSrc: string;
  imageAlt: string;
  imagePosition?: string;
  imageFit?: 'cover' | 'contain';
  surfaceBg: string;
}

const FEATURES: readonly FeatureCardSpec[] = [
  {
    id: 'practice',
    title: 'Practice Dojo',
    desc: 'Kho bài thuật toán phân loại theo độ khó và ELO, soạn thảo trực tiếp trên Monaco Editor và chấm tự động qua go-judge.',
    badges: ['Đang mở', 'C++17', 'Java 17', 'Python 3'],
    icon: Code2,
    imageSrc: heroPreviewDashboardUrl,
    imageAlt: 'Ảnh chụp màn hình Practice Dojo trên Arena Dashboard',
    imagePosition: 'object-left-top',
    surfaceBg: 'color-mix(in srgb, var(--gr-band-card) 86%, var(--gr-band-bg))',
  },
  {
    id: 'profile',
    title: 'Hồ sơ & ELO',
    desc: 'Theo dõi biến động điểm ELO, huy hiệu xếp hạng 6 bậc và heatmap hoạt động trong năm ngay trên trang cá nhân.',
    badges: ['Đang mở', 'ELO Sparkline', 'Heatmap'],
    icon: TrendingUp,
    imageSrc: heroPreviewProfileUrl,
    imageAlt: 'Ảnh chụp màn hình trang Hồ sơ cá nhân và heatmap hoạt động',
    imagePosition: 'object-left-top',
    surfaceBg: 'var(--gr-band-card)',
  },
  {
    id: 'settings',
    title: 'Cá nhân hóa & Mascot',
    desc: 'Đổi chế độ Dark/Light, chọn 4 bảng màu chủ đạo và đồng bộ màu linh vật ngay lập tức không cần tải lại trang.',
    badges: ['Đang mở', '4 bảng màu', 'Mascot Orb'],
    icon: Palette,
    imageSrc: heroPreviewSettingsUrl,
    imageAlt: 'Ảnh chụp màn hình trang Cài đặt Mascot và bảng màu',
    imagePosition: 'object-left-top',
    surfaceBg: 'color-mix(in srgb, var(--gr-band-card) 92%, var(--gr-band-outer))',
  },
  {
    id: 'arena-modes',
    title: '1vs1, Private Room & Contests',
    desc: 'Ghép trận ELO trực tiếp, tạo phòng riêng bằng mã 6 ký tự và tham gia kỳ thi theo khung giờ trên mọi kích thước màn hình.',
    badges: ['Đang hoàn thiện', 'Solo 1vs1', 'Private Room'],
    icon: Swords,
    imageSrc: heroPreviewMobileUrl,
    imageAlt: 'Ảnh chụp màn hình giao diện các chế độ CodeArena trên di động',
    imagePosition: 'object-center',
    imageFit: 'contain',
    surfaceBg: 'var(--gr-band-bg)',
  },
];

const FeaturePreviewFrame = ({
  src,
  alt,
  imagePosition = 'object-top',
  imageFit = 'cover',
}: {
  src: string;
  alt: string;
  imagePosition?: string;
  imageFit?: 'cover' | 'contain';
}) => (
  <div className="relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-[var(--gr-band-border)] bg-[var(--gr-band-outer)]">
    <div
      className="flex h-7 shrink-0 items-center gap-1.5 border-b border-[var(--gr-band-border)] bg-[var(--gr-band-card)] px-3"
      aria-hidden="true"
    >
      <span className="size-2 rounded-full bg-[var(--gr-band-ink-muted)] opacity-45" />
      <span className="size-2 rounded-full bg-[var(--gr-band-ink-muted)] opacity-45" />
      <span className="size-2 rounded-full bg-[var(--gr-band-accent)] opacity-75" />
    </div>
    <img
      src={src}
      alt={alt}
      className={`h-full min-h-0 w-full flex-1 ${imageFit === 'contain' ? 'object-contain py-2' : 'object-cover'} ${imagePosition}`}
    />
  </div>
);

const Services = () => {
  const [scale, setScale] = useState(1);
  const targetRef = useRef<HTMLDivElement>(null);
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
        const scaleX = window.innerWidth / 1600;
        const scaleY = (window.innerHeight - 56) / 946;
        setScale(Math.min(scaleX, scaleY, 1.15));
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ['start start', 'end end'],
  });

  const y1 = 0;
  const y2 = useTransform(scrollYProgress, [0, 0.33], [1100, 18]);
  const y3 = useTransform(scrollYProgress, [0.33, 0.66], [1100, 36]);
  const y4 = useTransform(scrollYProgress, [0.66, 0.99], [1100, 54]);
  const cardYs = [y1, y2, y3, y4];

  if (isMobile) {
    return (
      <section
        aria-labelledby="codearena-services-heading"
        className="w-full bg-[var(--gr-canvas)] px-4 py-16"
      >
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 pb-10 text-center">
          <div className="inline-flex items-center gap-2">
            <span className="size-2 rounded-[2px] bg-[var(--gr-accent)]" aria-hidden="true" />
            <span className="text-sm font-medium uppercase tracking-wider text-[var(--gr-ink)]">
              Tính năng
            </span>
          </div>

          <h2
            id="codearena-services-heading"
            className="text-3xl font-bold tracking-tight text-[var(--gr-ink)] text-balance"
          >
            Bốn không gian cốt lõi của CodeArena
          </h2>

          <p className="max-w-xl text-base text-[var(--gr-ink-secondary)]">
            Từ luyện tập thuật toán hằng ngày đến theo dõi ELO và cá nhân hóa giao diện.
          </p>
        </div>

        <div className="flex flex-col gap-5">
          {FEATURES.map((feature, idx) => {
            const Icon = feature.icon;
            const isAvailable = feature.badges[0] === 'Đang mở';
            return (
              <motion.article
                key={feature.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.04 }}
                style={{ backgroundColor: feature.surfaceBg }}
                className="flex flex-col gap-5 rounded-[24px] border border-[var(--gr-band-border)] p-5 text-[var(--gr-band-ink)]"
              >
                <div className="flex size-11 items-center justify-center rounded-xl border border-[var(--gr-band-border)] bg-[var(--gr-band-bg)] text-[var(--gr-band-accent)]">
                  <Icon className="size-5" aria-hidden="true" />
                </div>

                <div className="flex flex-col gap-3">
                  <h3 className="text-2xl font-bold tracking-tight text-[var(--gr-band-ink)]">
                    {feature.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--gr-band-ink-muted)]">
                    {feature.desc}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {feature.badges.map((badge, badgeIdx) => (
                      <span
                        key={badge}
                        className={
                          badgeIdx === 0 && isAvailable
                            ? 'rounded-full bg-[var(--gr-band-accent)] px-3 py-1 text-xs font-semibold text-[var(--gr-band-accent-fg)]'
                            : 'rounded-full border border-[var(--gr-band-border)] bg-[var(--gr-band-bg)] px-3 py-1 text-xs font-medium text-[var(--gr-band-ink)]'
                        }
                      >
                        {badge}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="h-[260px]">
                  <FeaturePreviewFrame
                    src={feature.imageSrc}
                    alt={feature.imageAlt}
                    imagePosition={feature.imagePosition}
                    imageFit={feature.imageFit}
                  />
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section
      ref={targetRef}
      aria-labelledby="codearena-services-heading"
      style={styles.scrollTrack}
    >
      <div style={styles.stickyWindow}>
        <div style={{ ...styles.container, transform: `scale(${scale})` }}>
          {/* Header Section */}
          <div style={styles.headerFrame}>
            <div style={styles.pillRow}>
              <span style={styles.pillSquare} aria-hidden="true" />
              <span style={styles.pillText}>Tính năng</span>
            </div>
            <div style={styles.titleGroup}>
              <motion.h2
                id="codearena-services-heading"
                style={styles.mainTitle}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              >
                Bốn không gian cốt lõi của CodeArena
              </motion.h2>
              <motion.p
                style={styles.subTitle}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.5, delay: 0.12 }}
              >
                Từ luyện tập thuật toán hằng ngày đến theo dõi ELO và cá nhân hóa giao diện.
              </motion.p>
            </div>
          </div>

          {/* Stacked Scroll Cards */}
          <div style={styles.cardsContainer}>
            {FEATURES.map((feature, idx) => {
              const Icon = feature.icon;
              const isAvailable = feature.badges[0] === 'Đang mở';
              return (
                <motion.article
                  key={feature.id}
                  style={{
                    ...styles.card,
                    backgroundColor: feature.surfaceBg,
                    y: cardYs[idx],
                    zIndex: idx + 1,
                  }}
                >
                  <div style={styles.cardIcon}>
                    <Icon className="size-7 text-[var(--gr-band-accent)]" aria-hidden="true" />
                  </div>

                  <div style={styles.cardContent}>
                    <div style={styles.cardTextGroup}>
                      <h3 style={styles.cardTitle}>{feature.title}</h3>
                      <p style={styles.cardDesc}>{feature.desc}</p>
                    </div>

                    <div style={styles.badgesRow}>
                      {feature.badges.map((badge, badgeIdx) => (
                        <span
                          key={badge}
                          style={
                            badgeIdx === 0 && isAvailable
                              ? {
                                  ...styles.badge,
                                  backgroundColor: 'var(--gr-band-accent)',
                                  borderColor: 'transparent',
                                  color: 'var(--gr-band-accent-fg)',
                                  fontWeight: 600,
                                }
                              : styles.badge
                          }
                        >
                          {badge}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div style={styles.cardImage}>
                    <FeaturePreviewFrame
                      src={feature.imageSrc}
                      alt={feature.imageAlt}
                      imagePosition={feature.imagePosition}
                      imageFit={feature.imageFit}
                    />
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

const styles: Record<string, React.CSSProperties> = {
  scrollTrack: {
    width: '100%',
    height: '380vh',
    backgroundColor: 'var(--gr-canvas)',
    position: 'relative',
  },
  stickyWindow: {
    position: 'sticky',
    top: '56px',
    width: '100%',
    height: 'calc(100vh - 56px)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  container: {
    width: '1600px',
    height: '946px',
    position: 'relative',
    transformOrigin: 'center center',
    flexShrink: 0,
  },
  headerFrame: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '18px',
    position: 'absolute',
    width: '960px',
    left: '50%',
    transform: 'translateX(-50%)',
    top: '64px',
  },
  pillRow: {
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: '8px',
  },
  pillSquare: {
    width: '8px',
    height: '8px',
    backgroundColor: 'var(--gr-accent)',
    borderRadius: '2px',
  },
  pillText: {
    fontFamily: "'Inter Tight', sans-serif",
    fontWeight: 500,
    fontSize: '15px',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: 'var(--gr-ink)',
  },
  titleGroup: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '14px',
    width: '100%',
  },
  mainTitle: {
    fontFamily: "'Goudy Old Style', 'Goudy Bookletter 1911', serif",
    fontWeight: 700,
    fontSize: '64px',
    lineHeight: '72px',
    textAlign: 'center',
    letterSpacing: '-0.02em',
    color: 'var(--gr-ink)',
    margin: 0,
  },
  subTitle: {
    fontFamily: "'Inter Tight', sans-serif",
    fontWeight: 400,
    fontSize: '18px',
    lineHeight: '28px',
    textAlign: 'center',
    color: 'var(--gr-ink-secondary)',
    margin: 0,
    maxWidth: '640px',
  },
  cardsContainer: {
    position: 'absolute',
    width: '1240px',
    height: '528px',
    left: '180px',
    top: '320px',
  },
  card: {
    width: '1240px',
    height: '474px',
    borderRadius: '24px',
    border: '1px solid var(--gr-band-border)',
    position: 'absolute',
    left: 0,
    top: 0,
    flexShrink: 0,
    boxShadow: '0 -12px 32px rgba(0, 0, 0, 0.35)',
  },
  cardIcon: {
    position: 'absolute',
    width: '56px',
    height: '56px',
    left: '44px',
    top: '44px',
    borderRadius: '14px',
    border: '1px solid var(--gr-band-border)',
    backgroundColor: 'var(--gr-band-outer)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardContent: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '22px',
    position: 'absolute',
    width: '500px',
    left: '44px',
    bottom: '44px',
  },
  cardTextGroup: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '10px',
    width: '100%',
  },
  cardTitle: {
    fontFamily: "'Inter Tight', sans-serif",
    fontWeight: 700,
    fontSize: '34px',
    lineHeight: '42px',
    letterSpacing: '-0.02em',
    color: 'var(--gr-band-ink)',
    margin: 0,
  },
  cardDesc: {
    fontFamily: "'Inter Tight', sans-serif",
    fontWeight: 400,
    fontSize: '16px',
    lineHeight: '26px',
    color: 'var(--gr-band-ink-muted)',
    margin: 0,
  },
  badgesRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: '8px',
    width: '100%',
    flexWrap: 'wrap',
  },
  badge: {
    display: 'inline-flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: '5px 13px',
    backgroundColor: 'var(--gr-band-outer)',
    border: '1px solid var(--gr-band-border)',
    borderRadius: '999px',
    fontFamily: "'Inter Tight', sans-serif",
    fontWeight: 500,
    fontSize: '13px',
    lineHeight: '20px',
    color: 'var(--gr-band-ink)',
    whiteSpace: 'nowrap',
  },
  cardImage: {
    position: 'absolute',
    width: '640px',
    height: '434px',
    left: '580px',
    top: '20px',
    borderRadius: '16px',
    overflow: 'hidden',
  },
};

export default Services;
