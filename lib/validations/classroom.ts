import { z } from "zod";

export const JOIN_CODE_LENGTH = 6;

export const classroomSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name must be 80 characters or fewer"),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or fewer")
    .optional()
    .transform((value) => (value ? value : null)),
});

export const joinCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6}$/, "Join codes are exactly 6 letters or numbers"),
});

export type ClassroomInput = z.input<typeof classroomSchema>;
export type JoinCodeInput = z.input<typeof joinCodeSchema>;
