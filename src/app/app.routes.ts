import { Routes } from '@angular/router';
import { HomeComponent } from './pages/home/home.component';
import { LoginComponent } from './pages/login/login.component';
import { guestGuard } from './guards/guest.guard';

export const routes: Routes = [
  { path: 'home', component: HomeComponent },
  {
    path: 'login',
    component: LoginComponent,
    canActivate: [guestGuard],
  },
  // Assim que criarmos o componente financeiro, basta descomentar:
  // {
  //   path: 'financeiro',
  //   loadComponent: () => import('./pages/financeiro/financeiro.component').then(m => m.FinanceiroComponent),
  //   canActivate: [authGuard],
  // },
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: '**', redirectTo: 'home' },
];