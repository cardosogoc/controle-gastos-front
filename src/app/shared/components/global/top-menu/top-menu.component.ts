import { AuthService } from './../../../../services/auth.service';
import { toSignal } from '@angular/core/rxjs-interop';
import { Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatMenuModule } from '@angular/material/menu';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';

@Component({
  imports: [RouterLink, MatIconModule, MatButtonModule, MatToolbarModule, MatMenuModule],
  selector: 'app-top-menu',
  styleUrl: './top-menu.component.scss',
  templateUrl: './top-menu.component.html',
})
export class TopMenuComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly estaLogado = this.authService.estaLogado;
  protected readonly perfil = this.authService.perfil;

  protected readonly naTelaDeLogin = toSignal(
    this.router.events.pipe(
      filter((evento) => evento instanceof NavigationEnd),
      map((evento) => evento.urlAfterRedirects.startsWith('/login')),
    ),
    { initialValue: false },
  );

  sair(): void {
    this.authService.logout();
    this.router.navigate(['/home']);
  }
}
