import { Injectable } from '@angular/core';
import { defer, switchMap } from 'rxjs';
import { CustomerOrder, OrderLine, OrderProduct, orderTotal } from '../types/order.types';
import { DatabaseService } from './database.service';

@Injectable({ providedIn: 'root' })
export class OrderService {
  constructor(private database: DatabaseService) {}

  search(query: string) {
    const normalize = (value: string) =>
      value
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase();
    const term = normalize(query);
    return defer(() => this.database.get()).pipe(
      switchMap(db =>
        db.products.listAllProducts().pipe(
          switchMap(async products => {
            const matches = products.filter(product =>
              [product.name, product.idProduct].some(value => normalize(value).includes(term))
            );
            const suggestions: OrderProduct[] = [];
            for (const product of matches) {
              const prices = await db.prices.getProductPrices(product);
              const price = prices[prices.length - 1]?.sellingPrice;
              if (typeof price === 'number' && Number.isFinite(price) && price >= 0) {
                suggestions.push({
                  productId: product.idProduct,
                  name: product.name,
                  unitPrice: Math.round(price * 100) / 100,
                });
              }
              if (suggestions.length === 8) break;
            }
            return suggestions;
          })
        )
      )
    );
  }

  async productImage(productId: string): Promise<string | undefined> {
    try {
      const db = await this.database.get();
      const product = await db.products.findOne(productId).exec();
      if (product?.getAttachment(productId)) return await product.getImage(productId);
    } catch {
      // The order remains usable if the local image cannot be read.
    }
    return undefined;
  }

  async save(reference: string, lines: readonly OrderLine[]): Promise<CustomerOrder> {
    const total = orderTotal(lines);
    if (
      !lines.length ||
      new Set(lines.map(line => line.productId)).size !== lines.length ||
      lines.some(
        line =>
          !line.productId ||
          !line.name ||
          !Number.isSafeInteger(line.quantity) ||
          line.quantity < 1 ||
          !Number.isFinite(line.unitPrice) ||
          line.unitPrice < 0
      ) ||
      !Number.isSafeInteger(Math.round(total * 100))
    ) {
      throw new Error('Invalid customer order');
    }

    const db = await this.database.get();
    const document = await db.orders.insert({
      reference,
      createdAt: Date.now(),
      lines: lines.map(({ productId, name, unitPrice, quantity }) => ({
        productId,
        name,
        unitPrice,
        quantity,
      })),
      total,
    });
    return document.toJSON();
  }

  async list(): Promise<CustomerOrder[]> {
    const db = await this.database.get();
    const documents = await db.orders.find().sort({ createdAt: 'desc' }).exec();
    return documents.map(document => document.toJSON());
  }
}
