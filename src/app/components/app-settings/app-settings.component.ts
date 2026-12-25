import { Component, inject, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonCheckbox,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonList,
  IonRadio,
  IonRadioGroup,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular/standalone';
import { TranslateModule } from '@ngx-translate/core';
import { DeleteConfirmationService } from 'src/app/services/delete-confirmation.service';
import { AppPreferences, AppSettingsService } from 'src/app/services/app-settings.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  templateUrl: './app-settings.component.html',
  styleUrls: ['./app-settings.component.scss'],
  imports: [
    FormsModule,
    TranslateModule,
    IonButton,
    IonButtons,
    IonCheckbox,
    IonContent,
    IonHeader,
    IonInput,
    IonItem,
    IonList,
    IonRadio,
    IonRadioGroup,
    IonSelect,
    IonSelectOption,
    IonTitle,
    IonToolbar,
  ],
})
export class AppSettingsComponent implements OnInit {
  @Input() mode: 'currency' | 'preferences' = 'preferences';

  private readonly settings = inject(AppSettingsService);
  private readonly deleteConfirmation = inject(DeleteConfirmationService);
  private readonly modal = inject(ModalController);
  draft!: AppPreferences;
  settingsCurrencyCount = 0;
  currencyName = '';
  currencySymbol = '';
  currencyError = '';
  logoError = false;
  loadingLogo = false;
  saveError = false;

  ngOnInit() {
    const current = this.settings.settings();
    this.settingsCurrencyCount = current.currencies.length;
    this.draft = {
      ...current,
      currencies: [...current.currencies],
      company: { ...current.company },
    };
  }

  close() {
    void this.modal.dismiss();
  }

  addCurrency() {
    const name = this.currencyName.trim();
    const symbol = this.currencySymbol.trim();
    if (!name || !symbol) {
      this.currencyError = 'SETTINGS.CURRENCY_REQUIRED';
      return;
    }
    if (this.draft.currencies.some(currency => currency.symbol === symbol)) {
      this.currencyError = 'SETTINGS.CURRENCY_DUPLICATE';
      return;
    }

    this.draft.currencies.push({ name, symbol });
    this.currencyName = '';
    this.currencySymbol = '';
    this.currencyError = '';
  }

  async selectLogo(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.loadingLogo) return;

    this.logoError = false;
    this.loadingLogo = true;
    const url = URL.createObjectURL(file);
    try {
      if (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024) throw new Error();
      const image = new Image();
      image.src = url;
      await image.decode();

      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 360 / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error();

      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      this.draft.company.logo = canvas.toDataURL('image/png');
    } catch {
      this.logoError = true;
    } finally {
      URL.revokeObjectURL(url);
      this.loadingLogo = false;
    }
  }

  async resetLogo() {
    if (await this.deleteConfirmation.confirm('SETTINGS.CONFIRM_RESET_LOGO')) {
      this.draft.company.logo = '';
    }
  }

  save() {
    if (this.loadingLogo) return;

    if (this.mode === 'preferences' && (this.currencyName.trim() || this.currencySymbol.trim())) {
      this.addCurrency();
      if (this.currencyError) return;
    }

    this.saveError = false;
    try {
      if (this.mode === 'currency') {
        this.settings.selectCurrency(this.draft.currencySymbol);
      } else {
        this.draft.company.name = this.draft.company.name.trim();
        this.draft.company.phone = this.draft.company.phone.trim();
        this.settings.save(this.draft);
      }
      this.close();
    } catch {
      this.saveError = true;
    }
  }
}
