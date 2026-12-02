import {
  AfterViewInit,
  Component,
  ElementRef,
  NgZone,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth.service';

declare const google: any;

@Component({
  selector: 'app-login',
  imports: [],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent implements AfterViewInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly ngZone = inject(NgZone);

  @ViewChild('googleButton') googleButton!: ElementRef<HTMLElement>;

  erro = signal<string | null>(null);
  carregando = signal(false);

  ngAfterViewInit(): void {
    if (typeof google === 'undefined') {
      this.erro.set('Não foi possível carregar o login do Google.');
      return;
    }

    google.accounts.id.initialize({
      client_id: environment.googleClientId,
      callback: (resposta: { credential: string }) =>
        this.ngZone.run(() => this.entrar(resposta.credential)),
    });

    google.accounts.id.renderButton(this.googleButton.nativeElement, {
      theme: 'filled_black',
      size: 'large',
      shape: 'pill',
      width: 280,
      text: 'signin_with',
      locale: 'pt-BR',
    });
  }

  private entrar(idToken: string): void {
    this.erro.set(null);
    this.carregando.set(true);
    this.authService.loginComGoogle(idToken).subscribe({
      next: () => this.router.navigate(['/home']),
      error: () => {
        this.carregando.set(false);
        this.erro.set('Não foi possível entrar com o Google. Tente novamente.');
      },
    });
  }
}
