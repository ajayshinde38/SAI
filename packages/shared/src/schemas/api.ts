import { z } from 'zod';
import { CHAKRA_IDS } from '../constants/chakras.js';
import { EMOTION_KEYS } from '../constants/archetypes.js';

export const LanguageSchema = z.enum(['en', 'hi', 'mr', 'hinglish']);
export type Language = z.infer<typeof LanguageSchema>;

export const ConsentKindSchema = z.enum([
  'terms',
  'privacy',
  'chat_analysis',
  'face_scan',
  'face_descriptor',
  'twin',
]);
export type ConsentKind = z.infer<typeof ConsentKindSchema>;

export const SessionKindSchema = z.enum(['sai', 'twin']);
export type SessionKind = z.infer<typeof SessionKindSchema>;

export const ActionStatusSchema = z.enum(['open', 'done', 'not_acted', 'recurring', 'skipped']);
export type ActionStatus = z.infer<typeof ActionStatusSchema>;

export const MemoryKindSchema = z.enum(['goal', 'value', 'pattern', 'context', 'preference']);
export type MemoryKind = z.infer<typeof MemoryKindSchema>;

export const ProfilePatchSchema = z
  .object({
    displayName: z.string().trim().min(1).max(80).optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
    language: LanguageSchema.optional(),
    ageConfirmed18: z.boolean().optional(),
    onboardingCompleted: z.boolean().optional(),
  })
  .strict();

export const ConsentCreateSchema = z
  .object({
    kind: ConsentKindSchema,
    version: z.string().trim().min(1).max(32),
    granted: z.boolean(),
  })
  .strict();

export const ChatStreamRequestSchema = z
  .object({
    sessionId: z.string().uuid().nullable(),
    kind: SessionKindSchema.default('sai'),
    message: z.string().trim().min(1).max(4000),
    clientMsgId: z.string().uuid(),
  })
  .strict();

export const ChatRegenerateRequestSchema = z
  .object({
    sessionId: z.string().uuid(),
  })
  .strict();

export const SessionListQuerySchema = z
  .object({
    kind: SessionKindSchema.optional(),
    cursor: z.string().datetime().optional(),
    q: z.string().trim().max(120).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export const SessionRenameSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
  })
  .strict();

export const ActionPatchSchema = z
  .object({
    status: ActionStatusSchema,
  })
  .strict();

export const MemoryPatchSchema = z
  .object({
    content: z.string().trim().min(1).max(500).optional(),
    kind: MemoryKindSchema.optional(),
    active: z.boolean().optional(),
  })
  .strict();

export const HealingSessionCreateSchema = z
  .object({
    chakra: z.enum([...CHAKRA_IDS, 'universal']),
    frequencyHz: z.number().int().min(100).max(2000),
  })
  .strict();

export const HealingSessionPatchSchema = z
  .object({
    durationSeconds: z.number().int().min(0).max(14400),
    completed: z.boolean(),
  })
  .strict();

export const AuraScanCreateSchema = z
  .object({
    emotions: z.record(z.enum(EMOTION_KEYS), z.number().min(0).max(1)),
    dominantEmotion: z.enum(EMOTION_KEYS),
    energyBand: z.enum(['high', 'low']),
    archetype: z.string().trim().min(1).max(80),
    chakra: z.enum(CHAKRA_IDS),
    frequencyHz: z.number().int().min(100).max(2000),
  })
  .strict();

export const FaceDescriptorSchema = z
  .object({
    embedding: z.array(z.number().finite()).length(128),
  })
  .strict();

export const TwinUpdateSchema = z
  .object({
    twinName: z.string().trim().min(1).max(80),
    filter: z.enum(['none', 'dramatic', 'ethereal', 'mystic']).default('none'),
    auraIntensity: z.number().int().min(0).max(100).default(50),
  })
  .strict();

export const AccountDeleteSchema = z
  .object({
    confirm: z.literal('DELETE'),
  })
  .strict();

export const HistoryRangeQuerySchema = z
  .object({
    range: z.enum(['7d', '30d', '90d']).default('30d'),
  })
  .strict();
