"use client";

import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { cn } from "@/lib/cn";
import { useRole, type Role } from "./role-context";

const roles: { id: Role; label: string; short: string; home: string }[] = [
  { id: "voter", label: "Demo Voter", short: "Voter", home: "/vote" },
  { id: "admin", label: "Demo Admin", short: "Admin", home: "/admin" },
];

export function RoleSwitcher() {
  const { role, setRole } = useRole();
  const router = useRouter();

  function choose(r: (typeof roles)[number]) {
    setRole(r.id);
    router.push(r.home);
  }

  return (
    <div className="flex items-center gap-3">
      <span className="hidden font-mono text-[10px] uppercase tracking-widest text-faint lg:block">
        Demo Role
      </span>
      <div
        role="radiogroup"
        aria-label="Demo role switcher"
        className="flex rounded-full border border-line bg-slate p-0.5"
      >
        {roles.map((r) => {
          const active = role === r.id;
          return (
            <button
              key={r.id}
              role="radio"
              aria-checked={active}
              onClick={() => choose(r)}
              className={cn(
                "relative rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                active ? "text-obsidian" : "text-muted hover:text-ink",
              )}
            >
              {active && (
                <motion.span
                  layoutId="role-pill"
                  className="absolute inset-0 rounded-full bg-ink"
                  transition={{ type: "spring", stiffness: 500, damping: 38 }}
                />
              )}
              <span className="relative">
                <span className="sm:hidden">{r.short}</span>
                <span className="hidden sm:inline">{r.label}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
