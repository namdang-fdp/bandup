import { z } from "zod";
export const passwordSchema = z
  .string()
  .min(8)
  .max(128)
  .refine(
    (v) =>
      v.trim().length > 0 &&
      !/^(?:password|qwerty|12345678|letmein|iloveyou|admin|bandup|abc123|welcome|11111111)[\d!@#$]*$/i.test(
        v,
      ),
  );
