"use client";

import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { ChevronsRight, Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

const HANDLE = 48;
const PAD = 4;

export function SlideToConfirm({
  onConfirm,
  disabled,
  busy,
}: {
  onConfirm: () => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const [max, setMax] = useState(0);

  useEffect(() => {
    const measure = () => {
      if (track.current) setMax(track.current.clientWidth - HANDLE - PAD * 2);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // Snap back if a confirm attempt finished without success (e.g. error).
  useEffect(() => {
    if (!busy && x.get() > 0) animate(x, 0, { type: "spring", stiffness: 400, damping: 30 });
  }, [busy, x]);

  const fill = useTransform(x, (v) => v + HANDLE + PAD);
  const labelOpacity = useTransform(x, [0, Math.max(max, 1) * 0.6], [1, 0]);

  function commit() {
    animate(x, max, { type: "spring", stiffness: 500, damping: 40 });
    onConfirm();
  }

  const locked = disabled || busy;

  return (
    <div
      ref={track}
      className={cn(
        "relative h-14 select-none overflow-hidden rounded-full border bg-obsidian transition-colors",
        locked && !busy ? "border-line opacity-50" : "border-line",
      )}
    >
      <motion.div
        className="absolute inset-y-0 left-0 rounded-full bg-ink/10"
        style={{ width: fill }}
      />
      <motion.span
        style={{ opacity: labelOpacity }}
        className="pointer-events-none absolute inset-0 flex items-center justify-center pl-8 text-sm text-muted"
      >
        {disabled ? "Select a candidate to continue" : "Slide to confirm ballot"}
      </motion.span>
      <motion.button
        type="button"
        role="slider"
        aria-label="Slide to confirm ballot"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={0}
        aria-disabled={locked}
        drag={locked ? false : "x"}
        dragConstraints={{ left: 0, right: max }}
        dragElastic={0}
        dragMomentum={false}
        style={{ x, width: HANDLE, height: HANDLE, left: PAD, top: PAD }}
        whileTap={locked ? undefined : { scale: 0.96 }}
        onDragEnd={() => {
          if (x.get() >= max * 0.9) commit();
          else animate(x, 0, { type: "spring", stiffness: 500, damping: 35 });
        }}
        onKeyDown={(e) => {
          if (!locked && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            commit();
          }
        }}
        className="absolute flex cursor-grab items-center justify-center rounded-full bg-ink text-obsidian active:cursor-grabbing"
      >
        {busy ? <Loader2 size={18} className="animate-spin" /> : <ChevronsRight size={18} />}
      </motion.button>
    </div>
  );
}
