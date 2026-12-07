import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { LoginRequest } from '../models/login-request';
import { PerfilGoogle } from '../models/perfil-google';

const TOKEN_KEY = 'token';
const PERFIL_KEY = 'perfil';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly token = signal<string | null>(this.lerTokenValido());
  private readonly _perfil = signal<PerfilGoogle | null>(this.lerPerfilSalvo());

  readonly perfil = this._perfil.asReadonly();
  readonly estaLogado = computed(() => this.token() !== null);

  loginComGoogle(idToken: string): Observable<string> {
    const body: LoginRequest = { idToken };
    return this.http.post('/usuario/login', body, { responseType: 'text' }).pipe(
      tap((resposta) => {
        const tokenLimpo = resposta.replace(/^Bearer\s+/i, '').replace(/^"|"$/g, '').trim();
        const perfil = this.extrairPerfil(idToken);
        localStorage.setItem(TOKEN_KEY, tokenLimpo);
        localStorage.setItem(PERFIL_KEY, JSON.stringify(perfil));
        this.token.set(tokenLimpo);
        this._perfil.set(perfil);
      }),
    );
  }

  getToken(): string | null {
    const atual = this.token();
    if (atual && this.isTokenExpirado(atual)) {
      this.limparSessao();
      return null;
    }
    return atual;
  }

  logout(): void {
    this.limparSessao();
    this.router.navigate(['/login']);
  }

  private limparSessao(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(PERFIL_KEY);
    this.token.set(null);
    this._perfil.set(null);
  }

  private lerTokenValido(): string | null {
    const salvo = localStorage.getItem(TOKEN_KEY);
    if (!salvo) {
      return null;
    }

    if (this.isTokenExpirado(salvo)) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(PERFIL_KEY);
      return null;
    }

    return salvo;
  }

  private isTokenExpirado(token: string): boolean {
    const payload = this.decodificarJwt(token);
    if (!payload || typeof payload['exp'] !== 'number') {
      return false;
    }
    return payload['exp'] * 1000 <= Date.now();
  }

  // Lê nome e foto do ID token do Google (só para exibição; quem valida é o back)
  private extrairPerfil(idToken: string): PerfilGoogle {
    const dados = this.decodificarJwt(idToken);
    if (!dados) {
      return { nome: 'usuário', foto: null };
    }

    return {
      nome: (dados['given_name'] ?? dados['name'] ?? 'usuário') as string,
      foto: (dados['picture'] ?? null) as string | null,
    };
  }

  private decodificarJwt(token: string): Record<string, unknown> | null {
    try {
      const partePayload = token.split('.')[1];
      if (!partePayload) {
        return null;
      }

      const base64 = partePayload.replace(/-/g, '+').replace(/_/g, '/');
      const comPadding = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const bytes = Uint8Array.from(atob(comPadding), (c) => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  private lerPerfilSalvo(): PerfilGoogle | null {
    if (!localStorage.getItem(TOKEN_KEY)) {
      return null;
    }

    try {
      return JSON.parse(localStorage.getItem(PERFIL_KEY) ?? 'null');
    } catch {
      return null;
    }
  }
}