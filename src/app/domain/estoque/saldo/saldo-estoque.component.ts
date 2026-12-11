import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { distinctUntilChanged, finalize, Subscription } from 'rxjs';

import { ChavePermissao } from '@/core/autorizacao/models/chave-permissao';
import { AutorizacaoService } from '@/core/autorizacao/services/autorizacao.service';
import { ContextoOrganizacaoService } from '@/core/organizacao/services/contexto-organizacao.service';
import { ConsultaEstoqueService, PaginaMovimentosEstoque, SaldoEstoque } from '../services/consulta-estoque.service';
import { EntradaEstoqueService } from '../services/entrada-estoque.service';
import type { EstabelecimentoParaEntrada, PaginaProdutosParaEntrada } from '../services/entrada-estoque.service';

@Component({
    selector: 'app-saldo-estoque',
    standalone: true,
    imports: [ReactiveFormsModule],
    templateUrl: './saldo-estoque.component.html'
})
export class SaldoEstoqueComponent {
    private readonly builder = inject(FormBuilder);
    private readonly contexto = inject(ContextoOrganizacaoService);
    private readonly service = inject(ConsultaEstoqueService);
    private readonly destroyRef = inject(DestroyRef);
    private readonly entradas = inject(EntradaEstoqueService);
    private readonly autorizacao = inject(AutorizacaoService);
    private readonly chavesEstorno = new Map<string, string>();
    private envioEstorno?: Subscription;
    private idOrganizacao: number | null = null;
    private consultaEstabelecimentos?: Subscription;
    private consultaProdutos?: Subscription;
    private filtroProdutosAplicado = '';
    private consultaSaldo?: Subscription;
    private consultaHistorico?: Subscription;
    private referenciaHistoricoAplicada = '';

    readonly formulario = this.builder.group({
        idEstabelecimento: this.builder.control<number | null>(null, Validators.required),
        idProduto: this.builder.control<number | null>(null, Validators.required)
    });

    readonly motivoEstorno = this.builder.nonNullable.control('', [
        Validators.required, Validators.pattern(/\S/), Validators.maxLength(250)
    ]);
    entradaParaEstorno: number | null = null;
    estornando = false;
    erroEstorno: string | null = null;

    estabelecimentos: EstabelecimentoParaEntrada[] = [];
    paginaProdutos: PaginaProdutosParaEntrada | null = null;
    saldo: SaldoEstoque | null = null;
    readonly filtroReferencia = this.builder.nonNullable.control('', Validators.maxLength(160));
    historico: PaginaMovimentosEstoque | null = null;
    erroHistorico: string | null = null;
    carregandoHistorico = false;
    erroEstabelecimentos: string | null = null;
    erroProdutos: string | null = null;
    erroSaldo: string | null = null;
    carregandoEstabelecimentos = false;
    carregandoProdutos = false;
    carregandoSaldo = false;

    get organizacaoPronta(): boolean {
        return this.idOrganizacao !== null;
    }

    constructor() {
        this.formulario.controls.idProduto.valueChanges
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                this.filtroReferencia.reset();
                this.referenciaHistoricoAplicada = '';
                this.limparEstorno();
                this.limparSaldo();
            });

        this.formulario.controls.idEstabelecimento.valueChanges
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                this.filtroProdutosAplicado = '';
                this.limparProdutos();
            });

        this.contexto.retornarOrganizacaoProntaObservable()
            .pipe(takeUntilDestroyed(this.destroyRef), distinctUntilChanged((a, b) => a?.id === b?.id))
            .subscribe(organizacao => {
                this.consultaEstabelecimentos?.unsubscribe();
                this.idOrganizacao = organizacao?.id ?? null;
                this.estabelecimentos = [];
                this.erroEstabelecimentos = null;
                this.formulario.reset();
                if (this.organizacaoPronta) { this.carregarEstabelecimentos(); }
            });
    }

    pesquisarProdutos(filtro = '', pagina?: number): void {
        const idEstabelecimento = this.formulario.controls.idEstabelecimento.value;
        if (!this.organizacaoPronta || idEstabelecimento === null) { return; }

        this.limparProdutos();
        this.carregandoProdutos = true;
        if (pagina === undefined) { this.filtroProdutosAplicado = filtro.trim(); }
        this.consultaProdutos = this.service.pesquisarProdutos(idEstabelecimento, this.filtroProdutosAplicado, pagina ?? 0)
            .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => { this.carregandoProdutos = false; }))
            .subscribe({
                next: resultado => { this.paginaProdutos = resultado; },
                error: () => { this.erroProdutos = 'Não foi possível buscar os produtos.'; }
            });
    }

    consultar(): void {
        const { idEstabelecimento, idProduto } = this.formulario.getRawValue();
        if (!this.organizacaoPronta || idEstabelecimento === null || idProduto === null || this.carregandoSaldo) {
            return;
        }

        this.limparSaldo();
        this.carregandoSaldo = true;
        this.consultaSaldo = this.service.consultarSaldo(idEstabelecimento, idProduto)
            .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => { this.carregandoSaldo = false; }))
            .subscribe({
                next: saldo => { this.saldo = saldo; },
                error: () => { this.erroSaldo = 'Não foi possível consultar o saldo.'; }
            });
        this.carregarHistorico(0);
    }

    filtrarHistorico(): void {
        if (this.filtroReferencia.invalid || this.estornando) { return; }
        this.referenciaHistoricoAplicada = this.filtroReferencia.value.trim();
        this.carregarHistorico(0);
    }

    carregarHistorico(pagina: number): void {
        const { idEstabelecimento, idProduto } = this.formulario.getRawValue();
        if (!this.organizacaoPronta || idEstabelecimento === null || idProduto === null || pagina < 0) { return; }

        this.limparHistorico();
        this.carregandoHistorico = true;
        const consulta = this.referenciaHistoricoAplicada
            ? this.service.consultarHistorico(idEstabelecimento, idProduto, pagina, undefined, this.referenciaHistoricoAplicada)
            : this.service.consultarHistorico(idEstabelecimento, idProduto, pagina);
        this.consultaHistorico = consulta
            .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => { this.carregandoHistorico = false; }))
            .subscribe({
                next: historico => { this.historico = historico; },
                error: () => { this.erroHistorico = 'Não foi possível consultar o histórico.'; }
            });
    }

    get podeEstornar(): boolean {
        return this.autorizacao.possuiPermissao(ChavePermissao.EstoqueEntradaEstornar);
    }

    iniciarEstorno(idEntrada: number): void {
        if (!this.podeEstornar || this.estornando || !this.organizacaoPronta
            || !this.historico?.content.some(movimento =>
                movimento.id === idEntrada && movimento.tipo === 'ENTRADA' && !movimento.entradaEstornada)) {
            return;
        }

        this.limparEstorno();
        this.entradaParaEstorno = idEntrada;
    }

    cancelarEstorno(): void {
        if (!this.estornando) { this.limparEstorno(); }
    }

    confirmarEstorno(): void {
        const idEntrada = this.entradaParaEstorno;
        if (!this.podeEstornar || idEntrada === null || !this.organizacaoPronta || this.estornando) { return; }
        if (this.motivoEstorno.invalid) {
            this.motivoEstorno.markAsTouched();
            return;
        }

        const motivo = this.motivoEstorno.value.trim();
        const operacao = JSON.stringify([this.idOrganizacao, idEntrada, motivo]);
        const chaveIdempotencia = this.chavesEstorno.get(operacao) ?? crypto.randomUUID();
        this.chavesEstorno.set(operacao, chaveIdempotencia);
        this.erroEstorno = null;
        this.estornando = true;

        this.envioEstorno = this.entradas.estornar(idEntrada, { motivo, chaveIdempotencia })
            .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => { this.estornando = false; }))
            .subscribe({
                next: () => {
                    this.chavesEstorno.delete(operacao);
                    this.limparEstorno();
                    this.limparSaldo();
                    this.consultar();
                },
                error: (falha: unknown) => {
                    const rejeicaoConfirmada = falha instanceof HttpErrorResponse
                        && falha.status >= 400 && falha.status < 500 && falha.status !== 408;
                    this.erroEstorno = rejeicaoConfirmada
                        ? 'O estorno foi rejeitado. Confira a entrada, o motivo e sua permissão de estorno.'
                        : 'O resultado do estorno é incerto. Reenvie o mesmo motivo nesta tela para reutilizar a solicitação.';
                }
            });
    }

    private limparEstorno(): void {
        this.envioEstorno?.unsubscribe();
        this.entradaParaEstorno = null;
        this.erroEstorno = null;
        this.motivoEstorno.reset();
    }

    private limparHistorico(): void {
        this.consultaHistorico?.unsubscribe();
        this.historico = null;
        this.erroHistorico = null;
    }

    private carregarEstabelecimentos(): void {
        this.carregandoEstabelecimentos = true;
        this.consultaEstabelecimentos = this.service.listarEstabelecimentos()
            .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => { this.carregandoEstabelecimentos = false; }))
            .subscribe({
                next: estabelecimentos => { this.estabelecimentos = estabelecimentos; },
                error: () => { this.erroEstabelecimentos = 'Não foi possível carregar os estabelecimentos.'; }
            });
    }

    private limparProdutos(): void {
        this.consultaProdutos?.unsubscribe();
        this.paginaProdutos = null;
        this.erroProdutos = null;
        this.formulario.controls.idProduto.reset();
    }

    private limparSaldo(): void {
        this.consultaSaldo?.unsubscribe();
        this.saldo = null;
        this.erroSaldo = null;
        this.limparHistorico();
    }
}
