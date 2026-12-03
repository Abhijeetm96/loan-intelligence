'use client';

import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-xs transition-colors',
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-start justify-between gap-2 px-5 pt-4 pb-3 border-b border-[var(--border-color)]',
        className
      )}
    >
      <div>
        <h3 className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
          {title}
        </h3>
        {subtitle && (
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={cn('p-5', className)}>{children}</div>;
}

export function Badge({
  variant = 'neutral',
  children,
  className,
}: {
  variant?: 'neutral' | 'positive' | 'negative' | 'warning' | 'primary' | 'accent';
  children: React.ReactNode;
  className?: string;
}) {
  const styles: Record<string, string> = {
    neutral:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    positive:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-800/60',
    negative:
      'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-400 dark:border-red-800/60',
    warning:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-400 dark:border-amber-800/60',
    primary:
      'bg-[#175873]/10 text-[#175873] border-[#175873]/25 dark:bg-[#257D9E]/20 dark:text-[#7DD3FC] dark:border-[#257D9E]/40',
    accent:
      'bg-[#3DA59C]/10 text-[#237B73] border-[#3DA59C]/30 dark:bg-[#3DA59C]/20 dark:text-[#5EEAD4] dark:border-[#3DA59C]/40',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function HelpTip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        className="text-[var(--text-secondary)] hover:text-[#175873] dark:hover:text-[#3DA59C] cursor-pointer"
        aria-label="More information"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 w-56 p-2.5 rounded-xl bg-slate-900 text-white text-[11px] leading-snug shadow-lg z-50 pointer-events-none">
          {text}
        </span>
      )}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  subvalue,
  trend,
  icon,
  helpText,
}: {
  label: string;
  value: string;
  subvalue?: string;
  trend?: 'positive' | 'negative' | 'neutral';
  icon?: React.ReactNode;
  helpText?: string;
}) {
  const valueColor =
    trend === 'positive'
      ? 'text-[#16A34A] dark:text-[#22C55E]'
      : trend === 'negative'
      ? 'text-[#DC2626] dark:text-[#EF4444]'
      : 'text-[var(--text-primary)]';

  return (
    <Card className="p-4 flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5">
          {label}
          {helpText && <HelpTip text={helpText} />}
        </span>
        {icon && (
          <span className="text-[var(--text-secondary)] opacity-75">{icon}</span>
        )}
      </div>
      <div>
        <div className={cn('text-xl font-semibold tracking-tight tabular-nums', valueColor)}>
          {value}
        </div>
        {subvalue && (
          <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 tabular-nums">
            {subvalue}
          </div>
        )}
      </div>
    </Card>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md';
}) {
  const variants: Record<string, string> = {
    primary:
      'bg-[#14532D] text-white hover:bg-[#0F3F22] border-transparent shadow-xs dark:bg-[#16A34A] dark:hover:bg-[#15803D]',
    secondary:
      'bg-[#334155] text-white hover:bg-[#1E293B] border-transparent shadow-xs',
    outline:
      'bg-transparent border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]',
    ghost:
      'bg-transparent border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]',
    danger:
      'bg-[#DC2626] text-white hover:bg-[#B91C1C] border-transparent',
  };
  const sizes: Record<string, string> = {
    sm: 'min-h-10 sm:h-9 px-3.5 text-xs rounded-xl',
    md: 'min-h-11 px-4 text-sm rounded-xl',
  };

  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-1.5 border font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function InputField({
  label,
  hint,
  prefix,
  suffix,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  hint?: string;
  prefix?: string;
  suffix?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      {label && (
        <label className="text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {prefix && (
          <span className="absolute left-3 text-xs font-medium text-[var(--text-secondary)] pointer-events-none">
            {prefix}
          </span>
        )}
        <input
          className={cn(
            'w-full min-h-11 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#14532D]/30 focus:border-[#14532D] transition-all',
            prefix ? 'pl-7' : 'px-3',
            suffix ? 'pr-12' : 'pr-3'
          )}
          {...props}
        />
        {suffix && (
          <span className="absolute right-3 text-xs font-medium text-[var(--text-secondary)] pointer-events-none">
            {suffix}
          </span>
        )}
      </div>
      {hint && <span className="text-[11px] text-[var(--text-secondary)]">{hint}</span>}
    </div>
  );
}

export function SelectField({
  label,
  children,
  className,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      {label && (
        <label className="text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </label>
      )}
      <select
        className="w-full min-h-11 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[#14532D]/30 focus:border-[#14532D]"
        {...props}
      >
        {children}
      </select>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          {title}
        </h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
          {description}
        </p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function ChartGranularityToggle({
  value,
  onChange,
}: {
  value: 'monthly' | 'yearly';
  onChange: (v: 'monthly' | 'yearly') => void;
}) {
  return (
    <div
      className="inline-flex items-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] p-0.5 text-[11px]"
      role="group"
      aria-label="Chart granularity"
    >
      <button
        type="button"
        onClick={() => onChange('monthly')}
        className={cn(
          'px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer',
          value === 'monthly'
            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        )}
      >
        Monthly
      </button>
      <button
        type="button"
        onClick={() => onChange('yearly')}
        className={cn(
          'px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer',
          value === 'yearly'
            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        )}
      >
        Yearly
      </button>
    </div>
  );
}
