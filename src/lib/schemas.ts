import { z } from "zod";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email());

export const requestOtpSchema = z.strictObject({ email });

export const verifyOtpSchema = z.strictObject({
  email,
  otp: z.string().regex(/^\d{6}$/, "OTP must be 6 digits"),
});

export type RequestOtpInput = z.infer<typeof requestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
