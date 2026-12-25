import { LanguageService } from 'src/app/services/language.service';
import { AppSettingsService } from 'src/app/services/app-settings.service';
import { CommonModule } from '@angular/common';
import { inject,
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IonContent } from '@ionic/angular/standalone';
import { Chart, ChartOptions, registerables } from 'chart.js';
import { DatabaseService } from 'src/app/services/database.service';
import { CustomerOrder } from 'src/app/types/order.types';
import { Database, ProductDocument } from 'src/app/types/app.types';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

Chart.register(...registerables);

@Component({
  selector: 'app-tab2',
  templateUrl: 'tab2.page.html',
  styleUrls: ['tab2.page.scss'],
  standalone: true,
  imports: [IonContent, TranslateModule, CommonModule],
})
export class Tab2Page implements OnInit, AfterViewInit, OnDestroy {
  readonly settings = inject(AppSettingsService);
  readonly language = inject(LanguageService);
  @ViewChild('salesCanvas') private salesCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('revenueCanvas') private revenueCanvas!: ElementRef<HTMLCanvasElement>;

  productsNumber = 0;
  stockValue = 0;
  meanProfitMargin = 0;
  private salesChart?: Chart<'line'>;
  private revenueChart?: Chart<'bar'>;
  salesLoaded = false;
  salesLoadFailed = false;
  private orders: readonly CustomerOrder[] = [];
  private destroyed = false;
  private db!: Database;

  constructor(
    private databaseService: DatabaseService,
    private translate: TranslateService,
    private destroyRef: DestroyRef
  ) {}

  async ngOnInit() {
    try {
      this.db = await this.databaseService.get();
    } catch {
      if (!this.destroyed) this.salesLoadFailed = true;
      return;
    }
    if (this.destroyed) return;

    this.db.orders.find().$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: orders => {
        this.orders = orders;
        this.salesLoaded = true;
        this.updateSalesCharts();
      },
      error: () => {
        this.salesLoadFailed = true;
      },
    });

    this.db.products
      .listAllProducts()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(async (p: ProductDocument[]) => {
        this.productsNumber = p.length;
        this.stockValue = await this.calculateStockValue(p);
        this.meanProfitMargin = await this.calculateMeanProfitMargin(p);
      });
  }

  ngAfterViewInit() {
    this.salesChart = new Chart<'line'>(this.salesCanvas.nativeElement, {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          {
            data: [],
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
      options: this.chartOptions(true),
    });

    this.revenueChart = new Chart<'bar'>(this.revenueCanvas.nativeElement, {
      type: 'bar',
      data: {
        labels: [],
        datasets: [
          {
            data: [],
            backgroundColor: '#a78bfa',
            hoverBackgroundColor: '#ddd6fe',
            borderRadius: 7,
            maxBarThickness: 38,
          },
        ],
      },
      options: this.chartOptions(false),
    });

    this.updateSalesCharts();
    this.translate.onLangChange.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.updateSalesCharts();
    });
  }

  ionViewWillEnter() {
    this.updateSalesCharts();
  }

  ngOnDestroy() {
    this.destroyed = true;
    this.salesChart?.destroy();
    this.revenueChart?.destroy();
  }

  private updateSalesCharts() {
    if (!this.salesChart || !this.revenueChart) return;

    const now = new Date();
    const locale = this.translate.currentLang || 'fr';
    const formatter = new Intl.DateTimeFormat(locale, { month: 'short' });
    const months = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - 6 + index, 1);
      return { label: formatter.format(date), sales: 0, revenueInCents: 0 };
    });

    for (const order of this.orders) {
      if (order.createdAt > now.getTime()) continue;
      const date = new Date(order.createdAt);
      const monthsAgo =
        (now.getFullYear() - date.getFullYear()) * 12 + now.getMonth() - date.getMonth();
      const month = months[6 - monthsAgo];
      if (!month) continue;

      month.sales++;
      month.revenueInCents += Math.round(order.total * 100);
    }

    const labels = months.map(month => month.label);
    this.salesChart.options.locale = locale;
    this.revenueChart.options.locale = locale;
    this.salesChart.data.labels = labels;
    this.salesChart.data.datasets[0].data = months.map(month => month.sales);
    this.revenueChart.data.labels = labels;
    this.revenueChart.data.datasets[0].data = months.map(month => month.revenueInCents / 100);
    this.salesChart.update('none');
    this.revenueChart.update('none');
  }

  private chartOptions(salesCount: boolean) {
    return {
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
            label: item => salesCount
              ? item.formattedValue
              : `${item.formattedValue} ${this.settings.currency().symbol}`,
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
          ticks: {
            color: '#cbd5e1',
            maxTicksLimit: 5,
            padding: 8,
            precision: salesCount ? 0 : undefined,
          },
        },
      },
    } satisfies ChartOptions<'line' | 'bar'>;
  }

  async calculateStockValue(products: ProductDocument[]): Promise<number> {
    const values = await Promise.all(
      products.map(async product => {
        const [prices, quantities] = await Promise.all([
          this.db.prices.getProductPrices(product),
          this.db.quantities.getProductQuantities(product),
        ]);
        const price = prices[prices.length - 1]?.buyingPrice ?? 0;
        const stock = quantities[quantities.length - 1]?.stockQuantity ?? 0;
        return price * stock;
      })
    );
    return values.reduce((sum, value) => sum + value, 0);
  }

  async calculateMeanProfitMargin(products: ProductDocument[]): Promise<number> {
    const margins = await Promise.all(
      products.map(async product => {
        const prices = await this.db.prices.getProductPrices(product);
        const price = prices[prices.length - 1];
        if (!price?.sellingPrice || price.buyingPrice === undefined) return null;

        return ((price.sellingPrice - price.buyingPrice) / price.sellingPrice) * 100;
      })
    );
    const validMargins = margins.filter((margin): margin is number => margin !== null);
    if (!validMargins.length) return 0;

    return Math.ceil(validMargins.reduce((sum, margin) => sum + margin, 0) / validMargins.length);
  }
}
