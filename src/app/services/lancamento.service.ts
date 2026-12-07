import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { LancamentoRequest, LancamentoResponse } from '../models/lancamento.model';

@Injectable({ providedIn: 'root' })
export class LancamentoService {
  private readonly http = inject(HttpClient);
  private readonly url = '/lancamento';

  listarTodos(): Observable<LancamentoResponse[]> {
    return this.http.get<LancamentoResponse[]>(this.url);
  }

  listarPorMes(ano: number, mes: number): Observable<LancamentoResponse[]> {
    const params = new HttpParams().set('ano', ano).set('mes', mes);
    return this.http.get<LancamentoResponse[]>(`${this.url}/mes`, { params });
  }

  criar(dto: LancamentoRequest): Observable<LancamentoResponse> {
    return this.http.post<LancamentoResponse>(this.url, dto);
  }

  editar(id: number, dto: LancamentoRequest): Observable<LancamentoResponse> {
    return this.http.put<LancamentoResponse>(`${this.url}/${id}`, dto);
  }

  deletar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}