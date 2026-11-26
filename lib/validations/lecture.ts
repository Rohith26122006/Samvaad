import { z } from "zod";

const MAX_DURATION_MS = 12 * 60 * 60 * 1000;

const dateField = (label: string) =>
  z
    .string()
    .min(1, `${label} is required`)
    .refine((value) => !Number.isNaN(Date.parse(value)), `${label} is not a valid date`)
    .transform((value) => new Date(value));

export const lectureSchema = z
  .object({
    classroomId: z.string().min(1, "Choose a classroom"),
    title: z
      .string()
      .trim()
      .min(2, "Title must be at least 2 characters")
      .max(120, "Title must be 120 characters or fewer"),
    description: z
      .string()
      .trim()
      .max(1000, "Description must be 1000 characters or fewer")
      .optional()
      .transform((value) => (value ? value : null)),
    scheduledStart: dateField("Start time"),
    scheduledEnd: dateField("End time"),
  })
  .refine((value) => value.scheduledEnd.getTime() > value.scheduledStart.getTime(), {
    message: "End time must be after the start time",
    path: ["scheduledEnd"],
  })
  .refine(
    (value) =>
      value.scheduledEnd.getTime() - value.scheduledStart.getTime() <= MAX_DURATION_MS,
    { message: "A lecture can be at most 12 hours long", path: ["scheduledEnd"] }
  );

export type LectureInput = z.input<typeof lectureSchema>;
