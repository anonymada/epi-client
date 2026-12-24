import { Injectable } from '@angular/core';
import { AlertController } from '@ionic/angular/standalone';
import { TranslateService } from '@ngx-translate/core';

@Injectable({ providedIn: 'root' })
export class DeleteConfirmationService {
  private pending = false;

  constructor(
    private alerts: AlertController,
    private translate: TranslateService
  ) {}

  async confirm(messageKey = 'GLOBAL.DELETEMSG', params?: Record<string, string>): Promise<boolean> {
    if (this.pending) return false;

    this.pending = true;
    try {
      const alert = await this.alerts.create({
        header: this.translate.instant('GLOBAL.DELETECONFIRM'),
        message: this.translate.instant(messageKey, params),
        buttons: [
          { text: this.translate.instant('GLOBAL.CANCEL'), role: 'cancel' },
          { text: this.translate.instant('GLOBAL.DELETE'), role: 'destructive' },
        ],
        mode: 'ios'
      });
      const dismissed = alert.onDidDismiss();
      await alert.present();
      return (await dismissed).role === 'destructive';
    } finally {
      this.pending = false;
    }
  }
}
