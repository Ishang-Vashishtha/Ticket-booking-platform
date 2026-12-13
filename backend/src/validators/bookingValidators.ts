import { z } from 'zod';

const positiveWholeNumber = (fieldName: string) =>
  z
    .number({ invalid_type_error: `${fieldName} must be a whole number` })
    .int(`${fieldName} must be a whole number`)
    .min(1, `${fieldName} must be at least 1`);

export const bookTicketsSchema = z.object({
  tickets: positiveWholeNumber('tickets'),
});

export const addSeatsSchema = z.object({
  seats: positiveWholeNumber('seats'),
});
