import { LanguageService } from 'src/app/services/language.service';
import { AppSettingsService } from 'src/app/services/app-settings.service';
import { DeleteConfirmationService } from 'src/app/services/delete-confirmation.service';
import { inject,
  Component,
  DestroyRef,
  ElementRef,
  Input,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { DatabaseService } from 'src/app/services/database.service';
import { addIcons } from 'ionicons';
import { arrowBack, trashBin, createOutline } from 'ionicons/icons';
import {
  ModalController,
  IonIcon,
  IonButton,
  IonToolbar,
  IonHeader,
  IonTitle,
  IonContent,
  IonGrid,
  IonRow,
  IonCol,
  IonCard,
  IonCardHeader,
  IonCardContent,
  IonCardTitle,
  IonSelect,
  IonSelectOption,
  IonFooter,
} from '@ionic/angular/standalone';
import { Database, PriceDocument, ProductDocument } from 'src/app/types/app.types';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Chart, registerables } from 'chart.js';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { combineLatest, startWith } from 'rxjs';
import { CustomerOrder } from 'src/app/types/order.types';
import { ProductInsertComponent } from '../product-insert/product-insert.component';

@Component({
  selector: 'app-product-stats',
  templateUrl: './product-stats.component.html',
  styleUrls: ['./product-stats.component.scss'],
  standalone: true,
  imports: [
    IonFooter,
    CommonModule,
    TranslateModule,
    IonIcon,
    IonButton,
    IonToolbar,
    IonHeader,
    IonTitle,
    IonContent,
    IonGrid,
    IonRow,
    IonCol,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonSelect,
    IonSelectOption,
    FormsModule,
  ],
})
export class ProductStatsComponent implements OnInit, OnDestroy {
  readonly settings = inject(AppSettingsService);
  readonly language = inject(LanguageService);
  @Input() item!: ProductDocument;
  @ViewChild('productCanvas', { static: true })
  private productCanvas!: ElementRef<HTMLCanvasElement>;
  private productChart?: Chart<'line'>;
  private destroyed = false;
  stockQuantity = 0;
  soldQuantity = 0;
  sellingPrice = 0;
  readonly defaultImage = 'assets/images/products.png';
  productImage = this.defaultImage;
  statsLoadFailed = false;
  private db?: Database;
  private months: { label: string; soldQuantity: number; buyingPrice: number }[] = [];
  selectedValue: 'soldQuantity' | 'buyingPrice' = 'soldQuantity';

  constructor(
    private deleteConfirmation: DeleteConfirmationService,
    private statsModalController: ModalController,
    private editModalController: ModalController,
    private databaseService: DatabaseService,
    private translate: TranslateService,
    private destroyRef: DestroyRef
  ) {
    Chart.register(...registerables);
    addIcons({ arrowBack, trashBin, createOutline });
  }

  async ngOnInit() {
    this.updateMonthlyStats([], []);
    this.displayEvolutionChart();
    void this.loadImage();

    try {
      this.db = await this.databaseService.get();
      if (this.destroyed) return;

      const idProduct = this.item.idProduct;
      combineLatest([
        this.db.quantities.find({
          selector: { idProduct },
          sort: [{ quantityRegisteredDate: 'asc' }],
        }).$,
        this.db.prices.find({ selector: { idProduct }, sort: [{ priceRegisteredDate: 'asc' }] }).$,
        this.db.orders.find().$,
        this.translate.onLangChange.pipe(startWith(null)),
      ])
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: ([quantities, prices, orders]) => {
            this.stockQuantity = quantities[quantities.length - 1]?.stockQuantity ?? 0;
            this.sellingPrice = prices[prices.length - 1]?.sellingPrice ?? 0;
            this.updateMonthlyStats(prices, orders);
            this.displayEvolutionChart();
          },
          error: () => {
            this.statsLoadFailed = true;
          },
        });
    } catch {
      if (!this.destroyed) this.statsLoadFailed = true;
    }
  }

  private async loadImage() {
    if (!this.item.getAttachment(this.item.idProduct)) return;

    try {
      const image = await this.item.getImage(this.item.idProduct);
      if (!this.destroyed) this.productImage = image || this.defaultImage;
    } catch {
      this.productImage = this.defaultImage;
    }
  }

  private updateMonthlyStats(prices: readonly PriceDocument[], orders: readonly CustomerOrder[]) {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat(this.translate.currentLang || 'fr', {
      month: 'short',
    });
    this.months = Array.from({ length: 7 }, (_, index) => ({
      label: formatter.format(new Date(now.getFullYear(), now.getMonth() - 6 + index, 1)),
      soldQuantity: 0,
      buyingPrice: 0,
    }));

    for (const price of prices) {
      const month = this.months[this.monthIndex(now, price.priceRegisteredDate)];
      if (month && price.buyingPrice != null) month.buyingPrice = price.buyingPrice;
    }

    for (const order of orders) {
      const month = this.months[this.monthIndex(now, order.createdAt)];
      if (!month) continue;

      for (const line of order.lines) {
        if (line.productId === this.item.idProduct) month.soldQuantity += line.quantity;
      }
    }

    this.soldQuantity = this.months.reduce((total, month) => total + month.soldQuantity, 0);
  }

  private monthIndex(now: Date, timestamp: number | undefined): number {
    if (timestamp === undefined || timestamp > now.getTime()) return -1;

    const date = new Date(timestamp);
    return 6 + (date.getFullYear() - now.getFullYear()) * 12 + date.getMonth() - now.getMonth();
  }

  close() {
    this.statsModalController.dismiss(null, 'cancel');
  }

  async delete(item: ProductDocument) {
    if (!this.db || !(await this.deleteConfirmation.confirm())) return;

    await this.db.products.deleteProduct(item);
    await this.statsModalController.dismiss(null, 'cancel');
  }

  ngOnDestroy() {
    this.destroyed = true;
    this.productChart?.destroy();
  }

  displayEvolutionChart() {
    const labels = this.months.map(month => month.label);
    const data = this.months.map(month => month[this.selectedValue]);
    if (this.productChart) {
      this.productChart.data.labels = labels;
      this.productChart.data.datasets[0].data = data;
      this.productChart.options.locale = this.translate.currentLang || 'fr';
      this.productChart.update('none');
      return;
    }

    this.productChart = new Chart(this.productCanvas.nativeElement, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            data,
            borderColor: '#5eead4',
            backgroundColor: 'rgba(94, 234, 212, 0.16)',
            borderWidth: 3,
            tension: 0.35,
            cubicInterpolationMode: 'monotone',
            fill: true,
            pointRadius: 3,
            pointHoverRadius: 6,
            pointBackgroundColor: '#5eead4',
            pointBorderColor: '#101a2d',
          },
        ],
      },
      options: {
        locale: this.translate.currentLang || 'fr',
        responsive: true,
        maintainAspectRatio: false,
        animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? false
          : { duration: 450 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#020617',
            padding: 10,
            displayColors: false,
            callbacks: {
              label: item =>
                this.selectedValue === 'buyingPrice'
                  ? `${item.formattedValue} ${this.settings.currency().symbol}`
                  : item.formattedValue,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: '#cbd5e1', maxRotation: 0, padding: 7 },
          },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: 'rgba(148, 163, 184, 0.22)', drawTicks: false },
            ticks: { color: '#cbd5e1', maxTicksLimit: 5, padding: 8 },
          },
        },
      },
    });
  }

  async showEditProduct(product: ProductDocument) {
    const editModal = await this.editModalController.create({
      component: ProductInsertComponent,
      componentProps: {
        item: product,
        isAdd: false,
      },
    });
    editModal.present();
  }
}
