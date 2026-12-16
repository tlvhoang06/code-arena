import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export interface PageHeaderProps {
  /** Primary page heading rendered as `<h1>`. */
  title: string;
  /** Supporting subtitle beneath the page title. */
  description?: string;
  /** Optional hierarchical navigation trail above the title. */
  breadcrumbs?: BreadcrumbItem[];
  /** Right-aligned action controls (e.g., primary CTA buttons). */
  actions?: ReactNode;
}

/**
 * Standard page header with optional breadcrumb navigation, balanced `<h1>` heading,
 * supporting description, and right-aligned action controls.
 */
export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-border-subtle pb-4">
      {breadcrumbs && breadcrumbs.length > 0 ? (
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1.5 font-mono text-xs uppercase tracking-[0.08em] text-ink-muted">
            {breadcrumbs.map((crumb, index) => {
              const isLast = index === breadcrumbs.length - 1;
              return (
                <li
                  key={`${crumb.label}-${index}`}
                  className="inline-flex items-center gap-1.5"
                >
                  {index > 0 ? (
                    <ChevronRight className="size-3.5 text-ink-muted" aria-hidden="true" />
                  ) : null}
                  {crumb.to && !isLast ? (
                    <Link
                      to={crumb.to}
                      className="rounded-sm transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      aria-current={isLast ? 'page' : undefined}
                      className={isLast ? 'font-medium text-ink-secondary' : undefined}
                    >
                      {crumb.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      ) : null}

      <div className="flex flex-col items-start gap-6">
        <div className="min-w-0">
          <h1 className="text-[clamp(3rem,7vw,6.5rem)] font-normal leading-[0.95] tracking-[-0.03em] text-ink-primary text-balance [overflow-wrap:anywhere]">
            {title}
          </h1>
          {description ? (
            <p className="mt-6 max-w-xl text-lg text-ink-muted text-pretty">{description}</p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-3">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}
