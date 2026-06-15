import { Routes } from '@angular/router';

import { authGuard } from './guards/auth.guard';
import { CocheraComponent } from './pages/cochera/cochera.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { GastosComponent } from './pages/gastos/gastos.component';
import { HomeComponent } from './pages/home/home.component';
import { LoginComponent } from './pages/login/login.component';
import { ProductosComponent } from './pages/productos/productos.component';
import { ReservasComponent } from './pages/reservas/reservas.component';
import { VentasComponent } from './pages/ventas/ventas.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'login', component: LoginComponent },
  { path: 'dashboard', component: DashboardComponent, canActivate: [authGuard] },
  { path: 'reservas', component: ReservasComponent, canActivate: [authGuard] },
  { path: 'productos', component: ProductosComponent, canActivate: [authGuard] },
  { path: 'ventas', component: VentasComponent, canActivate: [authGuard] },
  { path: 'cochera', component: CocheraComponent, canActivate: [authGuard] },
  { path: 'gastos', component: GastosComponent, canActivate: [authGuard] },
  { path: '**', redirectTo: '' }
];
