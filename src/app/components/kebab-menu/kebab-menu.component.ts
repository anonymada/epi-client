import { Component, inject } from '@angular/core';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonItem,
  IonList,
  ModalController,
  PopoverController,
} from '@ionic/angular/standalone';
import { TranslateModule } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { ellipsisVertical } from 'ionicons/icons';
import { AppSettingsComponent } from '../app-settings/app-settings.component';

@Component({
  selector: 'app-kebab-options',
  standalone: true,
  imports: [IonContent, IonItem, IonList, TranslateModule],
  template: `
    <ion-content>
      <ion-list>
        <ion-item [button]="true" [detail]="false" (click)="choose('currency')">
          {{ 'SETTINGS.CURRENCY' | translate }}
        </ion-item>
        <ion-item [button]="true" [detail]="false" (click)="choose('preferences')">
          {{ 'SETTINGS.TITLE' | translate }}
        </ion-item>
      </ion-list>
    </ion-content>
  `,
})
class KebabOptionsComponent {
  private readonly popover = inject(PopoverController);

  choose(mode: 'currency' | 'preferences') {
    void this.popover.dismiss(mode);
  }
}

@Component({
  selector: 'app-kebab-menu',
  templateUrl: './kebab-menu.component.html',
  styleUrls: ['./kebab-menu.component.scss'],
  standalone: true,
  imports: [IonButton, IonIcon, TranslateModule],
})
export class KebabMenuComponent {
  private readonly popovers = inject(PopoverController);
  private readonly modals = inject(ModalController);
  private openingMenu = false;

  constructor() {
    addIcons({ ellipsisVertical });
  }

  async openMenu(event: Event) {
    if (this.openingMenu) return;

    this.openingMenu = true;
    try {
      const popover = await this.popovers.create({
        component: KebabOptionsComponent,
        event,
        size: 'auto',
      });
      const dismissed = popover.onDidDismiss<'currency' | 'preferences'>();
      await popover.present();
      const { data: mode } = await dismissed;
      if (!mode) return;

      const modal = await this.modals.create({
        component: AppSettingsComponent,
        componentProps: { mode },
      });
      await modal.present();
    } finally {
      this.openingMenu = false;
    }
  }
}
