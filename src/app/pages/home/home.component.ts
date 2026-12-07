import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

interface LancamentoExemplo {
  descricao: string;
  categoria: string;
  tipo: 'RECEITA' | 'DESPESA';
  valor: number;
  data: Date;
}

@Component({
  imports: [MatButtonModule, RouterLink, CurrencyPipe, DatePipe],
  selector: 'app-home',
  styleUrl: './home.component.scss',
  templateUrl: './home.component.html',
})
export class HomeComponent {
  imgHero = '/assets/mainmenu.jpg';
  // Dentro de HomeComponent
  private readonly authService = inject(AuthService);
  protected readonly estaLogado = this.authService.estaLogado;
  protected readonly perfil = this.authService.perfil;

  lancamentos: LancamentoExemplo[] = [
    { descricao: 'Salário', categoria: 'Salário', tipo: 'RECEITA', valor: 3500, data: new Date(2026, 10, 5) },
    { descricao: 'Aluguel', categoria: 'Moradia', tipo: 'DESPESA', valor: 1200, data: new Date(2026, 10, 10) },
    { descricao: 'Supermercado', categoria: 'Alimentação', tipo: 'DESPESA', valor: 385.9, data: new Date(2026, 10, 12) },
    { descricao: 'Freelance', categoria: 'Renda extra', tipo: 'RECEITA', valor: 600, data: new Date(2026, 10, 15) },
    { descricao: 'Internet', categoria: 'Contas', tipo: 'DESPESA', valor: 99.9, data: new Date(2026, 10, 18) },
  ];

   get totalReceitas(): number {
    return this.somar('RECEITA');
  }

  get totalDespesas(): number {
    return this.somar('DESPESA');
  }

  get saldo(): number {
    return this.totalReceitas - this.totalDespesas;
  }

  private somar(tipo: LancamentoExemplo['tipo']): number {
    return this.lancamentos
      .filter((l) => l.tipo === tipo)
      .reduce((total, l) => total + l.valor, 0);
  }

  
}
