"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { useEffect, useEffectEvent, useRef, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Card({ children, className, href }: { children: ReactNode; className?: string; href?: string }) {
  const cls = cx("block rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-line", href && "active:scale-[0.99] transition", className);
  return href ? (
    <Link href={href} className={cls}>
      {children}
    </Link>
  ) : (
    <div className={cls}>{children}</div>
  );
}

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h1 className="text-xl font-bold">{children}</h1>
      {action}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 mt-5 flex items-center justify-between gap-2">
      <h2 className="text-sm font-semibold text-muted">{children}</h2>
      {action}
    </div>
  );
}

/**
 * Labeled form field. Use `group` when the content is buttons (Chips): a <label> around
 * buttons would make a tap on the label press the first button.
 */
export function Field({
  label,
  hint,
  children,
  required,
  group,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  required?: boolean;
  group?: boolean;
}) {
  const Tag = group ? "div" : "label";
  return (
    <Tag className="block" {...(group ? { role: "group", "aria-label": label } : {})}>
      <span className="mb-1 block text-sm font-medium">
        {label}
        {required && <span className="text-danger"> *</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </Tag>
  );
}

const inputCls =
  "w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:opacity-60";

/**
 * Puts the cursor after the text when a field is entered, so the old value is easy to delete.
 * Phones place the cursor where the finger landed (often before the text) right after focus,
 * so this runs on the next frame and again a moment later.
 */
function cursorToEnd(el: HTMLInputElement | HTMLTextAreaElement) {
  const move = () => {
    // Leave it alone once text is selected (select all, or typing that replaces a selection).
    if (document.activeElement !== el || el.selectionStart !== el.selectionEnd) return;
    const end = el.value.length;
    try {
      el.setSelectionRange(end, end);
    } catch {} // some field types (email) don't support it
  };
  // Not right away: whatever selects the text on focus (select all) gets to run first.
  requestAnimationFrame(move);
  setTimeout(move, 80);
}

const TEXT_TYPES = [undefined, "text", "number", "tel", "email", "search", "url"];

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  // A real number field doesn't let the page move the cursor, so numbers are text fields
  // that open the number keyboard (values are read with num(), which accepts "." and ",").
  const numeric = props.type === "number";
  const textLike = TEXT_TYPES.includes(props.type);
  return (
    <input
      {...props}
      type={numeric ? "text" : props.type}
      inputMode={props.inputMode ?? (numeric ? "decimal" : undefined)}
      autoComplete={props.autoComplete ?? (numeric ? "off" : undefined)}
      dir={props.dir ?? (numeric || props.type === "tel" || props.type === "date" ? "ltr" : undefined)}
      className={cx(inputCls, (numeric || props.type === "date") && "text-right", props.className)}
      onFocus={(e) => {
        props.onFocus?.(e);
        if (textLike) cursorToEnd(e.currentTarget);
      }}
    />
  );
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx(inputCls, "appearance-none", props.className)} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={2}
      {...props}
      className={cx(inputCls, props.className)}
      onFocus={(e) => {
        props.onFocus?.(e);
        cursorToEnd(e.currentTarget);
      }}
    />
  );
}

type BtnProps = {
  children: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  variant?: "primary" | "secondary" | "danger" | "ghost";
  disabled?: boolean;
  className?: string;
  href?: string;
};

export function Button({ children, onClick, type = "button", variant = "primary", disabled, className, href }: BtnProps) {
  const cls = cx(
    "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-semibold transition active:scale-[0.98] disabled:opacity-50",
    variant === "primary" && "bg-brand text-white shadow-sm",
    variant === "secondary" && "bg-brand/10 text-brand",
    variant === "danger" && "bg-danger/10 text-danger",
    variant === "ghost" && "text-brand",
    className,
  );
  if (href)
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={cls}>
      {children}
    </button>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex w-full items-center justify-between py-2">
      <span>{label}</span>
      <span className={cx("relative h-7 w-12 rounded-full transition", checked ? "bg-brand" : "bg-line")}>
        <span className={cx("absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all", checked ? "right-6" : "right-1")} />
      </span>
    </button>
  );
}

/** Segmented choice, e.g. yes/no or a filter row. */
export function Chips<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T | null;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            "rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 transition",
            value === o.value ? "bg-brand text-white ring-brand" : "bg-surface text-fg ring-line",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Badge({ tone, children }: { tone: "red" | "amber" | "green" | "blue" | "gray"; children: ReactNode }) {
  const tones = {
    red: "bg-red-100 text-red-700",
    amber: "bg-amber-100 text-amber-800",
    green: "bg-emerald-100 text-emerald-700",
    blue: "bg-sky-100 text-sky-700",
    gray: "bg-slate-100 text-slate-600",
  };
  return <span className={cx("inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold", tones[tone])}>{children}</span>;
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line p-6 text-center text-muted">
      <p>{children}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <span className="h-8 w-8 animate-spin rounded-full border-4 border-brand/20 border-t-brand" />
    </div>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  // In a long form the message can be below the screen, so "save" would seem to do nothing.
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (children) ref.current?.scrollIntoView({ block: "center" });
  }, [children]);
  if (!children) return null;
  return (
    <p ref={ref} role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">
      {children}
    </p>
  );
}

type SheetProps = { onClose: () => void; title?: string; children: ReactNode };

/** Bottom sheet for choices on mobile. Closes by swiping down, the X, a tap on the dark area, or Escape. */
export function Sheet({ open, ...props }: SheetProps & { open: boolean }) {
  return open ? <OpenSheet {...props} /> : null;
}

const SWIPE_CLOSE_PX = 80;
const FLICK_MIN_PX = 25;
const FLICK_SPEED = 0.5; // px per ms
const SLIDE_MS = 300;

function OpenSheet({ onClose, title, children }: SheetProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const removeSheet = useEffectEvent(onClose);
  const slideClosed = useRef(() => {});

  useEffect(() => {
    const overlay = overlayRef.current!;
    const dim = dimRef.current!; // its own layer: changing only opacity and transform keeps the slide smooth
    const panel = panelRef.current!;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // the page behind stays still

    let start: { x: number; y: number; time: number } | null = null;
    let mode: "undecided" | "swipe" | "scroll" = "undecided";
    let dy = 0;
    let closing = false;

    const slideMs = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : SLIDE_MS;
    let animations = [
      panel.animate({ transform: ["translateY(100%)", "translateY(0)"] }, { duration: slideMs, easing: "ease-out" }),
      dim.animate({ opacity: [0, 1] }, { duration: slideMs }),
    ];

    /** Slides down from wherever the sheet is now, and removes it only once it is fully off screen. */
    const slideDown = () => {
      if (closing) return; // closing twice would run onClose twice
      closing = true;
      const from = { transform: getComputedStyle(panel).transform, opacity: Number(getComputedStyle(dim).opacity) };
      animations.forEach((a) => a.cancel());
      panel.style.transition = dim.style.transition = "none";
      panel.style.pointerEvents = "none"; // no taps on options that are sliding away
      const timing = { duration: slideMs, easing: "cubic-bezier(0.3, 0.3, 0.4, 1)", fill: "forwards" } as const;
      animations = [
        panel.animate({ transform: [from.transform, "translateY(100%)"] }, timing),
        dim.animate({ opacity: [from.opacity, 0] }, timing),
      ];
      animations[0].onfinish = () => removeSheet();
    };
    slideClosed.current = slideDown;

    const reset = () => {
      if (closing) return;
      start = null;
      dy = 0;
      panel.style.transition = "transform 200ms ease-out";
      dim.style.transition = "opacity 200ms";
      panel.style.transform = "";
      dim.style.opacity = "";
    };
    const onStart = (e: TouchEvent) => {
      if (closing) return;
      if (e.touches.length > 1) return reset();
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: e.timeStamp };
      mode = panel.contains(e.target as Node) ? "undecided" : "scroll";
      dy = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (closing) {
        if (e.cancelable) e.preventDefault();
        return;
      }
      const inPanel = panel.contains(e.target as Node);
      const canScroll = inPanel && panel.scrollHeight > panel.clientHeight;
      if (start && mode === "undecided") {
        const moveX = e.touches[0].clientX - start.x;
        const moveY = e.touches[0].clientY - start.y;
        if (moveX || moveY) mode = moveY > 0 && moveY > Math.abs(moveX) && panel.scrollTop <= 0 ? "swipe" : "scroll";
      }
      if (start && mode === "swipe") {
        dy = Math.max(0, e.touches[0].clientY - start.y);
        animations.forEach((a) => a.cancel()); // the finger takes over from the opening slide
        panel.style.transition = dim.style.transition = "none";
        panel.style.transform = `translateY(${dy}px)`;
        dim.style.opacity = String(Math.max(0, 1 - dy / panel.offsetHeight));
      }
      // iPhone ignores the overflow lock above, so also stop any move that isn't scrolling the sheet itself.
      if ((mode === "swipe" || !canScroll) && e.cancelable) e.preventDefault();
    };
    const onEnd = (e: TouchEvent) => {
      const speed = start ? dy / Math.max(1, e.timeStamp - start.time) : 0;
      const shouldClose = mode === "swipe" && (dy > SWIPE_CLOSE_PX || (dy > FLICK_MIN_PX && speed > FLICK_SPEED));
      if (shouldClose) slideDown();
      else reset();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && slideDown();

    // Added by hand because React's onTouchMove can't call preventDefault (it is passive).
    overlay.addEventListener("touchstart", onStart, { passive: true });
    overlay.addEventListener("touchmove", onMove, { passive: false });
    overlay.addEventListener("touchend", onEnd);
    overlay.addEventListener("touchcancel", reset);
    window.addEventListener("keydown", onKey);
    return () => {
      animations.forEach((a) => a.cancel());
      panel.style.pointerEvents = panel.style.transform = dim.style.opacity = "";
      document.body.style.overflow = oldOverflow;
      overlay.removeEventListener("touchstart", onStart);
      overlay.removeEventListener("touchmove", onMove);
      overlay.removeEventListener("touchend", onEnd);
      overlay.removeEventListener("touchcancel", reset);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-end justify-center overflow-hidden"
    >
      <div ref={dimRef} className="absolute inset-0 bg-black/40 will-change-[opacity]" onClick={() => slideClosed.current()} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative max-h-[80dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl bg-bg will-change-transform p-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-line" />
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={() => slideClosed.current()} aria-label="סגירה" className="-me-2 rounded-full p-2 text-muted active:bg-black/5">
            <X size={22} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Sticky save bar at the bottom of forms. */
export function FormActions({ children }: { children: ReactNode }) {
  return <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 -mx-4 mt-6 flex gap-2 bg-bg/95 px-4 py-3 backdrop-blur">{children}</div>;
}

export function Row({ label, value }: { label: string; value: ReactNode }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="flex justify-between gap-4 border-b border-line py-2 last:border-0">
      <span className="text-muted">{label}</span>
      <span className="text-left font-medium">{value}</span>
    </div>
  );
}
