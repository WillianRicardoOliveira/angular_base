export interface ProdutoEntrada {
    nome: string;
    descricao: string | null;
    unidadeMedida: number;
}

export interface ProdutoAtualizacao extends ProdutoEntrada {
    id: number;
}

export interface ProdutoLista {
    id: number;
    codigo: string;
    nome: string;
    descricao: string | null;
    status: 'ATIVO' | 'INATIVO' | 'REMOVIDO';
}

export interface ProdutoDetalhe extends ProdutoLista {
    estocavel: boolean;
    unidadeMedida: number;
    codigoUnidadeMedida: string;
    descricaoUnidadeMedida: string;
    auditoria?: {
        criadoEm?: string;
        criadoPor?: number;
        atualizadoEm?: string;
        atualizadoPor?: number;
        removidoEm?: string;
        removidoPor?: number;
    };
}

/** Unidade disponível para associação no contexto da organização atual. */
export interface UnidadeMedida {
    id: number;
    codigo: string;
    descricao: string;
}
