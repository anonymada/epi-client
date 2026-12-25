import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import {
  IonFab,
  IonFabButton,
  IonIcon,
  IonButton,
  IonContent,
} from '@ionic/angular/standalone';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { TranslateService } from '@ngx-translate/core';
import { camera } from 'ionicons/icons';
import { addIcons } from 'ionicons';

@Component({
  selector: 'app-photo',
  templateUrl: './photo.component.html',
  styleUrls: ['./photo.component.scss'],
  standalone: true,
  imports: [IonContent, IonButton, IonIcon, IonFabButton, IonFab, CommonModule],
})
export class PhotoComponent {
  @Output() newPhoto = new EventEmitter<string>();
  @Input() fabTitle: string = '';

  constructor(private translate: TranslateService) {
    addIcons({ camera });
  }

  addPhoto() {
    Camera.getPhoto({
      resultType: CameraResultType.DataUrl,
      source: CameraSource.Camera,
      promptLabelHeader: this.translate.instant('PRODUCT.PRODUCT_IMAGE'),
      promptLabelPhoto: this.translate.instant('GLOBAL.GALLERY'),
      promptLabelPicture: this.translate.instant('GLOBAL.ADDPHOTO'),
      promptLabelCancel: this.translate.instant('GLOBAL.CANCEL'),
      quality: 100,
      height: 75,
      width: 75,
    })
      .then((photo) => {
        this.newPhoto.emit(photo.dataUrl);
      })
      .catch((Error) => {
        console.log(Error);
      });
  }
}
