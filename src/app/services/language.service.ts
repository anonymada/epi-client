import { DOCUMENT, registerLocaleData } from '@angular/common';
import de from '@angular/common/locales/de';
import es from '@angular/common/locales/es';
import fr from '@angular/common/locales/fr';
import ja from '@angular/common/locales/ja';
import mg from '@angular/common/locales/mg';
import zh from '@angular/common/locales/zh';
import { inject, Injectable, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

export const appLanguages = [
  { code: 'fr', flag: 'fr', name: 'Français' },
  { code: 'mg', flag: 'mg', name: 'Malagasy' },
  { code: 'es', flag: 'es', name: 'Español' },
  { code: 'de', flag: 'de', name: 'Deutsch' },
  { code: 'en', flag: 'gb', name: 'English' },
  { code: 'zh', flag: 'cn', name: '简体中文' },
  { code: 'ja', flag: 'jp', name: '日本語' },
] as const;

type AppLanguage = (typeof appLanguages)[number];

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly translate = inject(TranslateService);
  private readonly selected = signal<AppLanguage>(appLanguages[0]);
  readonly current = this.selected.asReadonly();

  constructor() {
    [de, es, fr, ja, mg, zh].forEach(locale => registerLocaleData(locale));
    this.translate.setDefaultLang('fr');

    let saved: string | null | undefined;
    try {
      saved = this.document.defaultView?.localStorage.getItem('language');
    } catch {
      saved = null;
    }
    this.setLanguage(appLanguages.find(language => language.code === saved) ?? appLanguages[0]);
  }

  setLanguage(language: AppLanguage) {
    this.translate.use(language.code).subscribe({
      next: () => {
        this.selected.set(language);
        this.document.documentElement.lang = language.code;
        try {
          this.document.defaultView?.localStorage.setItem('language', language.code);
        } catch {
          // The selected language remains active when storage is unavailable.
        }
      },
      error: () => {
        if (this.translate.currentLang !== this.current().code) {
          this.translate.use(this.current().code).subscribe();
        }
      },
    });
  }
}
