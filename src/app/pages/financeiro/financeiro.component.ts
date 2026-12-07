import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { forkJoin } from 'rxjs';
import { CategoriaRequest, CategoriaResponse, TipoEnum } from '../../models/categoria.model';
import { LancamentoRequest, LancamentoResponse } from '../../models/lancamento.model';
import { ResumoMensalResponse } from '../../models/resumo.model';
import { CategoriaService } from '../../services/categoria.service';
import { LancamentoService } from '../../services/lancamento.service';
import { ResumoService } from '../../services/resumo.service';

@Component({
  selector: 'app-financeiro',
  standalone: true,
  imports: [
    FormsModule,
    CurrencyPipe,
    DatePipe,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSnackBarModule,
  ],
  templateUrl: './financeiro.component.html',
  styleUrl: './financeiro.component.scss',
})
export class FinanceiroComponent implements OnInit {
  private readonly categoriaService = inject(CategoriaService);
  private readonly lancamentoService = inject(LancamentoService);
  private readonly resumoService = inject(ResumoService);
  private readonly snackBar = inject(MatSnackBar);

  private readonly hoje = new Date();

  protected readonly meses = [
    { valor: 1, nome: 'Janeiro' },
    { valor: 2, nome: 'Fevereiro' },
    { valor: 3, nome: 'Março' },
    { valor: 4, nome: 'Abril' },
    { valor: 5, nome: 'Maio' },
    { valor: 6, nome: 'Junho' },
    { valor: 7, nome: 'Julho' },
    { valor: 8, nome: 'Agosto' },
    { valor: 9, nome: 'Setembro' },
    { valor: 10, nome: 'Outubro' },
    { valor: 11, nome: 'Novembro' },
    { valor: 12, nome: 'Dezembro' },
  ];

  protected readonly anos = Array.from({ length: 7 }, (_, i) => this.hoje.getFullYear() - 3 + i);

  // Filtro de período
  protected readonly anoSelecionado = signal<number>(this.hoje.getFullYear());
  protected readonly mesSelecionado = signal<number>(this.hoje.getMonth() + 1);

  // Dados da API
  protected readonly categorias = signal<CategoriaResponse[]>([]);
  protected readonly lancamentos = signal<LancamentoResponse[]>([]);
  protected readonly resumo = signal<ResumoMensalResponse>({
    totalReceitas: 0,
    totalDespesas: 0,
    saldo: 0,
  });

  // Mapa auxiliar para identificar se um lançamento é RECEITA ou DESPESA via categoriaId
  protected readonly tipoPorCategoriaId = computed(() => {
    const mapa = new Map<number, TipoEnum>();
    for (const cat of this.categorias()) {
      mapa.set(cat.id, cat.tipoEnum);
    }
    return mapa;
  });

  // Estado do formulário de Lançamento
  protected editandoLancamentoId = signal<number | null>(null);
  protected lancDescricao = '';
  protected lancValor: number | null = null;
  protected lancData = this.formatarDataIso(this.hoje);
  protected lancCategoriaId: number | null = null;

  // Estado do formulário de Categoria
  protected editandoCategoriaId = signal<number | null>(null);
  protected catNome = '';
  protected catTipo: TipoEnum = 'DESPESA';

  ngOnInit(): void {
    this.carregarTudo();
  }

  protected carregarTudo(): void {
    const ano = this.anoSelecionado();
    const mes = this.mesSelecionado();

    forkJoin({
      categorias: this.categoriaService.listar(),
      lancamentos: this.lancamentoService.listarPorMes(ano, mes),
      resumo: this.resumoService.obterResumoMensal(ano, mes),
    }).subscribe({
      next: ({ categorias, lancamentos, resumo }) => {
        this.categorias.set(categorias);
        this.lancamentos.set(lancamentos);
        this.resumo.set(resumo);
      },
      error: () => this.avisar('Erro ao carregar dados financeiros.'),
    });
  }

  protected atualizarDadosMensais(): void {
    const ano = this.anoSelecionado();
    const mes = this.mesSelecionado();

    forkJoin({
      lancamentos: this.lancamentoService.listarPorMes(ano, mes),
      resumo: this.resumoService.obterResumoMensal(ano, mes),
    }).subscribe({
      next: ({ lancamentos, resumo }) => {
        this.lancamentos.set(lancamentos);
        this.resumo.set(resumo);
      },
      error: () => this.avisar('Erro ao atualizar lançamentos do mês.'),
    });
  }

  // --- AÇÕES DE LANÇAMENTO ---

  protected salvarLancamento(): void {
    if (!this.lancDescricao.trim() || !this.lancValor || this.lancValor <= 0 || !this.lancData || !this.lancCategoriaId) {
      this.avisar('Preencha todos os campos do lançamento corretamente.');
      return;
    }

    const dto: LancamentoRequest = {
      descricao: this.lancDescricao.trim(),
      valor: this.lancValor,
      data: this.lancData,
      categoriaId: this.lancCategoriaId,
    };

    const idEdicao = this.editandoLancamentoId();
    const operacao$ = idEdicao
      ? this.lancamentoService.editar(idEdicao, dto)
      : this.lancamentoService.criar(dto);

    operacao$.subscribe({
      next: () => {
        this.avisar(idEdicao ? 'Lançamento atualizado!' : 'Lançamento adicionado!');
        this.limparFormLancamento();
        this.atualizarDadosMensais();
      },
      error: (err) => this.avisar(err?.error?.message ?? 'Erro ao salvar lançamento.'),
    });
  }

  protected iniciarEdicaoLancamento(item: LancamentoResponse): void {
    this.editandoLancamentoId.set(item.id);
    this.lancDescricao = item.descricao;
    this.lancValor = item.valor;
    this.lancData = item.data;
    this.lancCategoriaId = item.categoriaId;
  }

  protected limparFormLancamento(): void {
    this.editandoLancamentoId.set(null);
    this.lancDescricao = '';
    this.lancValor = null;
    this.lancData = this.formatarDataIso(this.hoje);
    this.lancCategoriaId = null;
  }

  protected excluirLancamento(id: number): void {
    this.lancamentoService.deletar(id).subscribe({
      next: () => {
        this.avisar('Lançamento removido.');
        if (this.editandoLancamentoId() === id) {
          this.limparFormLancamento();
        }
        this.atualizarDadosMensais();
      },
      error: () => this.avisar('Erro ao excluir lançamento.'),
    });
  }

  protected getTipoLancamento(categoriaId: number): TipoEnum {
    return this.tipoPorCategoriaId().get(categoriaId) ?? 'DESPESA';
  }

  // --- AÇÕES DE CATEGORIA ---

  protected salvarCategoria(): void {
    if (!this.catNome.trim()) {
      this.avisar('Informe o nome da categoria.');
      return;
    }

    const dto: CategoriaRequest = {
      nome: this.catNome.trim(),
      tipoEnum: this.catTipo,
    };

    const idEdicao = this.editandoCategoriaId();
    const operacao$ = idEdicao
      ? this.categoriaService.editar(idEdicao, dto)
      : this.categoriaService.criar(dto);

    operacao$.subscribe({
      next: () => {
        this.avisar(idEdicao ? 'Categoria atualizada!' : 'Categoria criada!');
        this.limparFormCategoria();
        this.carregarTudo();
      },
      error: (err) => this.avisar(err?.error?.message ?? 'Não foi possível salvar a categoria.'),
    });
  }

  protected iniciarEdicaoCategoria(cat: CategoriaResponse): void {
    this.editandoCategoriaId.set(cat.id);
    this.catNome = cat.nome;
    this.catTipo = cat.tipoEnum;
  }

  protected limparFormCategoria(): void {
    this.editandoCategoriaId.set(null);
    this.catNome = '';
    this.catTipo = 'DESPESA';
  }

  protected excluirCategoria(id: number): void {
    this.categoriaService.deletar(id).subscribe({
      next: () => {
        this.avisar('Categoria excluída.');
        if (this.editandoCategoriaId() === id) {
          this.limparFormCategoria();
        }
        this.carregarTudo();
      },
      error: (err) =>
        this.avisar(err?.error?.message ?? 'Não é possível excluir categoria com lançamentos vinculados.'),
    });
  }

  private formatarDataIso(data: Date): string {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
  }

  private avisar(mensagem: string): void {
    this.snackBar.open(mensagem, 'Fechar', { duration: 3500 });
  }
}