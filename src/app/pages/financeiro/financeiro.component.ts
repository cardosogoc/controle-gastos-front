import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { CategoriaRequest, CategoriaResponse, TipoEnum } from '../../models/categoria.model';
import { LancamentoRequest, LancamentoResponse } from '../../models/lancamento.model';
import { CategoriaService } from '../../services/categoria.service';
import { LancamentoService } from '../../services/lancamento.service';

export type FiltroTipo = 'TODOS' | TipoEnum;

export interface PontoGraficoMensal {
  chave: string;       // '2026-01'
  rotulo: string;      // 'Jan/26'
  receitas: number;
  despesas: number;
}

@Component({
  selector: 'app-financeiro',
  standalone: true,
  imports: [
    FormsModule,
    CurrencyPipe,
    DatePipe,
    MatButtonModule,
    MatDatepickerModule,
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
  private readonly snackBar = inject(MatSnackBar);

  private readonly hoje = new Date();
  protected readonly MAX_MESES_PERIODO = 24;

  protected readonly meses = [
    { valor: 1, curto: 'Jan', nome: 'Janeiro' },
    { valor: 2, curto: 'Fev', nome: 'Fevereiro' },
    { valor: 3, curto: 'Mar', nome: 'Março' },
    { valor: 4, curto: 'Abr', nome: 'Abril' },
    { valor: 5, curto: 'Mai', nome: 'Maio' },
    { valor: 6, curto: 'Jun', nome: 'Junho' },
    { valor: 7, curto: 'Jul', nome: 'Julho' },
    { valor: 8, curto: 'Ago', nome: 'Agosto' },
    { valor: 9, curto: 'Set', nome: 'Setembro' },
    { valor: 10, curto: 'Out', nome: 'Outubro' },
    { valor: 11, curto: 'Nov', nome: 'Novembro' },
    { valor: 12, curto: 'Dez', nome: 'Dezembro' },
  ];

  // 4 anos passados + 5 anos futuros para suportar lançamentos programados
  protected readonly anos = Array.from({ length: 10 }, (_, i) => this.hoje.getFullYear() - 4 + i);

  // Período único (De -> Até, máx. 24 meses)
  protected readonly mesInicio = signal<number>(this.hoje.getMonth() + 1);
  protected readonly anoInicio = signal<number>(this.hoje.getFullYear());
  protected readonly mesFim = signal<number>(this.hoje.getMonth() + 1);
  protected readonly anoFim = signal<number>(this.hoje.getFullYear());

  // Controle interativo das séries do gráfico
  protected readonly mostrarReceitasNoGrafico = signal<boolean>(true);
  protected readonly mostrarDespesasNoGrafico = signal<boolean>(true);

  // Filtros da listagem de lançamentos
  protected readonly filtroTipo = signal<FiltroTipo>('TODOS');
  protected readonly filtroCategoriaId = signal<number | 'TODAS'>('TODAS');

  // Dados da API
  protected readonly categorias = signal<CategoriaResponse[]>([]);
  protected readonly todosLancamentos = signal<LancamentoResponse[]>([]);

  // Quantidade de meses no intervalo selecionado
  protected readonly totalMesesSelecionados = computed(() => {
    const inicio = this.anoInicio() * 12 + (this.mesInicio() - 1);
    const fim = this.anoFim() * 12 + (this.mesFim() - 1);
    return fim - inicio + 1;
  });

  // Mapa auxiliar para identificar RECEITA ou DESPESA via categoriaId
  protected readonly tipoPorCategoriaId = computed(() => {
    const mapa = new Map<number, TipoEnum>();
    for (const cat of this.categorias()) {
      mapa.set(cat.id, cat.tipoEnum);
    }
    return mapa;
  });

  // Lançamentos dentro do período [mesInicio/anoInicio .. mesFim/anoFim]
  protected readonly lancamentosDoPeriodo = computed(() => {
    const chaveInicio = `${this.anoInicio()}-${String(this.mesInicio()).padStart(2, '0')}`;
    const chaveFim = `${this.anoFim()}-${String(this.mesFim()).padStart(2, '0')}`;

    return this.todosLancamentos()
      .filter((item) => {
        const anoMes = item.data.slice(0, 7);
        return anoMes >= chaveInicio && anoMes <= chaveFim;
      })
      .sort((a, b) => b.data.localeCompare(a.data));
  });

  // Totais consolidados do período
  protected readonly resumoPeriodo = computed(() => {
    const mapaTipos = this.tipoPorCategoriaId();
    let totalReceitas = 0;
    let totalDespesas = 0;

    for (const item of this.lancamentosDoPeriodo()) {
      const tipo = mapaTipos.get(item.categoriaId) ?? 'DESPESA';
      if (tipo === 'RECEITA') {
        totalReceitas += item.valor;
      } else {
        totalDespesas += item.valor;
      }
    }

    return {
      totalReceitas,
      totalDespesas,
      saldo: totalReceitas - totalDespesas,
    };
  });

  // Série mês a mês para o gráfico de barras agrupadas
  protected readonly dadosGrafico = computed<PontoGraficoMensal[]>(() => {
    const mapaTipos = this.tipoPorCategoriaId();
    const agrupado = new Map<string, { receitas: number; despesas: number }>();

    for (const item of this.lancamentosDoPeriodo()) {
      const chave = item.data.slice(0, 7);
      const atual = agrupado.get(chave) ?? { receitas: 0, despesas: 0 };
      const tipo = mapaTipos.get(item.categoriaId) ?? 'DESPESA';

      if (tipo === 'RECEITA') {
        atual.receitas += item.valor;
      } else {
        atual.despesas += item.valor;
      }
      agrupado.set(chave, atual);
    }

    const pontos: PontoGraficoMensal[] = [];
    let ano = this.anoInicio();
    let mes = this.mesInicio();
    const limite = Math.min(Math.max(this.totalMesesSelecionados(), 1), this.MAX_MESES_PERIODO);

    for (let i = 0; i < limite; i++) {
      const chave = `${ano}-${String(mes).padStart(2, '0')}`;
      const mesInfo = this.meses[mes - 1];
      const rotulo = `${mesInfo.curto}/${String(ano).slice(-2)}`;
      const valores = agrupado.get(chave) ?? { receitas: 0, despesas: 0 };

      pontos.push({
        chave,
        rotulo,
        receitas: valores.receitas,
        despesas: valores.despesas,
      });

      mes++;
      if (mes > 12) {
        mes = 1;
        ano++;
      }
    }

    return pontos;
  });

  // Escala máxima dinâmica do gráfico
  protected readonly maiorValorGrafico = computed(() => {
    const verRec = this.mostrarReceitasNoGrafico();
    const verDesp = this.mostrarDespesasNoGrafico();
    let max = 0;

    for (const p of this.dadosGrafico()) {
      if (verRec && p.receitas > max) max = p.receitas;
      if (verDesp && p.despesas > max) max = p.despesas;
    }

    return max > 0 ? max : 1;
  });

  // Lista filtrada reativamente por Tipo e Categoria
  protected readonly lancamentosFiltrados = computed(() => {
    const tipoFiltro = this.filtroTipo();
    const catFiltro = this.filtroCategoriaId();
    const mapaTipos = this.tipoPorCategoriaId();

    return this.lancamentosDoPeriodo().filter((item) => {
      const tipoItem = mapaTipos.get(item.categoriaId) ?? 'DESPESA';
      const bateTipo = tipoFiltro === 'TODOS' || tipoItem === tipoFiltro;
      const bateCategoria = catFiltro === 'TODAS' || item.categoriaId === catFiltro;
      return bateTipo && bateCategoria;
    });
  });

  // Soma consolidada dos itens filtrados
  protected readonly resumoFiltrado = computed(() => {
    const mapaTipos = this.tipoPorCategoriaId();
    let receitas = 0;
    let despesas = 0;

    for (const item of this.lancamentosFiltrados()) {
      const tipo = mapaTipos.get(item.categoriaId) ?? 'DESPESA';
      if (tipo === 'RECEITA') {
        receitas += item.valor;
      } else {
        despesas += item.valor;
      }
    }

    const temFiltroAtivo = this.filtroTipo() !== 'TODOS' || this.filtroCategoriaId() !== 'TODAS';

    return {
      temFiltroAtivo,
      receitas,
      despesas,
      saldo: receitas - despesas,
      totalAbsoluto: receitas + despesas,
    };
  });

  protected readonly categoriasParaFiltro = computed(() => {
    const tipoFiltro = this.filtroTipo();
    if (tipoFiltro === 'TODOS') return this.categorias();
    return this.categorias().filter((c) => c.tipoEnum === tipoFiltro);
  });

  // Estado do formulário de Lançamento (inicia com data nula para guiar o preenchimento)
  protected editandoLancamentoId = signal<number | null>(null);
  protected lancData: Date | null = null;
  protected lancDescricao = '';
  protected lancValor: number | null = null;
  protected lancValorFormatado = '';
  protected lancCategoriaId: number | null = null;

  // Estado do formulário de Categoria
  protected editandoCategoriaId = signal<number | null>(null);
  protected catNome = '';
  protected catTipo: TipoEnum = 'DESPESA';

  ngOnInit(): void {
    this.carregarTudo();
  }

  protected carregarTudo(): void {
    this.categoriaService.listar().subscribe({
      next: (categorias) => this.categorias.set(categorias),
      error: () => this.avisar('Erro ao carregar categorias.'),
    });

    this.carregarLancamentos();
  }

  protected carregarLancamentos(): void {
    this.lancamentoService.listarTodos().subscribe({
      next: (lista) => this.todosLancamentos.set(lista),
      error: () => this.avisar('Erro ao carregar lançamentos.'),
    });
  }

  // --- CONTROLE DE PERÍODO (MÁXIMO 24 MESES) ---

  protected aplicarAtalhoPeriodo(quantidadeMeses: number): void {
    const fimAno = this.hoje.getFullYear();
    const fimMes = this.hoje.getMonth() + 1;

    const totalFim = fimAno * 12 + (fimMes - 1);
    const totalInicio = totalFim - (quantidadeMeses - 1);

    this.anoInicio.set(Math.floor(totalInicio / 12));
    this.mesInicio.set((totalInicio % 12) + 1);
    this.anoFim.set(fimAno);
    this.mesFim.set(fimMes);
  }

  protected aoAlterarPeriodo(origem: 'INICIO' | 'FIM'): void {
    let inicioTotal = this.anoInicio() * 12 + (this.mesInicio() - 1);
    let fimTotal = this.anoFim() * 12 + (this.mesFim() - 1);

    if (inicioTotal > fimTotal) {
      if (origem === 'INICIO') {
        fimTotal = inicioTotal;
        this.anoFim.set(Math.floor(fimTotal / 12));
        this.mesFim.set((fimTotal % 12) + 1);
      } else {
        inicioTotal = fimTotal;
        this.anoInicio.set(Math.floor(inicioTotal / 12));
        this.mesInicio.set((inicioTotal % 12) + 1);
      }
    }

    if (fimTotal - inicioTotal + 1 > this.MAX_MESES_PERIODO) {
      this.avisar(`O período máximo permitido é de ${this.MAX_MESES_PERIODO} meses. Intervalo ajustado.`);
      if (origem === 'INICIO') {
        fimTotal = inicioTotal + (this.MAX_MESES_PERIODO - 1);
        this.anoFim.set(Math.floor(fimTotal / 12));
        this.mesFim.set((fimTotal % 12) + 1);
      } else {
        inicioTotal = fimTotal - (this.MAX_MESES_PERIODO - 1);
        this.anoInicio.set(Math.floor(inicioTotal / 12));
        this.mesInicio.set((inicioTotal % 12) + 1);
      }
    }
  }

  protected alternarSerieGrafico(serie: TipoEnum): void {
    if (serie === 'RECEITA') {
      if (this.mostrarReceitasNoGrafico() && !this.mostrarDespesasNoGrafico()) {
        this.avisar('Mantenha ao menos Receitas ou Despesas visível no gráfico.');
        return;
      }
      this.mostrarReceitasNoGrafico.update((v) => !v);
    } else {
      if (this.mostrarDespesasNoGrafico() && !this.mostrarReceitasNoGrafico()) {
        this.avisar('Mantenha ao menos Receitas ou Despesas visível no gráfico.');
        return;
      }
      this.mostrarDespesasNoGrafico.update((v) => !v);
    }
  }

  protected calcularAlturaBarra(valor: number): number {
    if (valor <= 0) return 0;
    const percentual = (valor / this.maiorValorGrafico()) * 100;
    return Math.max(percentual, 3);
  }

  // --- FILTROS DA LISTA ---

  protected alterarFiltroTipo(novoTipo: FiltroTipo): void {
    this.filtroTipo.set(novoTipo);
    const catAtual = this.filtroCategoriaId();
    if (catAtual !== 'TODAS' && novoTipo !== 'TODOS') {
      const cat = this.categorias().find((c) => c.id === catAtual);
      if (cat && cat.tipoEnum !== novoTipo) {
        this.filtroCategoriaId.set('TODAS');
      }
    }
  }

  protected limparFiltrosLista(): void {
    this.filtroTipo.set('TODOS');
    this.filtroCategoriaId.set('TODAS');
  }

  // --- FLUXO GUIADO DE DATA NO LANÇAMENTO ---

  protected aoSelecionarDataLancamento(novaData: Date | null): void {
    this.lancData = novaData;
    if (!novaData || isNaN(novaData.getTime())) {
      return;
    }

    const anoData = novaData.getFullYear();
    const mesData = novaData.getMonth() + 1;

    // Puxa exclusivamente o mês respectivo da data escolhida
    this.anoInicio.set(anoData);
    this.mesInicio.set(mesData);
    this.anoFim.set(anoData);
    this.mesFim.set(mesData);
  }

  // --- MÁSCARA MONETÁRIA EM TEMPO REAL ---

  protected aoDigitarValor(event: Event): void {
    const input = event.target as HTMLInputElement;
    const apenasDigitos = input.value.replace(/\D/g, '');

    if (!apenasDigitos) {
      this.lancValor = null;
      this.lancValorFormatado = '';
      input.value = '';
      return;
    }

    const valorNumerico = Number(apenasDigitos) / 100;
    this.lancValor = valorNumerico;
    this.lancValorFormatado = this.formatarMoedaInput(valorNumerico);
    input.value = this.lancValorFormatado;
  }

  private formatarMoedaInput(valor: number): string {
    return valor.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  // --- AÇÕES DE LANÇAMENTO ---

  protected salvarLancamento(): void {
    if (
      !this.lancData ||
      !this.lancDescricao.trim() ||
      !this.lancValor ||
      this.lancValor <= 0 ||
      !this.lancCategoriaId
    ) {
      this.avisar('Preencha todos os campos do lançamento corretamente.');
      return;
    }

    const dto: LancamentoRequest = {
      descricao: this.lancDescricao.trim(),
      valor: this.lancValor,
      data: this.formatarDataIso(this.lancData),
      categoriaId: this.lancCategoriaId,
    };

    const idEdicao = this.editandoLancamentoId();
    const operacao$ = idEdicao
      ? this.lancamentoService.editar(idEdicao, dto)
      : this.lancamentoService.criar(dto);

    operacao$.subscribe({
      next: () => {
        this.avisar(idEdicao ? 'Lançamento atualizado!' : 'Lançamento adicionado!');
        this.limparFormLancamento(true);
        this.carregarLancamentos();
      },
      error: (err) => this.avisar(err?.error?.message ?? 'Erro ao salvar lançamento.'),
    });
  }

  protected iniciarEdicaoLancamento(item: LancamentoResponse): void {
    this.editandoLancamentoId.set(item.id);
    this.lancData = this.parseDataIsoLocal(item.data);
    this.lancDescricao = item.descricao;
    this.lancValor = item.valor;
    this.lancValorFormatado = this.formatarMoedaInput(item.valor);
    this.lancCategoriaId = item.categoriaId;
  }

  protected limparFormLancamento(manterData = false): void {
    this.editandoLancamentoId.set(null);
    if (!manterData) {
      this.lancData = null;
    }
    this.lancDescricao = '';
    this.lancValor = null;
    this.lancValorFormatado = '';
    this.lancCategoriaId = null;
  }

  protected excluirLancamento(id: number): void {
    this.lancamentoService.deletar(id).subscribe({
      next: () => {
        this.avisar('Lançamento removido.');
        if (this.editandoLancamentoId() === id) {
          this.limparFormLancamento();
        }
        this.carregarLancamentos();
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

  private parseDataIsoLocal(iso: string): Date {
    const [ano, mes, dia] = iso.split('-').map(Number);
    return new Date(ano, mes - 1, dia);
  }

  private avisar(mensagem: string): void {
    this.snackBar.open(mensagem, 'Fechar', { duration: 3500 });
  }
}