import { z } from "zod";
import { fields, kinds, type SiteConfig } from "./defaults";
const url = z
  .string()
  .max(1200)
  .refine(
    (v) => !v || /^https:\/\/[^/\s]+\//i.test(v) || /^\/[a-z0-9_-]/i.test(v),
  );
export const configSchema = z.strictObject(
  Object.fromEntries(
    Object.entries(fields).map(([key, f]) => [
      key,
      "min" in f
        ? z.number().min(f.min).max(f.max)
        : typeof f.value === "boolean"
          ? z.boolean()
          : "options" in f && f.options
            ? z.enum(f.options)
            : f.value.startsWith("#")
              ? z.string().regex(/^#[0-9a-f]{6}$/i)
              : key === "email"
                ? z.union([z.literal(""), z.email()])
                : ["musicFile", "sprite"].includes(key)
                  ? url
                  : z
                      .string()
                      .trim()
                      .min(1)
                      .max(key === "name" ? 48 : 600),
    ]),
  ),
) as unknown as z.ZodType<SiteConfig>;
export const itemSchema = z.strictObject({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),
  kind: z.enum(kinds),
  title: z.string().trim().min(1).max(90),
  description: z.string().max(1800),
  image: url,
  link: url,
  position: z.number().int().min(0).max(500),
  visible: z.boolean(),
});
export const siteSchema = z
  .strictObject({ config: configSchema, items: z.array(itemSchema).max(120) })
  .refine((s) => new Set(s.items.map((x) => x.id)).size === s.items.length)
  .refine(
    (s) => s.items.filter((v) => v.kind === "project" && v.visible).length <= 9,
    "Keep up to nine published project pads to avoid overlap.",
  );
