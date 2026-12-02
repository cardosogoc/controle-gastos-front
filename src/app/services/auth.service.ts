import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { LoginRequest } from '../models/login-request';
import { PerfilGoogle } from '../models/perfil-google';

const TOKEN_KEY = 'token';
const PERFIL_KEY = 'perfil';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly token = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  private readonly _perfil = signal<PerfilGoogle | null>(this.lerPerfilSalvo());

  readonly perfil = this._perfil.asReadonly();
  readonly estaLogado = computed(() => this.token() !== null);

  loginComGoogle(idToken: string): Observable<string> {
    const body: LoginRequest = { idToken };
    return this.http.post('/usuario/login', body, { responseType: 'text' }).pipe(
      tap((token) => {
        const perfil = this.extrairPerfil(idToken);
        localStorage.setItem(TOKEN_KEY, token);
        localStorage.setItem(PERFIL_KEY, JSON.stringify(perfil));
        this.token.set(token);
        this._perfil.set(perfil);
      }),
    );
  }

  getToken(): string | null {
    return this.token();
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(PERFIL_KEY);
    this.token.set(null);
    this._perfil.set(null);
  }

  // Lê nome e foto do ID token do Google (só para exibição; quem valida é o back)
  private extrairPerfil(idToken: string): PerfilGoogle {
    try {
      const base64 = idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const dados = JSON.parse(new TextDecoder().decode(bytes));
      return {
        nome: dados.given_name ?? dados.name ?? 'usuário',
        foto: dados.picture ?? null,
      };
    } catch {
      return { nome: 'usuário', foto: null };
    }
  }

  private lerPerfilSalvo(): PerfilGoogle | null {
    try {
      return JSON.parse(localStorage.getItem(PERFIL_KEY) ?? 'null');
    } catch {
      return null;
    }
  }
}
