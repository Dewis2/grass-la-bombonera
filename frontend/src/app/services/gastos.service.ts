import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Gasto, GastoRequest } from '../models/app.models';
import { API_URL } from './api.config';

@Injectable({ providedIn: 'root' })
export class GastosService {
  private readonly http = inject(HttpClient);

  listar(): Observable<Gasto[]> {
    return this.http.get<Gasto[]>(`${API_URL}/gastos`);
  }

  crear(gasto: GastoRequest): Observable<Gasto> {
    return this.http.post<Gasto>(`${API_URL}/gastos`, gasto);
  }

  actualizar(id: number, gasto: GastoRequest): Observable<Gasto> {
    return this.http.put<Gasto>(`${API_URL}/gastos/${id}`, gasto);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/gastos/${id}`);
  }
}
