/** Dados necessários para cadastrar uma Marca. */
export interface MarcaEntrada {
    nome: string;
}

/** Dados necessários para renomear uma Marca existente. */
export interface MarcaAtualizacao extends MarcaEntrada {
    id: string;
}

/** Representação da Marca nas consultas de listagem e opções. */
export interface MarcaLista {
    id: string;
    nome: string;
    status: 'ATIVO' | 'INATIVO' | 'REMOVIDO';
}

/** Representação detalhada da Marca, incluindo sua auditoria. */
export interface MarcaDetalhe extends MarcaLista {
    auditoria: {
        criadoEm: string | null;
        criadoPor: string | null;
        atualizadoEm: string | null;
        atualizadoPor: string | null;
        removidoEm: string | null;
        removidoPor: string | null;
    };
}
