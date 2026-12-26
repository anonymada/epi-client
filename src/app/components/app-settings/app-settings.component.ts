import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonCheckbox,
  IonContent,
  IonHeader,
  IonInput,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonToggle,
  IonTitle,
  IonToolbar,
  ModalController,
  NavController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { cameraOutline, imageOutline, trashOutline } from 'ionicons/icons';
import { TranslateModule } from '@ngx-translate/core';
import { DeleteConfirmationService } from 'src/app/services/delete-confirmation.service';
import { CurrencySettingsComponent } from './currency-settings.component';
import { AppPreferences, AppSettingsService } from 'src/app/services/app-settings.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  templateUrl: './app-settings.component.html',
  styleUrls: ['./app-settings.component.scss'],
  imports: [
    FormsModule,
    TranslateModule,
    IonBackButton,
    IonButton,
    IonButtons,
    IonCheckbox,
    IonContent,
    IonHeader,
    IonInput,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonListHeader,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonToggle,
    IonTitle,
    IonToolbar,
  ],
})
export class AppSettingsComponent implements OnInit {
  private readonly settings = inject(AppSettingsService);
  private readonly deleteConfirmation = inject(DeleteConfirmationService);
  private readonly navigation = inject(NavController);
  private readonly modalController = inject(ModalController);
  draft!: Pick<AppPreferences, 'theme' | 'company' | 'secondaryEnabled'>;
  conversionSource = '';
  secondarySymbol = '';
  secondaryRate: number | null = null;
  openingCurrencies = false;
  logoError = false;
  loadingLogo = false;
  saveError = false;

  constructor() {
    addIcons({ cameraOutline, imageOutline, trashOutline });
  }

  ngOnInit() {
    const { theme, company, secondaryEnabled } = this.settings.settings();
    this.draft = { theme, company: { ...company }, secondaryEnabled };
    this.loadConversionDraft();
  }

  get hasChanges(): boolean {
    const { theme, company, secondaryEnabled } = this.settings.settings();
    const draft = this.draft.company;
    return (
      this.draft.theme !== theme ||
      this.draft.secondaryEnabled !== secondaryEnabled ||
      this.conversionChanged ||
      draft.name.trim() !== company.name.trim() ||
      draft.phone.trim() !== company.phone.trim() ||
      draft.logo !== company.logo ||
      draft.showName !== company.showName ||
      draft.showPhone !== company.showPhone ||
      draft.showLogo !== company.showLogo
    );
  }

  get secondaryCurrencies() {
    return this.settings.settings().currencies.filter(currency => currency.symbol !== this.conversionSource);
  }

  selectSecondaryCurrency(symbol: string) {
    if (symbol === this.secondarySymbol) return;
    this.secondarySymbol = symbol;
    const saved = this.settings.currencyConversion();
    this.secondaryRate = saved?.symbol === symbol ? saved.rate : null;
  }

  get conversionInvalid(): boolean {
    const symbol = this.secondarySymbol.trim();
    return !symbol || symbol === this.conversionSource ||
      this.secondaryRate === null || !Number.isFinite(this.secondaryRate) || this.secondaryRate <= 0;
  }

  get canSave(): boolean {
    const enablingConversion = this.draft.secondaryEnabled && !this.settings.settings().secondaryEnabled;
    return !this.loadingLogo && this.hasChanges &&
      !(this.draft.secondaryEnabled && this.conversionInvalid && (this.conversionChanged || enablingConversion));
  }

  private get conversionChanged(): boolean {
    const saved = this.settings.currencyConversion();
    return this.secondarySymbol.trim() !== (saved?.symbol ?? this.defaultSecondarySymbol) ||
      this.secondaryRate !== (saved?.rate ?? null);
  }

  private get defaultSecondarySymbol(): string {
    return this.conversionSource === 'FMG' ? '' : 'FMG';
  }

  private loadConversionDraft() {
    const saved = this.settings.currencyConversion();
    this.conversionSource = this.settings.currency().symbol;
    this.secondarySymbol = saved?.symbol ?? this.defaultSecondarySymbol;
    this.secondaryRate = saved?.rate ?? null;
  }

  async openCurrencies() {
    if (this.openingCurrencies) return;
    this.openingCurrencies = true;
    try {
      const modal = await this.modalController.create({ component: CurrencySettingsComponent });
      const dismissed = modal.onDidDismiss();
      await modal.present();
      await dismissed;
      if (this.conversionSource !== this.settings.currency().symbol) this.loadConversionDraft();
    } finally {
      this.openingCurrencies = false;
    }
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

  async save() {
    if (!this.canSave) return;

    this.saveError = false;
    try {
      this.draft.company.name = this.draft.company.name.trim();
      this.draft.company.phone = this.draft.company.phone.trim();
      const current = this.settings.settings();
      const rate = this.secondaryRate;
      const currencyConversions = [...current.currencyConversions];
      if (this.conversionChanged && !this.conversionInvalid && rate !== null) {
        const index = currencyConversions.findIndex(conversion => conversion.source === this.conversionSource);
        const conversion = { source: this.conversionSource, symbol: this.secondarySymbol.trim(), rate };
        if (index === -1) currencyConversions.push(conversion);
        else currencyConversions[index] = conversion;
      }
      this.settings.save({ ...current, ...this.draft, currencyConversions });
      if (!(await this.navigation.pop())) {
        await this.navigation.navigateBack('/tabs/tab2', { replaceUrl: true });
      }
    } catch {
      this.saveError = true;
    }
  }
}
