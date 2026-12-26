import { Component, ElementRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonList,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { TranslateModule } from '@ngx-translate/core';
import { DeleteConfirmationService } from 'src/app/services/delete-confirmation.service';
import { AppCurrency, AppSettingsService } from 'src/app/services/app-settings.service';

@Component({
  selector: 'app-currency-settings',
  standalone: true,
  imports: [
    FormsModule,
    TranslateModule,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonInput,
    IonItem,
    IonItemOption,
    IonItemOptions,
    IonItemSliding,
    IonList,
    IonTitle,
    IonToolbar,
  ],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title>{{ 'SETTINGS.CURRENCIES' | translate }}</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="close()">{{ 'GLOBAL.CLOSE' | translate }}</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <ion-list>
        @for (currency of settings.settings().currencies; track currency.symbol) {
          <ion-item-sliding #row>
            <ion-item-options side="start" (ionSwipe)="removeCurrency(currency, row)">
              <ion-item-option color="danger" expandable (click)="removeCurrency(currency, row)">
                {{ 'GLOBAL.DELETE' | translate }}
              </ion-item-option>
            </ion-item-options>
            <ion-item
              tabindex="0"
              aria-keyshortcuts="Delete"
              (keydown.delete)="removeCurrency(currency, row)"
            >
              {{ currency.name }}
              <span slot="end">{{ currency.symbol }}</span>
            </ion-item>
            <ion-item-options side="end" (ionSwipe)="removeCurrency(currency, row)">
              <ion-item-option color="danger" expandable (click)="removeCurrency(currency, row)">
                {{ 'GLOBAL.DELETE' | translate }}
              </ion-item-option>
            </ion-item-options>
          </ion-item-sliding>
        }
      </ion-list>
      @if (deleteError) {
        <p role="alert">{{ deleteError | translate }}</p>
      }

      @if (adding) {
        <form (ngSubmit)="addCurrency()">
          <ion-input
            name="currencyName"
            [label]="'SETTINGS.CURRENCY_NAME' | translate"
            label-placement="stacked"
            fill="outline"
            [maxlength]="36"
            [(ngModel)]="name"
          />
          <ion-input
            name="currencySymbol"
            [label]="'SETTINGS.SYMBOL' | translate"
            label-placement="stacked"
            fill="outline"
            [maxlength]="10"
            [(ngModel)]="symbol"
          />
          @if (error) {
            <p role="alert">{{ error | translate }}</p>
          }
          <ion-button type="submit">{{ 'GLOBAL.SAVE' | translate }}</ion-button>
          <ion-button fill="clear" type="button" (click)="cancelAdd()">{{
            'GLOBAL.CANCEL' | translate
          }}</ion-button>
        </form>
      } @else {
        @if (added) {
          <p role="status">{{ 'SETTINGS.CURRENCY_ADDED' | translate }}</p>
        }
        <p class="swipe-note">{{ 'SETTINGS.CURRENCY_SWIPE_NOTE' | translate }}</p>
        <ion-button expand="block" (click)="adding = true">{{
          'SETTINGS.ADD_CURRENCY' | translate
        }}</ion-button>
      }
    </ion-content>
  `,
  styles: `
    ion-content {
      --background: var(--ion-color-light);
    }
    ion-list,
    form {
      margin-bottom: 16px;
    }
    form {
      display: grid;
      gap: 10px;
    }
    .swipe-note {
      margin: 0 4px 8px;
      color: var(--ion-color-dark);
      font-size: 0.875rem;
    }
    ion-item {
      overflow-wrap: anywhere;
    }
  `,
})
export class CurrencySettingsComponent {
  readonly settings = inject(AppSettingsService);
  private readonly deleteConfirmation = inject(DeleteConfirmationService);
  private readonly host = inject(ElementRef<HTMLElement>);

  name = '';
  symbol = '';
  adding = false;
  added = false;
  error = '';
  deleteError = '';
  private removing = false;

  close() {
    void this.host.nativeElement.closest('ion-modal')?.dismiss();
  }

  cancelAdd() {
    this.name = '';
    this.symbol = '';
    this.error = '';
    this.adding = false;
  }

  async removeCurrency(currency: AppCurrency, row: IonItemSliding) {
    if (this.removing) return;
    this.removing = true;
    this.deleteError = '';
    try {
      await row.close();
      if (this.settings.settings().currencies.length <= 1) {
        this.deleteError = 'SETTINGS.LAST_CURRENCY';
        return;
      }

      const confirmed = await this.deleteConfirmation.confirm('SETTINGS.CONFIRM_DELETE_CURRENCY', {
        name: currency.name,
        symbol: currency.symbol,
      });
      if (!confirmed) return;

      const current = this.settings.settings();
      const currencies = current.currencies.filter(item => item.symbol !== currency.symbol);
      if (currencies.length === current.currencies.length || !currencies.length) return;

      const fallback = currencies.find(item => item.symbol === 'Ar') ?? currencies[0];
      const currencySymbol =
        current.currencySymbol === currency.symbol ? fallback.symbol : current.currencySymbol;
      this.settings.save({ ...current, currencies, currencySymbol });
      this.added = false;
    } catch {
      this.deleteError = 'SETTINGS.SAVE_ERROR';
    } finally {
      this.removing = false;
    }
  }

  addCurrency() {
    const name = this.name.trim();
    const symbol = this.symbol.trim();
    if (!name || !symbol) {
      this.error = 'SETTINGS.CURRENCY_REQUIRED';
      return;
    }

    const current = this.settings.settings();
    if (current.currencies.some(currency => currency.symbol === symbol)) {
      this.error = 'SETTINGS.CURRENCY_DUPLICATE';
      return;
    }

    try {
      this.settings.save({ ...current, currencies: [...current.currencies, { name, symbol }] });
      this.cancelAdd();
      this.added = true;
    } catch {
      this.error = 'SETTINGS.SAVE_ERROR';
    }
  }
}
