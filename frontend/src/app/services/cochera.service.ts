import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Cochera, CocheraRequest } from '../models/app.models';
import { API_URL } from './api.config';

@Injectable({ providedIn: 'root' })
export class CocheraService {
  private readonly http = inject(HttpClient);

  listar(): Observable<Cochera[]> {
    return this.http.get<Cochera[]>(`${API_URL}/cochera`);
  }

  crear(cochera: CocheraRequest): Observable<Cochera> {
    return this.http.post<Cochera>(`${API_URL}/cochera`, cochera);
  }
}
