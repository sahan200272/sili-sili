import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { STOCK_LABEL, type StockStatus } from "@/lib/stock";

type Variant = "primary" | "whole" | "ghost" | "outline" | "danger";

const variants: Record<Variant, string> = {
  primary: "bg-retail text-white hover:bg-retail-deep",
  whole: "bg-whole text-white hover:bg-whole-deep",
  outline: "border border-line-strong bg-surface text-ink hover:bg-paper",
  ghost: "text-ink hover:bg-ink/5",
  danger: "border border-bad/30 bg-surface text-bad hover:bg-bad-soft",
};

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-field px-4 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export function Button({
  variant = "primary",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={cn(base, variants[variant], className)} {...props} />;
}

export function LinkButton({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cn(base, variants[variant], className)} {...props} />;
}

export const inputClass =
  "block min-h-11 w-full rounded-field border border-line-strong bg-surface px-3 text-ink placeholder:text-muted/70 focus:border-retail focus:outline-none focus:ring-2 focus:ring-retail/25";

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-sm text-muted">{hint}</span>}
      {error && <span className="mt-1 block text-sm text-bad">{error}</span>}
    </label>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(inputClass, className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(inputClass, "pr-8", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(inputClass, "min-h-20 py-2", className)} {...props} />;
}

export function Panel({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn("rounded-panel border border-line bg-surface p-4 sm:p-5", className)}
      {...props}
    />
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  back,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-5">
      {back && (
        <Link href={back.href} className="mb-2 inline-block text-sm font-semibold text-retail hover:underline">
          ‹ {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function StockBadge({ status }: { status: StockStatus }) {
  const style = {
    in: "bg-ok-soft text-ok",
    low: "bg-warn-soft text-warn",
    out: "bg-bad-soft text-bad",
  }[status];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-semibold", style)}>
      <span aria-hidden className="size-2 rounded-full bg-current" />
      {STOCK_LABEL[status]}
    </span>
  );
}

export function ModeTag({ mode }: { mode: "retail" | "wholesale" }) {
  return (
    <span
      className={cn(
        "inline-block rounded-full px-2 py-0.5 text-xs font-semibold",
        mode === "retail" ? "bg-retail-soft text-retail-deep" : "bg-whole-soft text-whole-deep",
      )}
    >
      {mode === "retail" ? "Retail" : "Wholesale"}
    </span>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-panel border border-dashed border-line-strong px-5 py-10 text-center">
      <p className="font-display text-lg font-semibold">{title}</p>
      {children && <div className="mt-2 text-muted">{children}</div>}
    </div>
  );
}

export function Notice({ tone = "bad", children }: { tone?: "bad" | "ok" | "warn"; children: ReactNode }) {
  const style = { bad: "bg-bad-soft text-bad", ok: "bg-ok-soft text-ok", warn: "bg-warn-soft text-warn" }[tone];
  return (
    <p role={tone === "bad" ? "alert" : "status"} className={cn("rounded-field px-3 py-2 text-sm font-semibold", style)}>
      {children}
    </p>
  );
}
