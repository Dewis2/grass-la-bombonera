import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Venta, VentaRequest } from '../models/app.models';
import { API_URL } from './api.config';

@Injectable({ providedIn: 'root' })
export class VentasService {
  private readonly http = inject(HttpClient);

  listar(): Observable<Venta[]> {
    return this.http.get<Venta[]>(`${API_URL}/ventas`);
  }

  crear(venta: VentaRequest): Observable<Venta> {
    return this.http.post<Venta>(`${API_URL}/ventas`, venta);
  }
}
