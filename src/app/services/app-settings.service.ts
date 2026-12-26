import { DOCUMENT } from '@angular/common';
import { computed, inject, Injectable, signal } from '@angular/core';

export interface AppCurrency {
  name: string;
  symbol: string;
}

export interface CompanySettings {
  name: string;
  phone: string;
  logo: string;
  showName: boolean;
  showPhone: boolean;
  showLogo: boolean;
}

interface CurrencyConversion {
  source: string;
  symbol: string;
  rate: number;
}

export interface AppPreferences {
  theme: 'light' | 'dark';
  currencies: AppCurrency[];
  currencySymbol: string;
  company: CompanySettings;
  secondaryEnabled: boolean;
  currencyConversions: CurrencyConversion[];
}

const storageKey = 'tsenako.preferences';

@Injectable({ providedIn: 'root' })
export class AppSettingsService {
  private readonly document = inject(DOCUMENT);
  private readonly preferences = signal(this.load());
  readonly settings = this.preferences.asReadonly();
  readonly currency = computed(() => {
    const settings = this.settings();
    return (
      settings.currencies.find(currency => currency.symbol === settings.currencySymbol) ??
      settings.currencies[0]
    );
  });

  readonly currencyConversion = computed(() =>
    this.settings().currencyConversions.find(conversion => conversion.source === this.currency().symbol)
  );

  constructor() {
    this.applyTheme(this.settings().theme);
  }

  selectCurrency(symbol: string) {
    if (!this.settings().currencies.some(currency => currency.symbol === symbol)) return;
    this.save({ ...this.settings(), currencySymbol: symbol });
  }

  save(settings: AppPreferences) {
    this.document.defaultView?.localStorage.setItem(storageKey, JSON.stringify(settings));
    this.preferences.set(settings);
    this.applyTheme(settings.theme);
  }

  private applyTheme(theme: AppPreferences['theme']) {
    this.document.documentElement.classList.toggle('ion-palette-dark', theme === 'dark');
  }

  private load(): AppPreferences {
    const defaults: AppPreferences = {
      theme: this.document.defaultView?.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light',
      currencySymbol: 'Ar',
      secondaryEnabled: true,
      currencyConversions: [{ source: 'Ar', symbol: 'FMG', rate: 5 }],
      currencies: [
        { name: 'American Dollar', symbol: '$' },
        { name: 'Ariary', symbol: 'Ar' },
        { name: 'Euro', symbol: '€' },
        { name: 'Franc Malagasy', symbol: 'FMG' },
      ],
      company: {
        name: '',
        phone: '',
        logo: '',
        showName: false,
        showPhone: false,
        showLogo: false,
      },
    };

    try {
      const stored = this.document.defaultView?.localStorage.getItem(storageKey);
      if (!stored) return defaults;

      const settings = JSON.parse(stored) as Partial<AppPreferences>;
      if (!Array.isArray(settings.currencies) || !settings.currencies.length) return defaults;
      return {
        ...defaults,
        ...settings,
        company: { ...defaults.company, ...settings.company },
      };
    } catch {
      return defaults;
    }
  }
}
