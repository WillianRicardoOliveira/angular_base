import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup, Validators } from '@angular/forms';
import { Subject, Subscription, finalize, takeUntil } from 'rxjs';
import { ToastrService } from 'ngx-toastr';

import { Base } from '@components/grid/base/base';
import { BaseService } from '@services/base/base.service';
import { ChavePermissao } from '@/core/autorizacao/models/chave-permissao';
import { AutorizacaoService } from '@/core/autorizacao/services/autorizacao.service';
import { ContextoOrganizacaoService } from '@/core/organizacao/services/contexto-organizacao.service';
import { ProdutoDetalhe, ProdutoEntrada, ProdutoAtualizacao, UnidadeMedida } from './models/cadastro-produto.model';

@Component({
    selector: 'app-cadastro-produto',
    templateUrl: './cadastro-produto.component.html',
    styleUrls: ['./cadastro-produto.component.scss'],
    standalone: false
})
export class CadastroProdutoComponent extends Base {
    private readonly apiProdutos = inject(BaseService);
    private readonly mensagens = inject(ToastrService);
    private readonly autorizacao = inject(AutorizacaoService);
    private readonly contexto = inject(ContextoOrganizacaoService);
    private readonly destroyRefProdutos = inject(DestroyRef);
    private readonly cancelarContexto = new Subject<void>();
    private requisicaoLista?: Subscription;
    private requisicaoDetalhe?: Subscription;
    private requisicaoUnidades?: Subscription;
    private organizacaoPronta = false;
    private filtroAtual = '';
    private versaoContexto = 0;

    protected override minimoCaracteresPesquisa = 1;
    pagina = 'Produtos';
    descricao = 'Gerencie o cadastro de produtos';
    breadcrumb = [{ titulo: 'Cadastros' }];
    override endPoint = 'cadastro/produto';
    coluna = ['Nome', 'Descrição', 'Status'];
    camposGrid = ['codigo', 'nome', 'descricao', 'status'];
    paginacao = { pageIndex: 0, pageSize: 10 };
    codigoConsulta: string | null = null;
    estocavel: boolean | null = null;
    salvando = false;
    carregandoDetalhe = false;
    unidadesMedida: UnidadeMedida[] = [];
    unidadeMedidaConsulta: UnidadeMedida | null = null;

    get podeCriar(): boolean { return this.autorizacao.possuiPermissao(ChavePermissao.ProdutoCriar); }
    get podeEditar(): boolean {
        return this.autorizacao.possuiPermissao(ChavePermissao.ProdutoEditar) && this.podeDetalhar;
    }
    get podeExcluir(): boolean { return this.autorizacao.possuiPermissao(ChavePermissao.ProdutoExcluir); }
    get podeDetalhar(): boolean { return this.autorizacao.possuiPermissao(ChavePermissao.ProdutoDetalhar); }
    get podeSalvar(): boolean { return this.formulario?.get('id')?.value ? this.podeEditar : this.podeCriar; }
    get filtroPesquisa(): string { return this.filtroAtual; }

    override ngOnInit(): void {
        this.totalRegistros = 0;
        this.contexto.retornarOrganizacaoProntaObservable()
            .pipe(takeUntilDestroyed(this.destroyRefProdutos))
            .subscribe((organizacao) => {
                this.versaoContexto++;
                this.cancelarContexto.next();
                this.organizacaoPronta = !!organizacao;
                this.cancelar();
                this.lista = [];
                this.totalRegistros = 0;
                this.filtroAtual = '';
                this.paginacao = { ...this.paginacao, pageIndex: 0 };
                this.salvando = false;
                if (this.organizacaoPronta) { this.carregarLista(); }
            });
    }

    override campos(dados?: ProdutoDetalhe): FormGroup {
        this.codigoConsulta = dados?.codigo ?? null;
        this.estocavel = dados?.estocavel ?? null;
        this.unidadeMedidaConsulta = dados ? {
            id: dados.unidadeMedida,
            codigo: dados.codigoUnidadeMedida,
            descricao: dados.descricaoUnidadeMedida
        } : null;
        const formulario: FormGroup = this.builder.group({
            nome: [dados?.nome ?? '', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
            descricao: [dados?.descricao ?? '', Validators.maxLength(250)],
            unidadeMedida: [dados?.unidadeMedida ?? null, Validators.required]
        });
        if (dados) { formulario.addControl('id', this.builder.control(dados.id)); }
        return formulario;
    }

    override carregarLista(page = this.paginacao.pageIndex, size = this.paginacao.pageSize, sort?: string, filtro = this.filtroAtual): void {
        if (!this.organizacaoPronta) { return; }
        this.filtroAtual = filtro;
        this.requisicaoLista?.unsubscribe();
        this.paginacao = { pageIndex: page, pageSize: size };
        this.lista = [];
        this.requisicaoLista = this.apiProdutos.listar(
            this.endPoint, page, size, sort, filtro, undefined, this.minimoCaracteresPesquisa
        ).pipe(takeUntil(this.cancelarContexto), takeUntilDestroyed(this.destroyRefProdutos))
            .subscribe({
                next: (resultado: any) => {
                    this.totalRegistros = resultado.totalElements;
                    const ultimaPagina = Math.max(0, Math.ceil(this.totalRegistros / size) - 1);
                    if (page > ultimaPagina) {
                        this.carregarLista(ultimaPagina, size, sort, filtro);
                        return;
                    }
                    this.lista = resultado.content;
                },
                error: () => {
                    this.totalRegistros = 0;
                    this.paginacao = { pageIndex: 0, pageSize: size };
                    this.mensagens.error('Não foi possível carregar os produtos');
                }
            });
    }

    override pesquisar(filtro: string): void {
        this.carregarLista(0, this.paginacao.pageSize, undefined, filtro);
    }

    override carregarFormulario(id?: number): void {
        if (!this.organizacaoPronta || (id == null ? !this.podeCriar : !(this.isVisualizacao ? this.podeDetalhar : this.podeEditar))) { return; }
        this.requisicaoDetalhe?.unsubscribe();
        this.formulario = this.campos();
        this.isLista = false;
        this.isFormulario = true;
        this.carregandoDetalhe = id != null;
        if (!this.isVisualizacao) {
            this.carregarUnidadesMedida(id == null);
        }
        if (id == null) { return; }
        this.formulario.disable();
        const versao = this.versaoContexto;
        this.requisicaoDetalhe = this.apiProdutos.detalhar(this.endPoint, id)
            .pipe(
                takeUntil(this.cancelarContexto), takeUntilDestroyed(this.destroyRefProdutos),
                finalize(() => { if (versao === this.versaoContexto) { this.carregandoDetalhe = false; } })
            ).subscribe({
                next: (dados: ProdutoDetalhe) => {
                    this.formulario = this.campos(dados);
                    if (this.isVisualizacao) { this.formulario.disable(); }
                },
                error: () => { this.cancelar(); this.mensagens.error('Não foi possível consultar o produto'); }
            });
    }

    /** Consulta as unidades disponíveis na organização atual. */
    private carregarUnidadesMedida(novoProduto: boolean): void {
        this.requisicaoUnidades?.unsubscribe();
        this.unidadesMedida = [];

        this.requisicaoUnidades = this.apiProdutos
            .listar('cadastro/unidade-medida')
            .pipe(
                takeUntil(this.cancelarContexto),
                takeUntilDestroyed(this.destroyRefProdutos)
            )
            .subscribe({
                next: (unidades: UnidadeMedida[]) => {
                    this.unidadesMedida = unidades;

                    if (novoProduto) {
                        const unidadePadrao = unidades.find(unidade => unidade.codigo === 'UN');
                        const controle = this.formulario.get('unidadeMedida');

                        if (controle?.value == null && unidadePadrao) {
                            controle.setValue(unidadePadrao.id);
                        }
                    }
                },
                error: () => {
                    this.mensagens.error(
                        'Não foi possível carregar as Unidades de Medida'
                    );
                }
            });
    }

    override salvar(): void {
        if (!this.organizacaoPronta || this.isVisualizacao || this.carregandoDetalhe || this.salvando || !this.podeSalvar) { return; }
        if (this.formulario.invalid) { this.formulario.markAllAsTouched(); return; }
        const entrada: ProdutoEntrada = {
            nome: this.formulario.get('nome')!.value,
            descricao: this.formulario.get('descricao')!.value || null,
            unidadeMedida: this.formulario.get('unidadeMedida')!.value
        };
        const id = this.formulario.get('id')?.value;
        const operacao = id
            ? this.apiProdutos.atualizar(this.endPoint, { id, ...entrada } satisfies ProdutoAtualizacao)
            : this.apiProdutos.cadastrar(this.endPoint, entrada);
        const versao = this.versaoContexto;
        this.salvando = true;
        operacao.pipe(
            takeUntil(this.cancelarContexto), takeUntilDestroyed(this.destroyRefProdutos),
            finalize(() => { if (versao === this.versaoContexto) { this.salvando = false; } })
        ).subscribe({
            next: (produto: ProdutoDetalhe) => {
                this.mensagens.success(`Produto ${produto.codigo} salvo com sucesso`);
                this.cancelar();
                this.carregarLista();
            },
            error: () => this.mensagens.error('Não foi possível salvar o produto')
        });
    }

    habilitarEstoque(): void {
        const id = this.formulario?.get('id')?.value;
        if (!this.organizacaoPronta || !this.isFormulario || this.isVisualizacao || !this.podeEditar
            || this.carregandoDetalhe || this.salvando || this.estocavel !== false || id == null) { return; }

        const formulario = this.formulario;
        const versao = this.versaoContexto;
        this.salvando = true;
        this.apiProdutos.atualizar(`${this.endPoint}/${id}/estoque/habilitacao`, null)
            .pipe(
                takeUntil(this.cancelarContexto), takeUntilDestroyed(this.destroyRefProdutos),
                finalize(() => { if (versao === this.versaoContexto) { this.salvando = false; } })
            ).subscribe({
                next: () => {
                    if (this.isFormulario && this.formulario === formulario) { this.estocavel = true; }
                    this.mensagens.success('Estoque habilitado para o produto');
                },
                error: () => this.mensagens.error('Não foi possível habilitar o estoque do produto')
            });
    }

    override botaoExcluir(id: number): void {
        if (!this.organizacaoPronta || !this.podeExcluir || !this.lista.some(produto => produto.id === id)) { return; }
        this.apiProdutos.excluir(this.endPoint, id)
            .pipe(takeUntil(this.cancelarContexto), takeUntilDestroyed(this.destroyRefProdutos))
            .subscribe({
                next: () => { this.mensagens.info('Removido com sucesso'); this.carregarLista(); },
                error: () => this.mensagens.error('Não foi possível remover o produto')
            });
    }

    override cancelar(): void {
        this.requisicaoDetalhe?.unsubscribe();
        this.requisicaoUnidades?.unsubscribe();
        this.unidadesMedida = [];
        this.carregandoDetalhe = false;
        this.codigoConsulta = null;
        this.estocavel = null;
        this.unidadeMedidaConsulta = null;
        super.cancelar();
    }
}
