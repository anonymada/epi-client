export interface OrderProduct {
  productId: string;
  name: string;
  unitPrice: number;
}

export interface OrderLine extends OrderProduct {
  quantity: number;
}

export interface CustomerOrder {
  reference: string;
  createdAt: number;
  lines: readonly Readonly<OrderLine>[];
  total: number;
}

// Accumulate hundredths of the configured currency to avoid floating-point drift in totals.
export function orderTotal(lines: readonly OrderLine[]): number {
  return (
    lines.reduce((total, line) => total + Math.round(line.unitPrice * 100) * line.quantity, 0) / 100
  );
}
