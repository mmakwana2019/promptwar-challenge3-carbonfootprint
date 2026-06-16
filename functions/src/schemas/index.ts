import { z } from 'zod';

export const TransportSchema = z.object({
  milesDriven: z.number().nonnegative().default(0),
  carType: z.enum(['electric', 'hybrid', 'gas', 'none']).default('none'),
  publicTransportHours: z.number().nonnegative().default(0)
});

export const EnergySchema = z.object({
  electricityKwh: z.number().nonnegative().default(0),
  gasTherm: z.number().nonnegative().default(0),
  renewablePercent: z.number().min(0).max(100).default(0)
});

export const DietSchema = z.object({
  dietType: z.enum(['vegan', 'vegetarian', 'average', 'meat-heavy']).default('average')
});

export const ShoppingSchema = z.object({
  monthlySpend: z.number().nonnegative().default(0),
  categoryType: z.enum(['minimal', 'average', 'heavy']).default('average')
});

export const TravelSchema = z.object({
  flightHours: z.number().nonnegative().default(0)
});

export const CarbonEntrySchema = z.object({
  date: z.string().datetime().or(z.string()), // Allow ISO strings or dates
  transport: TransportSchema,
  energy: EnergySchema,
  diet: DietSchema,
  shopping: ShoppingSchema,
  travel: TravelSchema
});

export type CarbonEntry = z.infer<typeof CarbonEntrySchema>;
