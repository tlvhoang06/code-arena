import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type KeyboardEvent,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { cn } from '@/shared/lib/cn';
import {
  formatShortViDate,
  type HeatmapColumn,
  type HeatmapDay,
  type HeatmapLevel,
} from '@/shared/lib/heatmapData';

interface HoveredHeatmapCell {
  day: HeatmapDay;
  weekIndex: number;
  dayIndex: number;
}

interface HeatmapInteractionContextValue {
  hoveredCell: HoveredHeatmapCell | null;
  setHoveredCell: Dispatch<SetStateAction<HoveredHeatmapCell | null>>;
  activeLevel: HeatmapLevel | null;
  setActiveLevel: Dispatch<SetStateAction<HeatmapLevel | null>>;
}

const HeatmapInteractionContext = createContext<HeatmapInteractionContextValue | null>(null);

function useHeatmapInteraction(): HeatmapInteractionContextValue {
  const ctx = useContext(HeatmapInteractionContext);
  if (!ctx) {
    throw new Error('Heatmap components must be wrapped inside <HeatmapInteractionProvider>.');
  }
  return ctx;
}

interface HeatmapChartContextValue {
  data: HeatmapColumn[];
  cellRefs: React.MutableRefObject<Map<string, HTMLButtonElement>>;
}

const HeatmapChartContext = createContext<HeatmapChartContextValue | null>(null);

function useHeatmapChart(): HeatmapChartContextValue {
  const ctx = useContext(HeatmapChartContext);
  if (!ctx) {
    throw new Error('Heatmap subcomponents must be rendered inside <HeatmapChart>.');
  }
  return ctx;
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const LEVELS: readonly HeatmapLevel[] = [0, 1, 2, 3, 4];

/** Shared interaction context linking HeatmapCells, HeatmapTooltip, and HeatmapLegend. */
export function HeatmapInteractionProvider({ children }: { children: ReactNode }) {
  const [hoveredCell, setHoveredCell] = useState<HoveredHeatmapCell | null>(null);
  const [activeLevel, setActiveLevel] = useState<HeatmapLevel | null>(null);

  const value = useMemo<HeatmapInteractionContextValue>(
    () => ({
      hoveredCell,
      setHoveredCell,
      activeLevel,
      setActiveLevel,
    }),
    [activeLevel, hoveredCell]
  );

  return (
    <HeatmapInteractionContext.Provider value={value}>
      {children}
    </HeatmapInteractionContext.Provider>
  );
}

/** Pointer boundary that clears active hover/legend highlights on leave. */
export function HeatmapInteractionBoundary({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { setHoveredCell, setActiveLevel } = useHeatmapInteraction();

  return (
    <div
      className={cn('ca-heatmap-root flex flex-col gap-3', className)}
      onPointerLeave={() => {
        setHoveredCell(null);
        setActiveLevel(null);
      }}
    >
      {children}
    </div>
  );
}

export interface HeatmapChartProps {
  data: HeatmapColumn[];
  children: ReactNode;
  className?: string;
}

/** Responsive calendar heatmap shell supporting full-width desktop scaling and mobile horizontal scroll. */
export function HeatmapChart({ data, children, className }: HeatmapChartProps) {
  const cellRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const ctxValue = useMemo<HeatmapChartContextValue>(() => ({ data, cellRefs }), [data]);

  return (
    <HeatmapChartContext.Provider value={ctxValue}>
      <div className={cn('relative overflow-x-auto pb-1', className)}>
        <div
          data-testid="activity-heatmap-chart"
          className="relative grid w-full min-w-[740px] grid-cols-[28px_minmax(0,1fr)] gap-x-2 gap-y-1.5 pt-8"
        >
          {children}
        </div>
      </div>
    </HeatmapChartContext.Provider>
  );
}

/** Month axis aligned to the first week column of each calendar month. */
export function HeatmapXAxis({ className }: { className?: string }) {
  const { data } = useHeatmapChart();

  const labels: Array<{ weekIndex: number; text: string }> = [];
  let prevMonth = -1;
  let lastLabelWeek = -3;

  for (const col of data) {
    const firstValidDay = col.days.find((day) => !day.isFuture) ?? col.days[0];
    const month = firstValidDay.date.getMonth();
    if (month !== prevMonth) {
      if (col.weekIndex - lastLabelWeek >= 2) {
        labels.push({ weekIndex: col.weekIndex, text: MONTH_SHORT[month] });
        lastLabelWeek = col.weekIndex;
      }
      prevMonth = month;
    }
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        'col-start-2 row-start-1 grid items-end text-[10px] leading-none text-ink-muted',
        className
      )}
      style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))`, columnGap: '3px' }}
    >
      {labels.map((label) => (
        <span
          key={`${label.text}-${label.weekIndex}`}
          className="whitespace-nowrap"
          style={{ gridColumnStart: label.weekIndex + 1, gridRowStart: 1 }}
        >
          {label.text}
        </span>
      ))}
    </div>
  );
}

export interface HeatmapYAxisProps {
  tickFilter?: 'all' | 'even';
  className?: string;
}

/** Weekday axis aligned with the 7 Sunday-first calendar rows. */
export function HeatmapYAxis({ tickFilter = 'even', className }: HeatmapYAxisProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'col-start-1 row-start-2 grid grid-rows-7 gap-[3px] text-right text-[10px] leading-none text-ink-muted',
        className
      )}
    >
      {DAY_LABELS.map((label, idx) => {
        const show = tickFilter === 'all' || idx % 2 === 1;
        return (
          <span key={label} className="flex items-center justify-end pr-0.5">
            {show ? label : ''}
          </span>
        );
      })}
    </div>
  );
}

export interface HeatmapCellsProps {
  inactiveOpacity?: number;
  unitLabel?: string;
  className?: string;
}

/** Interactive 53x7 grid of day cells with level dimming and keyboard arrow navigation. */
export function HeatmapCells({
  inactiveOpacity = 0.35,
  unitLabel = 'hoạt động',
  className,
}: HeatmapCellsProps) {
  const { data, cellRefs } = useHeatmapChart();
  const { hoveredCell, setHoveredCell, activeLevel } = useHeatmapInteraction();

  const focusCell = useCallback(
    (weekIdx: number, dayIdx: number) => {
      const targetKey = `${weekIdx}-${dayIdx}`;
      const el = cellRefs.current.get(targetKey);
      if (el) {
        el.focus();
      }
    },
    [cellRefs]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, weekIdx: number, dayIdx: number) => {
      let nextW = weekIdx;
      let nextD = dayIdx;
      if (event.key === 'ArrowRight') nextW += 1;
      else if (event.key === 'ArrowLeft') nextW -= 1;
      else if (event.key === 'ArrowDown') nextD += 1;
      else if (event.key === 'ArrowUp') nextD -= 1;
      else return;

      event.preventDefault();
      if (nextD < 0) {
        nextD = 6;
        nextW -= 1;
      } else if (nextD > 6) {
        nextD = 0;
        nextW += 1;
      }
      if (nextW >= 0 && nextW < data.length) {
        focusCell(nextW, nextD);
      }
    },
    [data.length, focusCell]
  );

  return (
    <div
      role="grid"
      aria-label="Biểu đồ hoạt động theo ngày"
      className={cn('col-start-2 row-start-2 grid gap-[3px]', className)}
      style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}
      onMouseLeave={() => setHoveredCell(null)}
    >
      {data.map((col) => (
        <div
          key={col.bin}
          data-heatmap-col={col.weekIndex}
          className="grid grid-rows-7 gap-[3px]"
        >
          {col.days.map((day, dayIdx) => {
            if (day.isFuture) {
              return (
                <span
                  key={day.bin}
                  aria-hidden="true"
                  className="block aspect-square w-full"
                />
              );
            }

            const isHovered = hoveredCell?.day.bin === day.bin;
            const isDimmedByLegend = activeLevel !== null && day.level !== activeLevel;
            const dateText = formatShortViDate(day.date);

            return (
              <button
                key={day.bin}
                ref={(node) => {
                  const key = `${col.weekIndex}-${dayIdx}`;
                  if (node) cellRefs.current.set(key, node);
                  else cellRefs.current.delete(key);
                }}
                type="button"
                data-level={day.level}
                data-date={day.bin}
                aria-label={`${day.count} ${unitLabel} ngày ${dateText}`}
                onMouseEnter={() =>
                  setHoveredCell({ day, weekIndex: col.weekIndex, dayIndex: dayIdx })
                }
                onFocus={() =>
                  setHoveredCell({ day, weekIndex: col.weekIndex, dayIndex: dayIdx })
                }
                onBlur={() =>
                  setHoveredCell((prev) => (prev?.day.bin === day.bin ? null : prev))
                }
                onKeyDown={(event) => handleKeyDown(event, col.weekIndex, dayIdx)}
                style={{
                  opacity: isDimmedByLegend ? inactiveOpacity : 1,
                }}
                className={cn(
                  'ca-heatmap-cell block aspect-square w-full rounded-[2px] border-0 p-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--ca-focus-ring)]',
                  isHovered && 'ring-1 ring-ink-primary'
                )}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

export interface HeatmapTooltipProps {
  unitLabel?: string;
  className?: string;
}

/** Edge-clamped tooltip Pill anchored above the active heatmap cell. */
export function HeatmapTooltip({ unitLabel = 'Match', className }: HeatmapTooltipProps) {
  const { data } = useHeatmapChart();
  const { hoveredCell } = useHeatmapInteraction();

  if (!hoveredCell || data.length === 0) {
    return null;
  }

  const { day, weekIndex } = hoveredCell;
  const pct = ((weekIndex + 0.5) / data.length) * 100;
  const nearLeft = weekIndex < 6;
  const nearRight = weekIndex > data.length - 7;

  return (
    <div
      role="status"
      data-testid="heatmap-tooltip"
      className={cn(
        'pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-md border border-border-muted bg-elevated px-2 py-1 text-[11px] font-medium text-ink-primary shadow-sm ca-tabular',
        className
      )}
      style={
        nearLeft
          ? { left: '36px' }
          : nearRight
            ? { right: '0px' }
            : { left: `calc(36px + (100% - 36px) * ${(pct / 100).toFixed(4)})`, transform: 'translateX(-50%)' }
      }
    >
      <span className="font-mono font-semibold text-ink-primary">
        {day.count} {unitLabel}
      </span>
      <span className="mx-1 text-ink-muted">·</span>
      <span className="text-ink-secondary">{formatShortViDate(day.date)}</span>
    </div>
  );
}

export interface HeatmapLegendProps {
  inactiveOpacity?: number;
  lessLabel?: string;
  moreLabel?: string;
  className?: string;
}

/** Interactive intensity legend (`Ít ... Nhiều`) that filters/dims matching cell levels on hover. */
export function HeatmapLegend({
  inactiveOpacity = 0.35,
  lessLabel = 'Ít',
  moreLabel = 'Nhiều',
  className,
}: HeatmapLegendProps) {
  const { activeLevel, setActiveLevel } = useHeatmapInteraction();

  return (
    <div
      className={cn(
        'flex items-center justify-end gap-1.5 text-[11px] text-ink-muted',
        className
      )}
      onMouseLeave={() => setActiveLevel(null)}
    >
      <span>{lessLabel}</span>
      <div className="flex items-center gap-1" role="group" aria-label="Mức độ hoạt động">
        {LEVELS.map((level) => {
          const isDimmed = activeLevel !== null && activeLevel !== level;
          return (
            <button
              key={level}
              type="button"
              data-level={level}
              aria-label={`Mức ${level}`}
              onMouseEnter={() => setActiveLevel(level)}
              onFocus={() => setActiveLevel(level)}
              onBlur={() => setActiveLevel(null)}
              style={{ opacity: isDimmed ? inactiveOpacity : 1 }}
              className={cn(
                'ca-heatmap-cell size-3 rounded-[2px] border-0 p-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--ca-focus-ring)]',
                activeLevel === level && 'ring-1 ring-ink-primary'
              )}
            />
          );
        })}
      </div>
      <span>{moreLabel}</span>
    </div>
  );
}
