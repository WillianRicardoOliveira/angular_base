import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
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
    private filtrosHistoricoAplicados = { referencia: '', dataInicial: '', dataFinal: '' };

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
    readonly filtroDataInicial = this.builder.nonNullable.control('');
    readonly filtroDataFinal = this.builder.nonNullable.control('');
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
        let destinoInicial = this.lerDestinoInicial();
        this.formulario.controls.idProduto.valueChanges
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                this.filtroReferencia.reset();
                this.filtroDataInicial.reset();
                this.filtroDataFinal.reset();
                this.filtrosHistoricoAplicados = { referencia: '', dataInicial: '', dataFinal: '' };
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
                if (this.organizacaoPronta) {
                    const destino = destinoInicial;
                    destinoInicial = null;
                    this.carregarEstabelecimentos(destino && destino.idOrganizacao === this.idOrganizacao
                        ? { idEstabelecimento: destino.idEstabelecimento, idProduto: destino.idProduto }
                        : null);
                }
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

    get periodoInvalido(): boolean {
        const inicio = this.filtroDataInicial.value;
        const fim = this.filtroDataFinal.value;
        return !!inicio && !!fim && inicio > fim;
    }

    filtrarHistorico(): void {
        if (this.filtroReferencia.invalid || this.periodoInvalido || this.estornando) { return; }
        this.filtrosHistoricoAplicados = {
            referencia: this.filtroReferencia.value.trim(),
            dataInicial: this.filtroDataInicial.value,
            dataFinal: this.filtroDataFinal.value
        };
        this.carregarHistorico(0);
    }

    carregarHistorico(pagina: number): void {
        const { idEstabelecimento, idProduto } = this.formulario.getRawValue();
        if (!this.organizacaoPronta || idEstabelecimento === null || idProduto === null || pagina < 0) { return; }

        this.limparHistorico();
        this.carregandoHistorico = true;
        const { referencia, dataInicial, dataFinal } = this.filtrosHistoricoAplicados;
        const filtros: [size?: number, referencia?: string, dataInicial?: string, dataFinal?: string] = [];
        if (dataInicial || dataFinal) {
            filtros.push(undefined, referencia, dataInicial, dataFinal);
        } else if (referencia) {
            filtros.push(undefined, referencia);
        }
        this.consultaHistorico = this.service.consultarHistorico(idEstabelecimento, idProduto, pagina, ...filtros)
            .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => { this.carregandoHistorico = false; }))
            .subscribe({
                next: historico => { this.historico = historico; },
                error: () => { this.erroHistorico = 'Não foi possível consultar o histórico.'; }
            });
    }

    exportarHistoricoCsv(): void {
        const pagina = this.historico;
        if (!pagina?.content.length) { return; }

        const cabecalho = [
            'Movimento', 'Tipo', 'Quantidade', 'Registro', 'Referência de origem',
            'Entrada original', 'Motivo do estorno', 'Entrada estornada'
        ];
        const linhas = pagina.content.map(movimento => [
            movimento.id,
            movimento.tipo === 'ENTRADA' ? 'Entrada' : 'Estorno',
            movimento.quantidade,
            movimento.registradoEm,
            movimento.referenciaOrigem,
            movimento.idMovimentoOriginal,
            movimento.motivoEstorno,
            movimento.tipo === 'ENTRADA' ? (movimento.entradaEstornada ? 'Sim' : 'Não') : null
        ]);
        const csv = [cabecalho, ...linhas]
            .map(linha => linha.map(valor => this.celulaCsv(valor)).join(';'))
            .join('\r\n');

        const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `historico-estoque-pagina-${pagina.page + 1}.csv`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 0);
    }

    private celulaCsv(valor: string | number | null): string {
        const texto = String(valor ?? '');
        const protegido = /^[\t\r\n]|^\s*[=+\-@＝＋－＠]/u.test(texto) ? `'${texto}` : texto;
        return `"${protegido.replace(/"/g, '""')}"`;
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

    private lerDestinoInicial(): { idOrganizacao: number; idEstabelecimento: number; idProduto: number } | null {
        const parametros = inject(ActivatedRoute).snapshot.queryParamMap;
        const idOrganizacao = Number(parametros.get('idOrganizacao'));
        const idEstabelecimento = Number(parametros.get('idEstabelecimento'));
        const idProduto = Number(parametros.get('idProduto'));
        if (!Number.isSafeInteger(idOrganizacao) || idOrganizacao <= 0
            || !Number.isSafeInteger(idEstabelecimento) || idEstabelecimento <= 0
            || !Number.isSafeInteger(idProduto) || idProduto <= 0) {
            return null;
        }
        return { idOrganizacao, idEstabelecimento, idProduto };
    }

    private selecionarDestinoInicial(destino: { idEstabelecimento: number; idProduto: number }): void {
        const { idEstabelecimento, idProduto } = destino;
        if (this.formulario.controls.idEstabelecimento.value !== null) { return; }
        if (!this.estabelecimentos.some(estabelecimento => estabelecimento.id === idEstabelecimento)) {
            this.erroSaldo = 'O estabelecimento sugerido não está disponível para consulta.';
            return;
        }

        this.carregandoSaldo = true;
        this.consultaSaldo = this.service.consultarSaldo(idEstabelecimento, idProduto)
            .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => { this.carregandoSaldo = false; }))
            .subscribe({
                next: saldo => {
                    this.formulario.setValue(destino, { emitEvent: false });
                    this.saldo = saldo;
                    this.carregarHistorico(0);
                },
                error: () => { this.erroSaldo = 'Não foi possível abrir o saldo sugerido. Selecione o produto para consultar.'; }
            });
    }

    private carregarEstabelecimentos(destinoInicial: { idEstabelecimento: number; idProduto: number } | null): void {
        this.carregandoEstabelecimentos = true;
        this.consultaEstabelecimentos = this.service.listarEstabelecimentos()
            .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => { this.carregandoEstabelecimentos = false; }))
            .subscribe({
                next: estabelecimentos => {
                    this.estabelecimentos = estabelecimentos;
                    if (destinoInicial) { this.selecionarDestinoInicial(destinoInicial); }
                },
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
