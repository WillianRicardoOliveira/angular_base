export type Status =
    | 'ATIVO'
    | 'INATIVO'
    | 'REMOVIDO';

export type TipoDocumentoFiscal = string;

export type TipoEstabelecimento =
    | 'MATRIZ'
    | 'FILIAL'
    | 'UNIDADE';

export interface TipoDocumentoFiscalOpcao {
    codigo: TipoDocumentoFiscal;
    nome: string;
}

export interface OrganizacaoPlataforma {
    id?: string;
    nome: string;
    status?: Status;
}

export type StatusConviteOrganizacao =
    | 'PENDENTE'
    | 'ACEITO'
    | 'REVOGADO';

export interface ConviteOrganizacao {
    id?: string;
    nomeOrganizacao: string;
    emailAdministrador: string;
    criadoEm?: string;
    expiraEm?: string;
    aceitoEm?: string | null;
    status?: StatusConviteOrganizacao;
    expirado?: boolean;
}

export interface ConsultaConviteOrganizacao {
    nomeOrganizacao: string;
    emailAdministradorMascarado: string;
    usuarioExistente: boolean;
}

export interface ResultadoAceiteConviteOrganizacao {
    idOrganizacao: string;
    nomeOrganizacao: string;
}

export interface Usuario {
    id?: string;
    email: string;
    senha?: string;
    status?: Status;
}

export interface Pais {
    codigo: string;
    nome: string;
}

export interface Empresa {
    id?: string;
    idEmpresaControladora?: string | null;
    empresaControladora?: string | null;
    nome: string;
    razaoSocial?: string;
    pais?: string;
    tipoDocumentoFiscal?: TipoDocumentoFiscal;
    documentoFiscal?: string;
    inscricaoEstadual?: string | null;
    inscricaoMunicipal?: string | null;
    status?: Status;
}

export interface Estabelecimento {
    id?: string;
    idEmpresa: string;
    empresa?: string;
    nome: string;
    tipo: TipoEstabelecimento;
    pais: string;
    tipoDocumentoFiscal?: TipoDocumentoFiscal | null;
    documentoFiscal?: string | null;
    inscricaoEstadual?: string | null;
    inscricaoMunicipal?: string | null;
    status?: Status;
}

export interface UsuarioEmpresa {
    id?: string;
    idUsuario: string;
    usuario?: string;
    idEmpresa: string;
    empresa?: string;
    todosEstabelecimentos: boolean;
    status?: Status;
}

export interface UsuarioEstabelecimento {
    id?: string;
    idUsuarioEmpresa: string;
    idUsuario?: string;
    usuario?: string;
    idEmpresa?: string;
    empresa?: string;
    idEstabelecimento: string;
    estabelecimento?: string;
    status?: Status;
}

export interface Perfil {
    id?: string;
    nome: string;
    descricao?: string;
    status?: Status;
}

export interface Permissao {
    id?: string;
    nome: string;
    chave: string;
    descricao?: string;
    status?: Status;
}

export interface PerfilPermissao {
    id?: string;
    idPerfil?: string;
    perfil?: string;
    idPermissao: string;
    permissao?: string;
    chave?: string;
    status?: Status;
}

export interface UsuarioPerfil {
    id?: string;
    idUsuario?: string;
    usuario?: string;
    idPerfil: string;
    perfil?: string;
    status?: Status;
    tipoAbrangencia?: string | null;
    idAlvoAbrangencia?: string | null;
}

export interface Fornecedor {
    id?: number,
    cnpj: string,
    nome: string,
    telefone: string,
    descricao: string,
    ativo?: boolean
}

export interface Produto {
    id?: number,
    nome: string,
    descricao:string,
    quantidade?: number,
    minimo: number,
    maximo: number,
    ativo?: boolean
}

export interface Compra {
    id?: number,
    nome: string,
    descricao: string,
    status?: string,
    data?: string,
    ativo?: boolean
}

export interface CompraItem {
    id?: number,
    compra: number,
    fornecedor: Fornecedor,
    produto: Produto,
    quantidade: number,
    valor: String,
    total: String,
    ativo?: boolean
}

export interface Movimentacao {
    id?: number,
    tipoMovimentacao: TipoMovimentacao
    compra: number,
    produto: Produto,
    quantidade: number,
    total?: number,
    data?: string,
    ativo?: boolean
}

export interface TipoMovimentacao {
    id?: number,
    nome: string
}

export interface CategoriaConta {
    id?: number,
    nome: string
}

export interface SubCategoriaConta {
    id?: number,
    nome: string,
    categoriaConta: number,
    ativo?: boolean
}

export interface ContasApagar {
    id?: number,
    fornecedor: Fornecedor,
    categoriaConta : CategoriaConta
    subCategoriaConta: SubCategoriaConta,
    descricao: string,
    valor: String,
    parcelas: number,
    statusPagamento: StatusPagamento,
    formaPagamento: FormaPagamento,
    ativo?: boolean
}

export interface FormaPagamento {
    id?: number,
    nome: string,
    ativo?: boolean
}

export interface StatusPagamento {
    id?: number,
    nome: string,
    ativo?: boolean
}

export interface Conteudo {
    id: number,
    destino: string,
    imagem: string,
    preco: number
}

export interface Depoimento {
    id: number;
    imagem: string
    texto: string;
    autor: string;
}

export interface PessoaUsuario {
    nome: string;
    nascimento: string;
    genero: string;
    cpf: string;
    telefone: string;
    endereco: Endereco;
    usuario: Usuario;
    aceitarTermos: boolean;
    tipoPessoa: string;
}

export interface Endereco {
    cep: string;
    logradouro: string;
    complemento: string;
    bairro: string;
    localidade: string;
    uf: string;
    numero: string;
}