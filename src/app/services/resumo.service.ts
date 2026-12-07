import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ResumoMensalResponse } from '../models/resumo.model';

@Injectable({ providedIn: 'root' })
export class ResumoService {
  private readonly http = inject(HttpClient);
  private readonly url = '/resumo';

  obterResumoMensal(ano: number, mes: number): Observable<ResumoMensalResponse> {
    const params = new HttpParams().set('ano', ano).set('mes', mes);
    return this.http.get<ResumoMensalResponse>(`${this.url}/mensal`, { params });
  }
}