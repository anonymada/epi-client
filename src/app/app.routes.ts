import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'settings',
    loadComponent: () =>
      import('./components/app-settings/app-settings.component').then(m => m.AppSettingsComponent),
  },
  {
    path: '',
    loadChildren: () =>
      import('./pages/products/tabs/tabs.routes').then((m) => m.routes),
  },
];
