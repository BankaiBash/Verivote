"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { cn } from "@/lib/cn";
import { RoleSwitcher } from "./role-switcher";

const links = [
  { href: "/vote", label: "Vote" },
  { href: "/audit", label: "Audit Explorer" },
  { href: "/results", label: "Live Results" },
  { href: "/admin", label: "Admin" },
];

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="VeriVote home">
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden>
        <rect x="0.5" y="0.5" width="21" height="21" stroke="#27272A" />
        <path
          d="M6 11.5l3.5 3.5L16 7.5"
          stroke="#10B981"
          strokeWidth="1.75"
          strokeLinecap="square"
        />
      </svg>
      <span className="text-[15px] font-semibold tracking-tight">VeriVote</span>
    </Link>
  );
}

export function TopNav() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-obsidian/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 sm:px-6 md:h-14 md:flex-nowrap">
        <div className="flex h-14 items-center gap-10 md:h-auto">
          <Logo />
        </div>
        <nav
          className="order-last -mx-4 flex w-[calc(100%+2rem)] items-center gap-1 overflow-x-auto border-t border-line px-3 md:order-none md:mx-0 md:w-auto md:flex-1 md:border-0 md:px-0 md:pl-4"
          aria-label="Primary"
        >
          {links.map((l) => {
            const active = pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative whitespace-nowrap px-3 py-3.5 text-sm transition-colors md:py-4",
                  active ? "text-ink" : "text-muted hover:text-ink",
                )}
              >
                {l.label}
                {active && (
                  <motion.span
                    layoutId="nav-underline"
                    className="absolute inset-x-3 -bottom-px h-px bg-ink"
                  />
                )}
              </Link>
            );
          })}
        </nav>
        <RoleSwitcher />
      </div>
    </header>
  );
}
