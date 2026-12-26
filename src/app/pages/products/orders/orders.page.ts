import { LanguageService } from 'src/app/services/language.service';
import { AppSettingsService } from 'src/app/services/app-settings.service';
import { DeleteConfirmationService } from 'src/app/services/delete-confirmation.service';
import { CommonModule } from '@angular/common';
import { inject, Component, DestroyRef, ElementRef, OnInit, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonSearchbar,
  IonSpinner,
} from '@ionic/angular/standalone';
import { TranslateModule } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { add, close, remove, receiptOutline } from 'ionicons/icons';
import { catchError, map, of, Subject, switchMap, timer } from 'rxjs';
import { OrderService } from 'src/app/services/order.service';
import { printReceipt } from './print-receipt';
import { exportReceiptImage } from './receipt-image';
import { CustomerOrder, OrderLine, OrderProduct, orderTotal } from 'src/app/types/order.types';

interface DraftOrderLine extends OrderLine {
  image: Promise<string | undefined>;
}

@Component({
  selector: 'app-orders',
  standalone: true,
  templateUrl: './orders.page.html',
  styleUrls: ['./orders.page.scss'],
  imports: [
    CommonModule,
    TranslateModule,
    IonButton,
    IonContent,
    IonIcon,
    IonSearchbar,
    IonSpinner,
  ],
})
export class OrdersPage implements OnInit {
  readonly settings = inject(AppSettingsService);
  readonly language = inject(LanguageService);
  @ViewChild('printableReceipt') private printableReceipt?: ElementRef<HTMLElement>;

  reference = this.newReference();
  query = '';
  suggestions: OrderProduct[] = [];
  lines: DraftOrderLine[] = [];
  readonly defaultProductImage = 'assets/images/products.png';
  receipt?: CustomerOrder;
  history?: CustomerOrder[];
  historyOpen = false;
  historyLoading = false;
  searching = false;
  saving = false;
  exportingImage = false;
  searchError = false;
  error = '';
  announcement?: OrderLine;
  private readonly searches = new Subject<string>();

  constructor(
    private deleteConfirmation: DeleteConfirmationService,
    private orders: OrderService,
    private destroyRef: DestroyRef
  ) {
    addIcons({ add, close, remove, receiptOutline });
  }

  get total(): number {
    return orderTotal(this.lines);
  }

  get convertedTotal(): number | undefined {
    const conversion = this.settings.currencyConversion();
    if (!this.settings.settings().secondaryEnabled || !conversion) return;
    const amount = this.total * conversion.rate;
    return Number.isFinite(amount) ? amount : undefined;
  }

  ngOnInit() {
    this.searches
      .pipe(
        switchMap(query =>
          query
            ? timer(160).pipe(
                switchMap(() => this.orders.search(query)),
                map(suggestions => ({ suggestions, failed: false })),
                catchError(() => of({ suggestions: [], failed: true }))
              )
            : of({ suggestions: [], failed: false })
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ suggestions, failed }) => {
        this.suggestions = suggestions;
        this.searching = false;
        this.searchError = failed;
      });
  }

  search(value: string) {
    this.query = value;
    this.suggestions = [];
    this.searchError = false;
    this.searching = !!value.trim();
    this.searches.next(value.trim());
  }

  select(product: OrderProduct) {
    const existing = this.lines.find(line => line.productId === product.productId);
    if (existing) {
      this.changeQuantity(existing, 1);
    } else {
      const line = { ...product, quantity: 1, image: this.orders.productImage(product.productId) };
      this.lines.push(line);
      this.announcement = line;
    }
    this.error = '';
    this.search('');
  }

  changeQuantity(line: OrderLine, delta: number) {
    const quantity = line.quantity + delta;
    if (this.saving || quantity < 1 || !Number.isSafeInteger(quantity)) return;
    line.quantity = quantity;
    this.announcement = line;
    this.error = '';
  }

  async removeLine(line: DraftOrderLine) {
    if (this.saving) return;
    const confirmed = await this.deleteConfirmation.confirm('ORDER.CONFIRM_REMOVE', { name: line.name });
    if (!confirmed || this.saving || !this.lines.includes(line)) return;

    this.lines = this.lines.filter(item => item !== line);
    this.announcement = { ...line, quantity: 0 };
    this.error = '';
  }

  subtotal(line: OrderLine): number {
    return orderTotal([line]);
  }

  async reset() {
    if (this.saving) return;
    if (this.lines.length && !(await this.deleteConfirmation.confirm('ORDER.CONFIRM_RESET'))) return;
    if (this.saving) return;

    this.lines = [];
    this.reference = this.newReference();
    this.receipt = undefined;
    this.historyOpen = false;
    this.announcement = undefined;
    this.error = '';
    this.search('');
  }

  async validate() {
    if (this.saving) return;
    if (!this.lines.length) {
      this.error = 'ORDER.REQUIRED';
      return;
    }
    this.error = '';
    this.saving = true;
    try {
      this.receipt = await this.orders.save(this.reference, this.lines);
      this.lines = [];
      this.search('');
    } catch {
      this.error = 'ORDER.SAVE_ERROR';
    } finally {
      this.saving = false;
    }
  }

  async showHistory() {
    this.error = '';
    this.historyOpen = true;
    this.historyLoading = true;
    this.history = undefined;
    try {
      this.history = await this.orders.list();
    } catch {
      if (this.historyOpen) this.error = 'ORDER.HISTORY_ERROR';
    } finally {
      this.historyLoading = false;
    }
  }

  backToOrder() {
    this.receipt = undefined;
    this.historyOpen = false;
    this.error = '';
  }

  openReceipt(order: CustomerOrder) {
    this.receipt = order;
  }

  print() {
    const receipt = this.printableReceipt?.nativeElement;
    this.error = receipt && printReceipt(receipt) ? '' : 'ORDER.PRINT_ERROR';
  }

  async exportImage(action: 'save' | 'share') {
    const element = this.printableReceipt?.nativeElement;
    const order = this.receipt;
    if (!element || !order || this.exportingImage) return;

    this.error = '';
    this.exportingImage = true;
    try {
      const result = await exportReceiptImage(element, order.reference, action);
      if (this.receipt === order && result === 'unsupported') {
        this.error = 'ORDER.SHARE_UNAVAILABLE';
      }
    } catch (error) {
      if (this.receipt === order && !(error instanceof DOMException && error.name === 'AbortError')) {
        this.error = action === 'save' ? 'ORDER.DOWNLOAD_IMAGE_ERROR' : 'ORDER.SHARE_IMAGE_ERROR';
      }
    } finally {
      this.exportingImage = false;
    }
  }

  private newReference(): string {
    return Array.from(crypto.getRandomValues(new Uint8Array(8)), byte =>
      byte.toString(16).padStart(2, '0')
    )
      .join('')
      .toUpperCase();
  }
}
