"use client";

import { motion } from "framer-motion";
import { Card, CardBody } from "./card";
import { Badge } from "./badge";

export function PageHeader({
  eyebrow,
  title,
  description,
  badge,
}: {
  eyebrow: string;
  title: string;
  description: string;
  badge?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-8"
    >
      <div>
        <p className="mb-3 font-mono text-[11px] uppercase tracking-widest text-faint">
          {eyebrow}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
          {description}
        </p>
      </div>
      {badge}
    </motion.div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  hint,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  hint?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.08, ease: "easeOut" }}
    >
      <Card className="border-dashed">
        <CardBody className="flex flex-col items-center px-6 py-20 text-center">
          <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-obsidian text-muted">
            {icon}
          </div>
          <h2 className="text-base font-medium">{title}</h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
            {description}
          </p>
          {hint && (
            <Badge mono className="mt-6">
              {hint}
            </Badge>
          )}
        </CardBody>
      </Card>
    </motion.div>
  );
}
