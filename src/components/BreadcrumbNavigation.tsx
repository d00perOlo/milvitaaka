import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
  onClick?: () => void;
  isCurrent?: boolean;
}

interface BreadcrumbNavigationProps {
  items: BreadcrumbItem[];
  ariaLabel?: string;
  className?: string;
}

export function BreadcrumbNavigation({
  items,
  ariaLabel = 'Breadcrumb',
  className = '',
}: BreadcrumbNavigationProps) {
  if (items.length === 0) return null;

  return (
    <nav aria-label={ariaLabel} className={className}>
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs tracking-wide text-[#77776F] dark:text-[#A3A39B]">
        {items.map((item, index) => {
          const isFirst = index === 0;
          const isLast = item.isCurrent ?? index === items.length - 1;

          return (
            <li key={`${item.label}-${index}`} className="inline-flex items-center gap-1.5 min-w-0">
              {index > 0 && (
                <ChevronRight
                  className="h-3.5 w-3.5 shrink-0 text-[#77776F]/60 dark:text-[#A3A39B]/60"
                  aria-hidden="true"
                />
              )}

              {isLast ? (
                <span
                  aria-current="page"
                  title={item.label}
                  className="truncate max-w-[230px] sm:max-w-[360px] md:max-w-none font-semibold uppercase tracking-[0.06em] text-[#242522] dark:text-[#F1EEE5]"
                >
                  {item.label}
                </span>
              ) : (
                <a
                  href={item.href ?? '#/'}
                  onClick={(event) => {
                    if (item.onClick) {
                      event.preventDefault();
                      item.onClick();
                    }
                  }}
                  className="inline-flex min-h-[32px] items-center gap-1.5 px-1 -mx-1 font-medium uppercase tracking-[0.08em] text-[#77776F] dark:text-[#A3A39B] hover:text-[#242522] dark:hover:text-[#F1EEE5] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242522] dark:focus-visible:ring-[#F1EEE5]"
                >
                  {isFirst && <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                  <span>{item.label}</span>
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
