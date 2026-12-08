import { CommonModule } from '@angular/common';
import {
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
import { ProductDocument } from 'src/app/types/app.types';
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
  @ViewChild('priceCanvas') private priceCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('stockCanvas') private stockCanvas!: ElementRef<HTMLCanvasElement>;

  productsNumber = 0;
  stockValue = 0;
  meanProfitMargin = 0;
  private priceChart?: Chart<'line'>;
  private stockChart?: Chart<'bar'>;
  private destroyed = false;
  db: any;

  constructor(
    private databaseService: DatabaseService,
    private translate: TranslateService,
    private destroyRef: DestroyRef
  ) {}

  async ngOnInit() {
    this.db = await this.databaseService.get();
    if (this.destroyed) return;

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
    const monthLabels = this.monthLabels(this.translate.currentLang || 'fr');

    this.priceChart = new Chart(this.priceCanvas.nativeElement, {
      type: 'line',
      data: {
        labels: monthLabels,
        datasets: [
          {
            data: [10, 12, 8, 14, 15, 10, 16],
            borderColor: '#5eead4',
            backgroundColor: ({ chart }) => {
              const area = chart.chartArea;
              if (!area) return 'transparent';

              const gradient = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
              gradient.addColorStop(0, 'rgba(94, 234, 212, 0.32)');
              gradient.addColorStop(1, 'rgba(94, 234, 212, 0.02)');
              return gradient;
            },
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
      options: this.chartOptions(),
    });

    this.stockChart = new Chart(this.stockCanvas.nativeElement, {
      type: 'bar',
      data: {
        labels: monthLabels,
        datasets: [
          {
            data: [50, 60, 40, 80, 45, 90, 100],
            backgroundColor: '#a78bfa',
            hoverBackgroundColor: '#ddd6fe',
            borderRadius: 7,
            maxBarThickness: 38,
          },
        ],
      },
      options: this.chartOptions(),
    });

    this.translate.onLangChange.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ lang }) => {
      const labels = this.monthLabels(lang);
      for (const chart of [this.priceChart, this.stockChart]) {
        if (!chart) continue;
        chart.data.labels = labels;
        chart.update('none');
      }
    });
  }

  ngOnDestroy() {
    this.destroyed = true;
    this.priceChart?.destroy();
    this.stockChart?.destroy();
  }

  private monthLabels(locale: string) {
    const formatter = new Intl.DateTimeFormat(locale, { month: 'short' });
    return Array.from({ length: 7 }, (_, month) => formatter.format(new Date(2024, month, 1)));
  }

  private chartOptions() {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? false
        : { duration: 450 },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: { backgroundColor: '#020617', padding: 10, displayColors: false },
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
    } satisfies ChartOptions<'line' | 'bar'>;
  }

  //calculate the total amount of stock
  async calculateStockValue(p: ProductDocument[]): Promise<number> {
    const result = await Promise.all(
      p.map(
        async (product) =>
          (
            await this.db.prices.getProductPrices(product)
          )[(await this.db.prices.getProductPrices(product)).length - 1][
            'buyingPrice'
          ] *
          (
            await this.db.quantities.getProductQuantities(product)
          )[
            (await this.db.quantities.getProductQuantities(product)).length - 1
          ]['stockQuantity']
      )
    );
    return result.reduce((acc, num) => acc + num, 0);
  }

  //calculate the mean of prfit margin
  async calculateMeanProfitMargin(p: ProductDocument[]): Promise<number> {
    const result = await Promise.all(
      p.map(
        async (product) =>
          (((
            await this.db.prices.getProductPrices(product)
          )[(await this.db.prices.getProductPrices(product)).length - 1][
            'sellingPrice'
          ] -
            (
              await this.db.prices.getProductPrices(product)
            )[(await this.db.prices.getProductPrices(product)).length - 1][
              'buyingPrice'
            ]) /
            (
              await this.db.prices.getProductPrices(product)
            )[(await this.db.prices.getProductPrices(product)).length - 1][
              'sellingPrice'
            ]) *
          100
      )
    );
    const resultPercent =
      result.length === 0
        ? 0
        : Math.ceil(result.reduce((acc, num) => acc + num, 0) / result.length);
    return resultPercent;
  }
}
