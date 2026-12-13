import { z } from 'zod';

const emptyToUndefined = (value: unknown): unknown => {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
};

const isoDateTimeField = z
  .string()
  .trim()
  .min(1, 'Event date and time is required')
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Invalid ISO-8601 datetime format',
  })
  .transform((val) => new Date(val));

const ticketPriceField = z
  .number({ invalid_type_error: 'Ticket price must be a number' })
  .finite('Ticket price must be a finite number')
  .min(0, 'Ticket price cannot be negative')
  .refine((val) => Math.abs(val * 100 - Math.round(val * 100)) < 1e-6, {
    message: 'Ticket price can have at most 2 decimal places',
  });

const seatsAvailableField = z
  .number({ invalid_type_error: 'Seats available must be a number' })
  .int('Seats available must be a whole number')
  .min(0, 'Seats available cannot be negative');

export const createEventSchema = z.object({
  eventCode: z
    .string()
    .trim()
    .min(1, 'Event code is required')
    .max(50, 'Event code must be at most 50 characters'),
  name: z
    .string()
    .trim()
    .min(1, 'Event name is required')
    .max(200, 'Event name must be at most 200 characters'),
  venue: z
    .string()
    .trim()
    .min(1, 'Venue is required')
    .max(200, 'Venue must be at most 200 characters'),
  category: z
    .string()
    .trim()
    .min(1, 'Category is required')
    .max(80, 'Category must be at most 80 characters'),
  eventDateTime: isoDateTimeField,
  ticketPrice: ticketPriceField,
  seatsAvailable: seatsAvailableField,
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

const optionalDateQueryField = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: 'Invalid ISO-8601 date query parameter',
    })
    .transform((val) => new Date(val))
    .optional(),
);

const optionalNonNegativePriceField = z.preprocess(
  emptyToUndefined,
  z
    .union([z.number(), z.string()])
    .transform((val, ctx) => {
      const parsed = typeof val === 'number' ? val : Number(val.trim());
      if (!Number.isFinite(parsed) || (typeof val === 'string' && val.trim() === '')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Price filter must be a valid number',
        });
        return z.NEVER;
      }
      if (parsed < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Price filter cannot be negative',
        });
        return z.NEVER;
      }
      return parsed;
    })
    .optional(),
);

export const searchEventsQuerySchema = z
  .object({
    name: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(1).max(200).optional(),
    ),
    venue: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(1).max(200).optional(),
    ),
    category: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(1).max(80).optional(),
    ),
    startDate: optionalDateQueryField,
    endDate: optionalDateQueryField,
    minPrice: optionalNonNegativePriceField,
    maxPrice: optionalNonNegativePriceField,
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.startDate > data.endDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'endDate must be greater than or equal to startDate',
      });
    }
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxPrice'],
        message: 'maxPrice must be greater than or equal to minPrice',
      });
    }
  });
