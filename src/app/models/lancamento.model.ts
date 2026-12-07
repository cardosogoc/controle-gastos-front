export interface LancamentoRequest {
  descricao: string;
  valor: number;
  data: string; // formato 'YYYY-MM-DD' (LocalDate)
  categoriaId: number;
}

export interface LancamentoResponse {
  id: number;
  descricao: string;
  valor: number;
  data: string;
  categoriaId: number;
  categoriaNome: string;
}