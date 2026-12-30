export interface ProdutoEntrada {
    nome: string;
    descricao: string | null;
    unidadeMedida: string;
}

export interface ProdutoAtualizacao extends ProdutoEntrada {
    id: string;
}

export interface ProdutoLista {
    id: string;
    codigo: string;
    nome: string;
    descricao: string | null;
    status: 'ATIVO' | 'INATIVO' | 'REMOVIDO';
}

export interface ProdutoDetalhe extends ProdutoLista {
    estocavel: boolean;
    unidadeMedida: string;
    codigoUnidadeMedida: string;
    descricaoUnidadeMedida: string;
    auditoria?: {
        criadoEm?: string;
        criadoPor?: string;
        atualizadoEm?: string;
        atualizadoPor?: string;
        removidoEm?: string;
        removidoPor?: string;
    };
}

/** Unidade disponível para associação no contexto da organização atual. */
export interface UnidadeMedida {
    id: string;
    codigo: string;
    descricao: string;
}
