import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { DashboardStats } from '../../models/app.models';
import { DashboardService } from '../../services/dashboard.service';

@Component({
  selector: 'app-dashboard',
  imports: [CommonModule, CurrencyPipe, RouterLink, ReactiveFormsModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  private readonly fb = inject(NonNullableFormBuilder);

  stats?: DashboardStats;
  loading = true;
  error = '';

  readonly filtroForm = this.fb.group({
    filtro: ['hoy'],
    desde: [this.today()],
    hasta: [this.today()]
  });

  ngOnInit(): void {
    this.cargarResumen();
  }

  cargarResumen(): void {
    this.loading = true;
    this.error = '';
    const form = this.filtroForm.getRawValue();
    const params: Record<string, string> =
      form.filtro === 'rango'
        ? { filtro: form.filtro, desde: form.desde, hasta: form.hasta }
        : { filtro: form.filtro };

    this.dashboardService.obtenerResumen(params).subscribe({
      next: (stats) => {
        this.stats = stats;
        this.loading = false;
      },
      error: (error) => {
        this.error = error.error?.message || 'No se pudo cargar el panel';
        this.loading = false;
      }
    });
  }

  private today(): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
