import { Component, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';
import { LanguageService } from './services/language.service';
import { AppSettingsService } from './services/app-settings.service';
import { ErrorToastComponent } from './components/error-toast/error-toast.component';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  standalone: true,
  imports: [IonApp, IonRouterOutlet, ErrorToastComponent],
})
export class AppComponent {
  constructor() {
    inject(AppSettingsService);
    inject(LanguageService);
  }
}
