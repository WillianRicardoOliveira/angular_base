/** Dados necessários para cadastrar uma Marca. */
export interface MarcaEntrada {
    nome: string;
}

/** Dados necessários para renomear uma Marca existente. */
export interface MarcaAtualizacao extends MarcaEntrada {
    id: number;
}

/** Representação da Marca nas consultas de listagem e opções. */
export interface MarcaLista {
    id: number;
    nome: string;
    status: 'ATIVO' | 'INATIVO' | 'REMOVIDO';
}

/** Representação detalhada da Marca, incluindo sua auditoria. */
export interface MarcaDetalhe extends MarcaLista {
    auditoria: {
        criadoEm: string | null;
        criadoPor: number | null;
        atualizadoEm: string | null;
        atualizadoPor: number | null;
        removidoEm: string | null;
        removidoPor: number | null;
    };
}
