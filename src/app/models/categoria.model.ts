export type TipoEnum = 'RECEITA' | 'DESPESA';

export interface CategoriaRequest {
  nome: string;
  tipoEnum: TipoEnum;
}

export interface CategoriaResponse {
  id: number;
  nome: string;
  tipoEnum: TipoEnum;
}