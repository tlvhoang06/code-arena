// Lucian UX/UI Prompt #408 · MIT License (c) 2026 Seokwoooo
import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { cn } from '@/shared/lib/cn';

export interface AccountMenuItem {
  id: string;
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  separatorBefore?: boolean;
}

export interface AccountMenuProps {
  displayName: string;
  username: string;
  rankTitle: string;
  eloRating: number;
  avatarUrl?: string | null;
  online?: boolean;
  items: ReadonlyArray<AccountMenuItem>;
  className?: string;
}

function getInitials(displayName: string, username: string): string {
  const source = displayName.trim() || username.trim() || '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

/**
 * Circular avatar button with a spring-animated right-aligned (GitHub-style
 * left-expanding) account menu adapted from Lucian UX/UI Prompt #408.
 */
export function AccountMenu({
  displayName,
  username,
  rankTitle,
  eloRating,
  avatarUrl,
  online = true,
  items,
  className,
}: AccountMenuProps) {
  const menuId = useId();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const [open, setOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) {
      triggerRef.current?.focus({ preventScroll: true });
    }
  }, []);

  const openMenu = useCallback(
    (focusAt?: number) => {
      setOpen(true);
      if (focusAt !== undefined && items.length > 0) {
        const targetIndex = (focusAt + items.length) % items.length;
        itemRefs.current[targetIndex]?.focus({ preventScroll: true });
      }
    },
    [items.length]
  );

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        wrapperRef.current &&
        event.target instanceof Node &&
        !wrapperRef.current.contains(event.target)
      ) {
        closeMenu(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [closeMenu, open]);

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openMenu(event.key === 'ArrowDown' ? 0 : -1);
    } else if (event.key === 'Escape' && open) {
      event.stopPropagation();
      closeMenu(false);
    }
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const count = items.length;
    if (count === 0) return;

    const activeIndex = itemRefs.current.findIndex((el) => el === document.activeElement);

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      itemRefs.current[(activeIndex + 1) % count]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      itemRefs.current[(activeIndex - 1 + count) % count]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      itemRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      itemRefs.current[count - 1]?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
    } else if (event.key === 'Tab') {
      closeMenu(false);
    }
  };

  const showImage = Boolean(avatarUrl && avatarUrl.trim().length > 0 && !avatarFailed);

  let staggerIndex = 0;

  return (
    <div className={cn('u408', open && 'is-open', className)}>
      <div ref={wrapperRef} className="u408-w">
        <button
          ref={triggerRef}
          type="button"
          className="u408-av"
          aria-label="Mở menu tài khoản"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => {
            if (open) {
              closeMenu(false);
            } else {
              openMenu();
            }
          }}
          onKeyDown={handleTriggerKeyDown}
        >
          {showImage ? (
            <img
              src={avatarUrl!}
              alt={displayName}
              width={36}
              height={36}
              decoding="async"
              onError={() => setAvatarFailed(true)}
              className="size-full object-cover"
            />
          ) : (
            <span aria-hidden="true" className="text-xs font-bold leading-none text-ink-primary">
              {getInitials(displayName, username)}
            </span>
          )}
        </button>
        <span className="u408-dot" data-online={String(online)} aria-hidden="true" />

        <div
          id={menuId}
          className="u408-m"
          role="menu"
          aria-label="Menu tài khoản"
          onKeyDown={handleMenuKeyDown}
        >
          <div className="u408-hd" style={{ '--i': staggerIndex++ } as CSSProperties}>
            <b>{displayName}</b>
            <span className="u408-sub">@{username}</span>
            <div className="u408-meta">
              <span>{rankTitle}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold tabular-nums text-ink-primary">
                {eloRating}
              </span>
              <span>ELO</span>
            </div>
          </div>

          {items.map((item, index) => {
            const sepStyle = item.separatorBefore
              ? ({ '--i': staggerIndex++ } as CSSProperties)
              : undefined;
            const itemStyle = { '--i': staggerIndex++ } as CSSProperties;

            return (
              <Fragment key={item.id}>
                {item.separatorBefore ? (
                  <div className="u408-hr" role="separator" style={sepStyle} />
                ) : null}
                <button
                  ref={(el) => {
                    itemRefs.current[index] = el;
                  }}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  className={cn('u408-it', item.danger && 'is-out')}
                  style={itemStyle}
                  onClick={() => {
                    closeMenu(true);
                    item.onSelect();
                  }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              </Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}
