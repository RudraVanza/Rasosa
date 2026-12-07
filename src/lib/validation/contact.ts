import { z } from "zod";

export const contactInquirySchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(80),
  email: z.string().trim().email("Please enter a valid email address"),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{7,18}$/, "Please enter a valid phone number")
    .optional()
    .or(z.literal("")),
  subject: z.string().trim().min(3, "Please enter a subject").max(120),
  message: z
    .string()
    .trim()
    .min(10, "Please share a few details (min 10 characters)")
    .max(1500),
  // Honeypot field: real humans leave this empty
  companyWebsite: z.string().max(0).optional(),
});

export type ContactInquiryInput = z.infer<typeof contactInquirySchema>;
