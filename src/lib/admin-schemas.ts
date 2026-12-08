import { z } from "zod";

const text = (max: number) => z.string().trim().min(1).max(max);
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

const isoDate = z.iso.datetime({ offset: true }).transform((v) => new Date(v));

export const electionCreateSchema = z
  .strictObject({
    title: text(120),
    description: text(1000),
    startsAt: isoDate,
    endsAt: isoDate,
  })
  .refine((v) => v.endsAt > v.startsAt, { message: "End must be after start", path: ["endsAt"] });

export const electionUpdateSchema = z.strictObject({
  title: text(120).optional(),
  description: text(1000).optional(),
  startsAt: isoDate.optional(),
  endsAt: isoDate.optional(),
});

export const statusSchema = z.strictObject({ status: z.enum(["ACTIVE", "CLOSED"]) });

export const candidateCreateSchema = z.strictObject({
  name: text(100),
  party: optText(100),
  manifesto: optText(500),
  avatarUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || /^https?:\/\//.test(v), "Must be an http(s) URL")
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
});

export const candidateUpdateSchema = candidateCreateSchema.partial();

export const tamperSchema = z.strictObject({ electionId: z.string().min(1).max(64).optional() });
