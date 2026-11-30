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
} from './models/cadastro-marca.model';
import { MarcaService } from './services/marca.service';

@Component({
    selector: 'app-cadastro-marca',
    templateUrl: './cadastro-marca.component.html',
    styleUrls: ['./cadastro-marca.component.scss'],
    standalone: false
})
export class CadastroMarcaComponent extends Base {
    private readonly autorizacao = inject(AutorizacaoService);
    private readonly apiMarcas = inject(MarcaService);
    private readonly mensagens = inject(ToastrService);
    private readonly contexto = inject(ContextoOrganizacaoService);
    private readonly destroyRefMarcas = inject(DestroyRef);
    private readonly cancelarContexto = new Subject<void>();

    private requisicaoLista?: Subscription;
    private requisicaoDetalhe?: Subscription;
    carregandoDetalhe = false;
    private organizacaoPronta = false;
    salvando = false;
    private versaoContexto = 0;

    pagina = 'Marcas';
    descricao = 'Gerencie o cadastro de marcas';
    breadcrumb = [{ titulo: 'Cadastros' }];
    override endPoint = 'cadastro/marca';

    coluna = ['Nome', 'Status'];
    camposGrid = ['id', 'nome', 'status'];

    paginacao = {
        pageIndex: 0,
        pageSize: 10
    };

    statusFiltro: 'ATIVO' | 'INATIVO' = 'ATIVO';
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

    get podeSalvar(): boolean {
        return this.formulario?.get('id')?.value
            ? this.podeEditar
            : this.podeCriar;
    }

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

    override pesquisar(filtro: string): void {
        this.carregarLista(
            0,
            this.paginacao.pageSize,
            undefined,
            filtro
        );
    }

    alterarSituacao(status: 'ATIVO' | 'INATIVO'): void {
        this.statusFiltro = status;

        this.carregarLista(
            0,
            this.paginacao.pageSize
        );
    }

    override carregarFormulario(id?: number): void {
        if (!this.organizacaoPronta) {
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

    override botaoExcluir(id: number): void {
        if (
            !this.organizacaoPronta ||
            !this.podeExcluir ||
            !this.lista.some(marca => marca.id === id)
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
                error: () => {
                    this.mensagens.error(
                        'Não foi possível remover a marca'
                    );
                }
            });
    }

    get acoesExtras(): AcaoExtraGrid[] {
        if (!this.autorizacao.possuiPermissao(ChavePermissao.MarcaEditar)) {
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

    override cancelar(): void {
        this.requisicaoDetalhe?.unsubscribe();
        this.carregandoDetalhe = false;
        super.cancelar();
    }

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
