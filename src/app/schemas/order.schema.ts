import { RxJsonSchema } from 'rxdb';
import { CustomerOrder } from '../types/order.types';

export const OrderSchema: RxJsonSchema<CustomerOrder> = {
  title: 'customer order',
  version: 0,
  primaryKey: 'reference',
  type: 'object',
  properties: {
    reference: { type: 'string', maxLength: 36 },
    createdAt: { type: 'number' },
    total: { type: 'number', minimum: 0 },
    lines: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        properties: {
          productId: { type: 'string' },
          name: { type: 'string' },
          unitPrice: { type: 'number', minimum: 0 },
          quantity: { type: 'integer', minimum: 1 },
        },
        required: ['productId', 'name', 'unitPrice', 'quantity'],
      },
    },
  },
  required: ['reference', 'createdAt', 'total', 'lines'],
};
