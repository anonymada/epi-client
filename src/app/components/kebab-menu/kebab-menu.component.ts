import { Component, inject } from '@angular/core';
import {
  AlertController,
  IonButton,
  IonContent,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  NavController,
  PopoverController,
  ToastController,
} from '@ionic/angular/standalone';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { callOutline, ellipsisVertical, mailOutline } from 'ionicons/icons';
import { AppSettingsService } from 'src/app/services/app-settings.service';

type KebabOption = 'currency' | 'preferences' | 'contact';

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
        <ion-item [button]="true" [detail]="false" (click)="choose('contact')">
          {{ 'GLOBAL.CONTACT' | translate }}
        </ion-item>
      </ion-list>
    </ion-content>
  `,
})
class KebabOptionsComponent {
  private readonly popoverController = inject(PopoverController);

  choose(mode: KebabOption) {
    void this.popoverController.dismiss(mode);
  }
}

@Component({
  selector: 'app-kebab-menu',
  templateUrl: './kebab-menu.component.html',
  styleUrls: ['./kebab-menu.component.scss'],
  standalone: true,
  imports: [IonButton, IonIcon, IonItem, IonLabel, IonList, IonModal, TranslateModule],
})
export class KebabMenuComponent {
  private readonly alerts = inject(AlertController);
  private readonly toasts = inject(ToastController);
  private readonly settings = inject(AppSettingsService);
  private readonly translate = inject(TranslateService);
  private readonly popovers = inject(PopoverController);
  private readonly navigation = inject(NavController);
  private openingMenu = false;
  contactOpen = false;

  constructor() {
    addIcons({ callOutline, ellipsisVertical, mailOutline });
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
      const dismissed = popover.onDidDismiss<KebabOption>();
      await popover.present();
      const { data: mode } = await dismissed;
      if (mode === 'currency') {
        await this.chooseCurrency();
      } else if (mode === 'preferences') {
        await this.navigation.navigateForward('/settings');
      } else if (mode === 'contact') {
        this.contactOpen = true;
      }
    } finally {
      this.openingMenu = false;
    }
  }

  private async chooseCurrency() {
    const selected = this.settings.currency().symbol;
    const alert = await this.alerts.create({
      mode: 'ios',
      header: this.translate.instant('SETTINGS.CURRENCY'),
      message: this.translate.instant('SETTINGS.CURRENCY_NOTE'),
      inputs: this.settings.settings().currencies.map(currency => ({
        type: 'radio',
        label: `${currency.name} (${currency.symbol})`,
        value: currency.symbol,
        checked: currency.symbol === selected,
      })),
      buttons: [
        { text: this.translate.instant('GLOBAL.CANCEL'), role: 'cancel' },
        {
          text: this.translate.instant('GLOBAL.CONFIRM'),
          handler: async (symbol: string) => {
            try {
              this.settings.selectCurrency(symbol);
              return true;
            } catch {
              const toast = await this.toasts.create({
                message: this.translate.instant('SETTINGS.SAVE_ERROR'),
                duration: 4000,
                color: 'danger',
              });
              await toast.present();
              return false;
            }
          },
        },
      ],
    });
    const dismissed = alert.onDidDismiss();
    await alert.present();
    await dismissed;
  }
}
