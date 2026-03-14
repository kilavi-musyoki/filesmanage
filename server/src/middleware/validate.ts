import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';

/**
 * Creates an Express middleware that validates the request body, query, or params
 * against a Zod schema. Throws a ZodError on failure (caught by errorHandler).
 */
export function validate(schema: ZodSchema, source: 'body' | 'query' | 'params' = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const data = req[source];
    const result = schema.safeParse(data);

    if (!result.success) {
      next(result.error);
      return;
    }

    // Replace with parsed & coerced values
    (req as any)[source] = result.data;
    next();
  };
}
