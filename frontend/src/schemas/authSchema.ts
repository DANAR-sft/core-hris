import { z } from 'zod'

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, { error: 'Email wajib diisi.' })
    .pipe(z.email({ error: 'Format email tidak valid.' })),
  password: z.string().min(1, { error: 'Password wajib diisi.' }),
})

export type LoginFormValues = z.infer<typeof loginSchema>
