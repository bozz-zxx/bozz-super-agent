import { z } from 'zod'
import { PUBLIC_SETTING_KEYS, SECRET_SETTING_KEYS } from '../constants/settings'

export const emptyPayloadSchema = z.object({}).strict()

export const settingKeySchema = z.enum(PUBLIC_SETTING_KEYS)
export const secretKeySchema = z.enum(SECRET_SETTING_KEYS)

export const settingSetSchema = z
  .object({
    key: settingKeySchema,
    value: z.string().max(2000),
  })
  .strict()

export const settingDeleteSchema = z
  .object({
    key: settingKeySchema,
  })
  .strict()

export const secretSetSchema = z
  .object({
    key: secretKeySchema,
    value: z.string().trim().min(1).max(2000),
  })
  .strict()

export const secretClearSchema = z
  .object({
    key: secretKeySchema,
  })
  .strict()

const workerImageSchema = z
  .object({
    mediaType: z.enum(['image/png', 'image/jpeg', 'image/gif', 'image/webp']),
    dataBase64: z.string().min(1).max(6_000_000),
  })
  .strict()

export const workerRunSchema = z
  .object({
    text: z.string().trim().max(8000),
    images: z.array(workerImageSchema).max(4).optional(),
  })
  .strict()
  .refine((value) => value.text.length > 0 || (value.images?.length ?? 0) > 0, {
    message: '请输入内容或上传图片',
  })
