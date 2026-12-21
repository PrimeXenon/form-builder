import { z } from 'zod';
import { MESSAGES } from './messages.js';
import { MAX_MARGIN_MM } from './paper.js';

export const SCHEMA_VERSION = 1 as const;

// ---------------------------------------------------------------------------
// Kondisi (show/hide, required)
// ---------------------------------------------------------------------------

const PrimitiveSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);
export type Primitive = z.infer<typeof PrimitiveSchema>;

export type Condition =
  | { op: 'and' | 'or'; conditions: Condition[] }
  | { op: 'not'; condition: Condition }
  | { op: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains'; field: string; value: Primitive }
  | { op: 'in'; field: string; values: Primitive[] }
  | { op: 'empty' | 'notEmpty'; field: string };

export type LeafCondition = Exclude<Condition, { op: 'and' | 'or' | 'not' }>;

const fieldRef = z.string().min(1);

export const ConditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.union([
    z.object({ op: z.enum(['and', 'or']), conditions: z.array(ConditionSchema).min(1) }),
    z.object({ op: z.literal('not'), condition: ConditionSchema }),
    z.object({
      op: z.enum(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'contains']),
      field: fieldRef,
      value: PrimitiveSchema,
    }),
    z.object({ op: z.literal('in'), field: fieldRef, values: z.array(PrimitiveSchema) }),
    z.object({ op: z.enum(['empty', 'notEmpty']), field: fieldRef }),
  ]),
);

// ---------------------------------------------------------------------------
// Field
// ---------------------------------------------------------------------------

const baseShape = {
  id: z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/, MESSAGES.schema.invalidId),
  label: z.string(),
  description: z.string().optional(),
  required: z.boolean().optional(),
  visibleWhen: ConditionSchema.optional(),
  requiredWhen: ConditionSchema.optional(),
};
type BaseField = z.infer<z.ZodObject<typeof baseShape>>;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const isValidRegex = (src: string) => {
  try {
    new RegExp(src);
    return true;
  } catch {
    return false;
  }
};

export const TextFieldSchema = z.object({
  ...baseShape,
  type: z.literal('text'),
  placeholder: z.string().optional(),
  multiline: z.boolean().optional(),
  minLength: z.number().int().nonnegative().optional(),
  maxLength: z.number().int().positive().optional(),
  pattern: z.string().refine(isValidRegex, MESSAGES.schema.invalidPattern).optional(),
});

export const NumberFieldSchema = z.object({
  ...baseShape,
  type: z.literal('number'),
  placeholder: z.string().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  integer: z.boolean().optional(),
  unit: z.string().optional(),
});

export const DateFieldSchema = z.object({
  ...baseShape,
  type: z.literal('date'),
  min: isoDate.optional(),
  max: isoDate.optional(),
});

export const SelectFieldSchema = z.object({
  ...baseShape,
  type: z.literal('select'),
  options: z.array(z.object({ value: z.string(), label: z.string() })).min(1),
  multiple: z.boolean().optional(),
});

export const CheckboxFieldSchema = z.object({
  ...baseShape,
  type: z.literal('checkbox'),
});

/** Tipe field kustom dari plugin. Wajib berawalan `x-`. */
export const CustomFieldSchema = z.object({
  ...baseShape,
  type: z.string().regex(/^x-[a-z0-9][a-z0-9-]*$/),
  props: z.record(z.string(), z.unknown()).optional(),
});

export const LeafFieldSchema = z.union([
  TextFieldSchema,
  NumberFieldSchema,
  DateFieldSchema,
  SelectFieldSchema,
  CheckboxFieldSchema,
  CustomFieldSchema,
]);

export type TextField = z.infer<typeof TextFieldSchema>;
export type NumberField = z.infer<typeof NumberFieldSchema>;
export type DateField = z.infer<typeof DateFieldSchema>;
export type SelectField = z.infer<typeof SelectFieldSchema>;
export type CheckboxField = z.infer<typeof CheckboxFieldSchema>;
export type CustomField = z.infer<typeof CustomFieldSchema>;
export type LeafField = z.infer<typeof LeafFieldSchema>;

export const RepeaterFieldSchema = z.object({
  ...baseShape,
  type: z.literal('repeater'),
  columns: z.array(LeafFieldSchema).min(1),
  minRows: z.number().int().nonnegative().optional(),
  maxRows: z.number().int().positive().optional(),
});
export type RepeaterField = z.infer<typeof RepeaterFieldSchema>;

export type SectionField = BaseField & {
  type: 'section';
  children: Field[];
};

export type Field = LeafField | RepeaterField | SectionField;

export const SectionFieldSchema: z.ZodType<SectionField> = z.object({
  ...baseShape,
  type: z.literal('section'),
  children: z.array(z.lazy(() => FieldSchema)),
});

export const FieldSchema: z.ZodType<Field> = z.lazy(() =>
  z.union([LeafFieldSchema, RepeaterFieldSchema, SectionFieldSchema]),
);

// ---------------------------------------------------------------------------
// Form
// ---------------------------------------------------------------------------

export const PageSettingsSchema = z.object({
  // Sengaja `string`, bukan enum: id yang tidak dikenal jatuh ke A4 saat ditampilkan, skema tidak ditolak.
  paper: z.string(),
  orientation: z.enum(['portrait', 'landscape']).optional(),
  marginMm: z.number().min(0).max(MAX_MARGIN_MM).optional(),
});

const FormShapeSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: z.string().optional(),
  title: z.string(),
  description: z.string().optional(),
  /** Kertas untuk tampilan builder/renderer dan hasil cetak. Kosong = A4 portrait, margin 15 mm. */
  page: PageSettingsSchema.optional(),
  fields: z.array(FieldSchema),
});

export type FormDefinition = z.infer<typeof FormShapeSchema>;

/** Nilai isian form: kunci = id field. */
export type Values = Record<string, unknown>;

export { FormShapeSchema };
