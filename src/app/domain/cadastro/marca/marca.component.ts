import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup, Validators } from '@angular/forms';
import { Subject, Subscription, finalize, takeUntil } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { Base } from '@components/grid/base/base';
import {
    AcaoExtraGrid,
    EventoAcaoExtraGrid
} from '@components/grid/grid.component';
import { ChavePermissao } from '@/core/autorizacao/models/chave-permissao';
import { AutorizacaoService } from '@/core/autorizacao/services/autorizacao.service';
import { ContextoOrganizacaoService } from '@/core/organizacao/services/contexto-organizacao.service';
import {
    MarcaAtualizacao,
    MarcaDetalhe,
    MarcaEntrada
} from './models/marca.model';
import { MarcaService } from './services/marca.service';

@Component({
    selector: 'app-marca',
    templateUrl: './marca.component.html',
    styleUrls: ['./marca.component.scss'],
    standalone: false
})
/** Gerencia a consulta e a manutenção das marcas da organização atual. */
export class MarcaComponent extends Base {
    private readonly autorizacao = inject(AutorizacaoService);
    private readonly apiMarcas = inject(MarcaService);
    private readonly mensagens = inject(ToastrService);
    private readonly contexto = inject(ContextoOrganizacaoService);
    private readonly destroyRefMarcas = inject(DestroyRef);
    /** Emite o sinal de cancelamento das requisições ao mudar a organização ativa. */
    private readonly cancelarContexto = new Subject<void>();
    /** Permite cancelar a consulta da lista ao iniciar outra. */
    private requisicaoLista?: Subscription;
    /** Permite cancelar a consulta de detalhes ao iniciar outra. */
    private requisicaoDetalhe?: Subscription;
    /** Indica que o formulário aguarda o carregamento dos dados da marca. */
    carregandoDetalhe = false;
    /** Indica quando o contexto da organização permite consultar e alterar marcas. */
    private organizacaoPronta = false;
    /** Indica que há um salvamento em andamento. */
    salvando = false;
    /** Identifica o contexto vigente para ignorar finalizações de salvamento anteriores. */
    private versaoContexto = 0;
    pagina = 'Marcas';
    descricao = 'Gerencie o cadastro de marcas';
    breadcrumb = [{ titulo: 'Cadastros' }];
    /** Endpoint do cadastro usado pelas operações herdadas de Base. */
    override endPoint = 'cadastro/marca';
    /** Define os títulos das colunas visíveis na listagem de marcas. */
    coluna = ['Nome', 'Status'];
    /** Define os dados usados pelo grid, incluindo o ID para identificar as ações da linha. */
    camposGrid = ['id', 'nome', 'status'];

    /** Controla a página atual e a quantidade de marcas exibidas por página. */
    paginacao = {
        pageIndex: 0,
        pageSize: 10
    };
    /** Situação aplicada à lista; inicia com marcas ativas. */
    statusFiltro: 'ATIVO' | 'INATIVO' | 'REMOVIDO' = 'ATIVO';
    /** Guarda o filtro de pesquisa aplicado à lista. */
    private filtroAtual = '';

    get filtroPesquisa(): string {
        return this.filtroAtual;
    }

    get podeCriar(): boolean {
        return this.autorizacao.possuiPermissao(
            ChavePermissao.MarcaCriar
        );
    }

    get podeDetalhar(): boolean {
        return this.autorizacao.possuiPermissao(
            ChavePermissao.MarcaDetalhar
        );
    }

    /** Exige permissão de edição e de detalhamento para editar uma marca. */
    get podeEditar(): boolean {
        return this.autorizacao.possuiPermissao(
            ChavePermissao.MarcaEditar
        ) && this.podeDetalhar;
    }

    get podeExcluir(): boolean {
        return this.autorizacao.possuiPermissao(
            ChavePermissao.MarcaExcluir
        );
    }

    /** Verifica a permissão de salvar conforme o formulário seja novo ou existente. */
    get podeSalvar(): boolean {
        return this.formulario?.get('id')?.value
            ? this.podeEditar
            : this.podeCriar;
    }

    /**
     * Reinicia o estado da tela quando a organização ativa muda.
     *
     * @remarks Cancela operações do contexto anterior e carrega a lista somente após o novo contexto estar pronto.
     */
    override ngOnInit(): void {
        this.totalRegistros = 0;

        this.contexto.retornarOrganizacaoProntaObservable()
            .pipe(takeUntilDestroyed(this.destroyRefMarcas))
            .subscribe((organizacao) => {
                this.versaoContexto++;
                this.cancelarContexto.next();
                this.salvando = false;
                this.organizacaoPronta = !!organizacao;

                this.lista = [];
                this.totalRegistros = 0;
                this.formulario = this.campos();
                this.isLista = true;
                this.isFormulario = false;
                this.isVisualizacao = false;

                this.filtroAtual = '';
                this.statusFiltro = 'ATIVO';
                this.paginacao = {
                    ...this.paginacao,
                    pageIndex: 0
                };

                if (this.organizacaoPronta) {
                    this.carregarLista();
                }
            });
    }

    /**
     * Carrega as marcas com os filtros e a paginação atuais.
     *
     * @remarks Cancela a consulta anterior e ajusta a página se ela deixar de existir.
     */
    override carregarLista(
        page = this.paginacao.pageIndex,
        size = this.paginacao.pageSize,
        sort = 'id,desc',
        filtro = this.filtroAtual
    ): void {
        if (!this.organizacaoPronta) {
            return;
        }

        this.requisicaoLista?.unsubscribe();
        this.filtroAtual = filtro;
        this.paginacao = {
            pageIndex: page,
            pageSize: size
        };
        this.lista = [];

        this.requisicaoLista = this.apiMarcas
            .listar(page, size, filtro, this.statusFiltro, sort)
            .pipe(
                takeUntil(this.cancelarContexto),
                takeUntilDestroyed(this.destroyRefMarcas)
            )
            .subscribe({
                next: (resultado) => {
                    this.totalRegistros = resultado.totalElements;

                    const ultimaPagina = Math.max(
                        0,
                        Math.ceil(this.totalRegistros / size) - 1
                    );

                    if (page > ultimaPagina) {
                        this.carregarLista(
                            ultimaPagina,
                            size,
                            sort,
                            filtro
                        );
                        return;
                    }

                    this.lista = resultado.content;
                },
                error: () => {
                    this.totalRegistros = 0;
                    this.paginacao = {
                        pageIndex: 0,
                        pageSize: size
                    };
                    this.mensagens.error(
                        'Não foi possível carregar as marcas'
                    );
                }
            });
    }

    /** Pesquisa marcas a partir da primeira página usando o filtro informado. */
    override pesquisar(filtro: string): void {
        this.carregarLista(
            0,
            this.paginacao.pageSize,
            undefined,
            filtro
        );
    }

    /** Atualiza o filtro de situação e reinicia a listagem na primeira página. */
    alterarSituacao(status: 'ATIVO' | 'INATIVO' | 'REMOVIDO'): void {
        this.statusFiltro = status;

        this.carregarLista(
            0,
            this.paginacao.pageSize
        );
    }

    /**
     * Prepara o formulário conforme a ação e as permissões do usuário.
     *
     * @remarks Bloqueia a edição de marcas removidas e busca os detalhes para edição ou visualização.
     */
    override carregarFormulario(id?: number): void {
        if (!this.organizacaoPronta) {
            return;
        }

        const marca = id == null
            ? undefined
            : this.lista.find(item => item.id === id);

        if (marca?.status === 'REMOVIDO' && !this.isVisualizacao) {
            return;
        }

        const permitido = id == null
            ? this.podeCriar
            : this.isVisualizacao
                ? this.podeDetalhar
                : this.podeEditar;

        if (!permitido) {
            return;
        }

        this.requisicaoDetalhe?.unsubscribe();
        this.formulario = this.campos();
        this.isLista = false;
        this.isFormulario = true;
        this.carregandoDetalhe = id != null;

        if (id == null) {
            return;
        }

        this.formulario.disable();

        this.requisicaoDetalhe = this.apiMarcas.detalhar(id)
            .pipe(
                takeUntil(this.cancelarContexto),
                takeUntilDestroyed(this.destroyRefMarcas),
                finalize(() => {
                    this.carregandoDetalhe = false;
                })
            )
            .subscribe({
                next: (dados) => {
                    this.formulario = this.campos(dados);

                    if (this.isVisualizacao) {
                        this.formulario.disable();
                    }
                },
                error: () => {
                    this.cancelar();
                    this.mensagens.error(
                        'Não foi possível consultar a marca'
                    );
                }
            });
    }

    /**
     * Valida e salva uma marca nova ou existente.
     *
     * @remarks Exibe mensagens específicas para erros de regra de negócio retornados pela API.
     */
    override salvar(): void {
        if (
            !this.organizacaoPronta ||
            !this.isFormulario ||
            !this.formulario ||
            this.isVisualizacao ||
            this.carregandoDetalhe ||
            this.salvando ||
            !this.podeSalvar
        ) {
            return;
        }

        if (this.formulario.invalid) {
            this.formulario.markAllAsTouched();
            return;
        }

        const entrada: MarcaEntrada = {
            nome: this.formulario.get('nome')!.value
        };

        const id = this.formulario.get('id')?.value;
        const operacao = id
            ? this.apiMarcas.atualizar(
                { id, ...entrada } satisfies MarcaAtualizacao
            )
            : this.apiMarcas.cadastrar(entrada);

        const versao = this.versaoContexto;
        this.salvando = true;

        operacao.pipe(
            takeUntil(this.cancelarContexto),
            takeUntilDestroyed(this.destroyRefMarcas),
            finalize(() => {
                if (versao === this.versaoContexto) {
                    this.salvando = false;
                }
            })
        ).subscribe({
            next: () => {
                this.mensagens.success('Marca salva com sucesso');
                this.cancelar();
                this.carregarLista();
            },
            error: (erro: HttpErrorResponse) => {
                const mensagem = erro.error?.mensagem;
                const regraDeNegocio =
                    erro.status === 400 &&
                    erro.error?.erro === 'REGRA_DE_NEGOCIO';

                this.mensagens.error(
                    regraDeNegocio &&
                    typeof mensagem === 'string' &&
                    mensagem.trim()
                        ? mensagem
                        : 'Não foi possível salvar a marca'
                );
            }
        });
    }

    /**
     * Solicita a remoção da marca e atualiza a lista após sucesso.
     *
     * @remarks Exige permissão de exclusão, ignora marcas removidas e preserva mensagens de regras de negócio da API.
     */
    override botaoExcluir(id: number): void {
        const marca = this.lista.find(item => item.id === id);

        if (
            !this.organizacaoPronta ||
            !this.podeExcluir ||
            !marca ||
            marca.status === 'REMOVIDO'
        ) {
            return;
        }

        this.apiMarcas.excluir(id)
            .pipe(
                takeUntil(this.cancelarContexto),
                takeUntilDestroyed(this.destroyRefMarcas)
            )
            .subscribe({
                next: () => {
                    this.mensagens.info('Marca removida com sucesso');
                    this.carregarLista();
                },
                error: (erro: HttpErrorResponse) => {
                    const mensagem = erro.error?.mensagem;
                    const regraDeNegocio =
                        erro.status === 400 &&
                        erro.error?.erro === 'REGRA_DE_NEGOCIO';

                    this.mensagens.error(
                        regraDeNegocio &&
                        typeof mensagem === 'string' &&
                        mensagem.trim()
                            ? mensagem
                            : 'Não foi possível remover a marca'
                    );
                }
            });
    }

    /**
     * Define a ação extra conforme a situação selecionada.
     *
     * @remarks Exibe ações somente com permissão de edição e oculta ações para marcas removidas.
     */
    get acoesExtras(): AcaoExtraGrid[] {
        if (!this.autorizacao.possuiPermissao(ChavePermissao.MarcaEditar)) {
            return [];
        }

        if (this.statusFiltro === 'REMOVIDO') {
            return [];
        }

        return this.statusFiltro === 'ATIVO'
            ? [{
                chave: 'inativar',
                icone: 'block',
                tooltip: 'Inativar'
            }]
            : [{
                chave: 'reativar',
                icone: 'restore',
                tooltip: 'Reativar'
            }];
    }

    /**
     * Executa a ação de inativar ou reativar a marca selecionada.
     *
     * @remarks Valida a permissão e a situação atual antes de enviar a alteração à API.
     */
    botaoAcaoExtra(evento: EventoAcaoExtraGrid): void {
        if (
            !this.organizacaoPronta ||
            !this.autorizacao.possuiPermissao(ChavePermissao.MarcaEditar)
        ) {
            return;
        }

        const marca = this.lista.find(item => item.id === evento.id);

        if (!marca) {
            return;
        }

        const inativar = evento.chave === 'inativar'
            && marca.status === 'ATIVO';
        const reativar = evento.chave === 'reativar'
            && marca.status === 'INATIVO';

        if (!inativar && !reativar) {
            return;
        }

        const operacao = inativar
            ? this.apiMarcas.inativar(evento.id)
            : this.apiMarcas.reativar(evento.id);

        operacao.pipe(
            takeUntil(this.cancelarContexto),
            takeUntilDestroyed(this.destroyRefMarcas)
        ).subscribe({
            next: () => {
                this.mensagens.success(
                    inativar
                        ? 'Marca inativada com sucesso'
                        : 'Marca reativada com sucesso'
                );
                this.carregarLista();
            },
            error: () => {
                this.mensagens.error(
                    inativar
                        ? 'Não foi possível inativar a marca'
                        : 'Não foi possível reativar a marca'
                );
            }
        });
    }

    /**
     * Cancela a operação do formulário em andamento.
     *
     * @remarks Interrompe a consulta de detalhes e limpa o indicador de carregamento antes de chamar a classe base.
     */
    override cancelar(): void {
        this.requisicaoDetalhe?.unsubscribe();
        this.carregandoDetalhe = false;
        super.cancelar();
    }

    /**
     * Cria o formulário para inclusão ou edição de uma marca.
     *
     * @remarks O nome é obrigatório, não pode conter apenas espaços e aceita até 100 caracteres.
     */
    override campos(dados?: MarcaDetalhe): FormGroup {
        const formulario: FormGroup = this.builder.group({
            nome: [
                dados?.nome ?? '',
                [
                    Validators.required,
                    Validators.pattern(/\S/),
                    Validators.maxLength(100)
                ]
            ]
        });

        if (dados) {
            formulario.addControl(
                'id',
                this.builder.control(dados.id)
            );
        }

        return formulario;
    }
}
