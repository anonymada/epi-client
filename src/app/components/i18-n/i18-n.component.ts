import { Component, inject, ViewChild } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { IonButton, IonContent, IonItem, IonList, IonPopover } from '@ionic/angular/standalone';
import { appLanguages, LanguageService } from 'src/app/services/language.service';

@Component({
  selector: 'app-i18-n',
  templateUrl: './i18-n.component.html',
  styleUrls: ['./i18-n.component.scss'],
  standalone: true,
  imports: [IonItem, IonList, IonContent, IonPopover, IonButton, TranslateModule],
})
export class I18NComponent {
  @ViewChild(IonPopover) private popover?: IonPopover;
  readonly language = inject(LanguageService);
  readonly languages = appLanguages;

  open(event: MouseEvent) {
    void this.popover?.present(event);
  }

  select(language: (typeof appLanguages)[number]) {
    this.language.setLanguage(language);
    void this.popover?.dismiss();
  }
}
