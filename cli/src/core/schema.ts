import { z } from "zod";

export const DOMAINS = ["frontend", "backend", "database", "git", "ops"] as const;
export const DomainSchema = z.enum(DOMAINS);
export type Domain = z.infer<typeof DomainSchema>;

export const MODULE_DOMAINS = [...DOMAINS, "bridge"] as const;
export const ModuleDomainSchema = z.enum(MODULE_DOMAINS);
export type ModuleDomain = z.infer<typeof ModuleDomainSchema>;

export const DOMAIN_GUIDE_FILES: Readonly<Record<Domain, string>> = {
  frontend: "FRONTEND_GUIDE.md",
  backend: "BACKEND_GUIDE.md",
  database: "DATABASE_GUIDE.md",
  git: "GIT_GUIDE.md",
  ops: "OPS_GUIDE.md",
};

export function getGuideFilename(domain: Domain): string {
  return DOMAIN_GUIDE_FILES[domain];
}

const ModuleIdSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9][a-z0-9/_-]*$/, "Module ID must use lowercase letters, numbers, '/', '_', or '-'");

const TagOrIdSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9][a-z0-9/:_-]*$/, "Reference must be a valid module ID or capability tag");

const SlugSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9][a-z0-9_-]*$/, "Identifier must use lowercase letters, numbers, '_' or '-'");

export const ModuleFrontmatterSchema = z
  .object({
    id: ModuleIdSchema,
    domain: ModuleDomainSchema,
    group: z.string().min(1),
    title: z.string().min(1),
    description: z.string().min(1),
    order: z.number().int().min(0),
    provides: z.array(TagOrIdSchema).default([]),
    requires: z.array(TagOrIdSchema).default([]),
    conflicts: z.array(TagOrIdSchema).default([]),
    auto_include: z.array(ModuleIdSchema).default([]),
  })
  .strict();

export type ModuleFrontmatter = z.infer<typeof ModuleFrontmatterSchema>;

const UniqueDomainsSchema = z
  .array(DomainSchema)
  .min(1)
  .refine((items) => new Set(items).size === items.length, {
    message: "Domains must not contain duplicates",
  });

export const PresetSchema = z
  .object({
    id: SlugSchema,
    title: z.string().min(1),
    description: z.string().min(1),
    domains: UniqueDomainsSchema,
    modules: z.array(ModuleIdSchema).min(1),
  })
  .strict();

export type PresetConfig = z.infer<typeof PresetSchema>;

export const GuidesManifestSchema = z
  .object({
    schemaVersion: z.literal(1),
    catalogVersion: z.string().min(1),
    outDir: z.string().min(1),
    domains: UniqueDomainsSchema,
    preset: SlugSchema.nullable(),
    selected: z.array(ModuleIdSchema),
    resolved: z.array(ModuleIdSchema).min(1),
  })
  .strict();

export type GuidesManifest = z.infer<typeof GuidesManifestSchema>;
