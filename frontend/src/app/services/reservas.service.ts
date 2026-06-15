import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { CobroReservaRequest, Reserva, ReservaRequest } from '../models/app.models';
import { API_URL } from './api.config';

@Injectable({ providedIn: 'root' })
export class ReservasService {
  private readonly http = inject(HttpClient);

  listar(): Observable<Reserva[]> {
    return this.http.get<Reserva[]>(`${API_URL}/reservas`);
  }

  crear(reserva: ReservaRequest): Observable<Reserva> {
    return this.http.post<Reserva>(`${API_URL}/reservas`, reserva);
  }

  actualizar(id: number, reserva: ReservaRequest): Observable<Reserva> {
    return this.http.put<Reserva>(`${API_URL}/reservas/${id}`, reserva);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/reservas/${id}`);
  }

  cobrar(id: number, cobro: CobroReservaRequest): Observable<{ reserva: Reserva }> {
    return this.http.post<{ reserva: Reserva }>(`${API_URL}/reservas/${id}/cobrar`, cobro);
  }
}
