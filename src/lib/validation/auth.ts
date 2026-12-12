import { z } from "zod";
import { CLUB_ROLES } from "@/lib/constants/roles";

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(80),
  email: z.string().trim().email("Please enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128),
  clubName: z
    .string()
    .trim()
    .max(80, "Club name must be 80 characters or less.")
    .optional()
    .default(""),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters.").max(128),
    confirmPassword: z.string().min(8, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(80),
  department: z.string().trim().max(80).optional().default(""),
  graduationYear: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine(
      (val) => val === "" || (/^\d{4}$/.test(val) && Number(val) >= 2000 && Number(val) <= 2100),
      "Enter a valid 4-digit graduation year (2000–2100)."
    ),
  phone: z.string().trim().max(30).optional().default(""),
  bio: z.string().trim().max(400).optional().default(""),
});

export const createClubSchema = z.object({
  name: z.string().trim().min(2, "Club name must be at least 2 characters.").max(80),
  tagline: z.string().trim().max(120).optional().default(""),
  institutionName: z.string().trim().max(100).optional().default(""),
  termLabel: z.string().trim().max(60).optional().default("Academic Year 2026-27"),
});

export const updateClubSchema = z.object({
  name: z.string().trim().min(2, "Club name must be at least 2 characters.").max(80),
  tagline: z.string().trim().max(120).optional().default(""),
  description: z.string().trim().max(600).optional().default(""),
  institutionName: z.string().trim().max(100).optional().default(""),
  collegeName: z.string().trim().max(100).optional().default(""),
  termLabel: z.string().trim().max(60).optional().default("Academic Year 2026-27"),
});

export const updateMemberRoleSchema = z.object({
  memberId: z.string().uuid("Invalid member identifier."),
  role: z.enum(CLUB_ROLES),
  title: z.string().trim().max(80).optional().default(""),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type CreateClubInput = z.infer<typeof createClubSchema>;
export type UpdateClubInput = z.infer<typeof updateClubSchema>;
