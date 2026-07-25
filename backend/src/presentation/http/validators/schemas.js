const { z } = require('zod');

const registerSchema = z.object({
  body: z.object({
    fullName: z.string().min(2).max(150),
    phone: z.string().min(9).max(30),
    email: z.string().email().optional().nullable(),
    password: z.string().min(6).max(100),
    role: z.enum(['citizen', 'collector', 'admin']).default('citizen'),
    preferredLang: z.enum(['en', 'sw']).optional(),
    collectorType: z.enum(['formal', 'informal']).optional(),
    zoneCode: z.string().max(50).optional(),
  }),
});

const loginSchema = z.object({
  body: z
    .object({
      phone: z.string().min(9).max(30).optional(),
      email: z.string().email().optional(),
      password: z.string().min(1),
    })
    .refine((data) => data.phone || data.email, {
      message: 'Phone or email is required',
    }),
});

const createWasteRequestSchema = z.object({
  body: z.object({
    latitude: z.coerce.number().min(-90).max(90),
    longitude: z.coerce.number().min(-180).max(180),
    addressLine: z.string().max(255).optional(),
    ward: z.string().max(100).optional(),
    city: z.string().max(100).optional(),
    region: z.string().max(100).optional(),
    label: z.string().max(150).optional(),
    category: z
      .enum([
        'organic',
        'plastic',
        'paper',
        'glass',
        'metal',
        'e_waste',
        'hazardous',
        'textile',
        'mixed',
        'other',
      ])
      .optional(),
    quantityEstimate: z.coerce.number().positive().optional(),
    quantityUnit: z.enum(['kg', 'bags', 'bins', 'liters']).optional(),
    description: z.string().max(2000).optional(),
    imageUrl: z.string().url().optional().or(z.literal('')).optional(),
    priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
    preferredPickupAt: z.string().datetime().optional(),
  }),
});

const assignSchema = z.object({
  body: z.object({
    wasteRequestId: z.string().uuid(),
    collectorId: z.string().uuid(),
    reason: z.string().max(500).optional(),
    method: z.enum(['manual', 'auto_rule', 'ai_smart']).optional(),
  }),
});

const completeTaskSchema = z.object({
  body: z.object({
    proofImageUrl: z.string().url().optional(),
    beforeImageUrl: z.string().url().optional(),
    afterImageUrl: z.string().url().optional(),
    notes: z.string().max(1000).optional(),
  }),
  params: z.object({
    id: z.string().uuid(),
  }),
});

module.exports = {
  registerSchema,
  loginSchema,
  createWasteRequestSchema,
  assignSchema,
  completeTaskSchema,
};
