import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/src/context/ThemeContext';
import { cn } from '@/src/utils/cn';

export interface ThemeToggleProps {
  variant?: 'header' | 'surface';
  showLabel?: boolean;
  className?: string;
}

export function ThemeToggle({
  variant = 'header',
  showLabel = false,
  className,
}: ThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme();
  const nextModeLabel = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';

  if (showLabel) {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        role="switch"
        aria-checked={isDark}
        aria-label={nextModeLabel}
        title={nextModeLabel}
        className={cn(
          'inline-flex items-center rounded-full border p-1 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5A83C]',
          'border-[#CBD5E1] bg-white dark:border-white/15 dark:bg-[#0F213B]',
          className,
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all duration-150',
            !isDark ? 'bg-[#D5A83C] text-[#050D1B] shadow-xs' : 'text-[#9FB2CD]',
          )}
        >
          <Sun className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Light</span>
        </span>

        <span
          aria-hidden="true"
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all duration-150',
            isDark ? 'bg-[#D5A83C] text-[#050D1B] shadow-xs' : 'text-[#475569]',
          )}
        >
          <Moon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Dark</span>
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      role="switch"
      aria-checked={isDark}
      aria-label={nextModeLabel}
      title={nextModeLabel}
      className={cn(
        'inline-flex h-10 items-center rounded-full border p-1 transition-colors duration-150 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5A83C]',
        variant === 'header'
          ? 'border-[#CBD5E1] bg-[#F4F6FA] dark:border-white/15 dark:bg-[#0B1B36]'
          : 'border-[#CBD5E1] bg-[#F4F6FA] dark:border-white/15 dark:bg-[#162B4D]',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex h-8 w-8 items-center justify-center rounded-full transition-all duration-150',
          !isDark ? 'bg-[#D5A83C] text-[#050D1B] shadow-xs' : 'text-[#9FB2CD]',
        )}
      >
        <Sun className="h-4 w-4" aria-hidden="true" />
      </span>

      <span
        aria-hidden="true"
        className={cn(
          'inline-flex h-8 w-8 items-center justify-center rounded-full transition-all duration-150',
          isDark ? 'bg-[#D5A83C] text-[#050D1B] shadow-xs' : 'text-[#475569]',
        )}
      >
        <Moon className="h-4 w-4" aria-hidden="true" />
      </span>
    </button>
  );
}
