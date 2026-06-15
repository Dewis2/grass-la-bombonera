import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { DashboardStats } from '../models/app.models';
import { API_URL } from './api.config';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);

  obtenerResumen(params?: Record<string, string>): Observable<DashboardStats> {
    return this.http.get<DashboardStats>(`${API_URL}/dashboard`, { params });
  }
}
