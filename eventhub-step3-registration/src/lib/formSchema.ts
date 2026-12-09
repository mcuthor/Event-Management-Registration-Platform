import { z } from "zod";
import { CHOICE_TYPES, FIELD_TYPES } from "@/lib/constants";

const count = z.number().int().min(0).max(10000);

const fieldSchema = z
  .object({
    id: z.string().nullish(),
    label: z.string().trim().min(1, "Give every field a label").max(100, "Labels can be up to 100 characters"),
    type: z.enum(FIELD_TYPES),
    required: z.boolean(),
    placeholder: z.string().trim().max(100).nullish(),
    options: z.array(z.string().trim().min(1, "Options can't be empty").max(100, "Options can be up to 100 characters")).max(20, "Use at most 20 options").optional(),
    validation: z
      .object({
        minLength: count.optional(),
        maxLength: count.optional(),
        min: z.number().finite().optional(),
        max: z.number().finite().optional(),
      })
      .optional(),
  })
  .superRefine((f, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: "custom", message });
    if (CHOICE_TYPES.includes(f.type)) {
      const opts = f.options ?? [];
      if (opts.length < 2) issue(`Add at least 2 options to "${f.label}"`);
      if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length) issue(`"${f.label}" has repeated options`);
    }
    const v = f.validation;
    if (v?.minLength !== undefined && v.maxLength !== undefined && v.minLength > v.maxLength) {
      issue(`"${f.label}": minimum length is above the maximum`);
    }
    if (v?.min !== undefined && v.max !== undefined && v.min > v.max) {
      issue(`"${f.label}": minimum is above the maximum`);
    }
  });

export const formBuilderSchema = z.object({
  fields: z.array(fieldSchema).min(1, "Keep at least one field").max(30, "Use at most 30 fields"),
});
