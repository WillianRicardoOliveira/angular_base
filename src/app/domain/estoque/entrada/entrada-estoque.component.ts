import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, Subscription } from 'rxjs';

import { ContextoOrganizacaoService } from '@/core/organizacao/services/contexto-organizacao.service';
import { EntradaEstoqueConfirmada, EntradaEstoqueService, EstabelecimentoParaEntrada, PaginaProdutosParaEntrada } from '../services/entrada-estoque.service';

@Component({
    selector: 'app-entrada-estoque',
    standalone: true,
    imports: [ReactiveFormsModule],
    templateUrl: './entrada-estoque.component.html'
})
export class EntradaEstoqueComponent {
    private readonly builder = inject(FormBuilder);
    private readonly service = inject(EntradaEstoqueService);
    private readonly destroyRef = inject(DestroyRef);
    private readonly chavesPendentes = new Map<string, string>();
    private idOrganizacao: number | null = null;
    private envio?: Subscription;
    private consultaProdutos?: Subscription;
    private filtroProdutosAplicado = '';
    private consultaEstabelecimentos?: Subscription;

    readonly formulario = this.builder.nonNullable.group({
        idEstabelecimento: this.builder.control<number | null>(null, [Validators.required, Validators.min(1), Validators.pattern(/^[0-9]+$/)]),
        idProduto: this.builder.control<number | null>(null, [Validators.required, Validators.min(1), Validators.pattern(/^[0-9]+$/)]),
        quantidade: ['', [Validators.required, Validators.pattern(/^[0-9]{1,13}(\.[0-9]{1,6})?$/), Validators.pattern(/.*[1-9].*/)]],
        referenciaOrigem: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(160)]]
    });
    estabelecimentos: EstabelecimentoParaEntrada[] = [];
    erroEstabelecimentos: string | null = null;
    carregandoEstabelecimentos = false;
    paginaProdutos: PaginaProdutosParaEntrada | null = null;
    erroBuscaProdutos: string | null = null;
    carregandoProdutos = false;
    salvando = false;
    confirmacao: EntradaEstoqueConfirmada | null = null;
    erro: string | null = null;

    get organizacaoPronta(): boolean {
        return this.idOrganizacao !== null;
    }

    constructor() {
        this.formulario.controls.idEstabelecimento.valueChanges
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                this.filtroProdutosAplicado = '';
                this.limparSelecaoProduto();
            });
        inject(ContextoOrganizacaoService).retornarOrganizacaoProntaObservable()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(organizacao => {
                const id = organizacao?.id ?? null;
                if (id === this.idOrganizacao) { return; }
                this.envio?.unsubscribe();
                this.consultaEstabelecimentos?.unsubscribe();
                this.estabelecimentos = [];
                this.erroEstabelecimentos = null;
                this.idOrganizacao = id;
                this.limparSelecaoProduto();
                this.formulario.reset();
                this.confirmacao = null;
                this.erro = null;
                if (id !== null) { this.carregarEstabelecimentos(); }
            });
    }

    private carregarEstabelecimentos(): void {
        this.carregandoEstabelecimentos = true;
        this.consultaEstabelecimentos = this.service.listarEstabelecimentos()
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => { this.carregandoEstabelecimentos = false; })
            ).subscribe({
                next: estabelecimentos => { this.estabelecimentos = estabelecimentos; },
                error: () => { this.erroEstabelecimentos = 'Não foi possível carregar os estabelecimentos.'; }
            });
    }

    pesquisarProdutos(filtro = '', pagina?: number): void {
        const idEstabelecimento = this.formulario.controls.idEstabelecimento.value;
        if (!this.organizacaoPronta || idEstabelecimento === null
            || this.formulario.controls.idEstabelecimento.invalid || this.salvando) { return; }

        this.limparSelecaoProduto();
        this.carregandoProdutos = true;
        if (pagina === undefined) { this.filtroProdutosAplicado = filtro.trim(); }
        this.consultaProdutos = this.service.pesquisarProdutos(idEstabelecimento, this.filtroProdutosAplicado, pagina ?? 0)
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => { this.carregandoProdutos = false; })
            ).subscribe({
                next: resultado => { this.paginaProdutos = resultado; },
                error: () => { this.erroBuscaProdutos = 'Não foi possível buscar os produtos.'; }
            });
    }

    private limparSelecaoProduto(): void {
        this.consultaProdutos?.unsubscribe();
        this.paginaProdutos = null;
        this.erroBuscaProdutos = null;
        this.formulario.controls.idProduto.reset();
    }

    registrar(): void {
        if (!this.organizacaoPronta || this.salvando) { return; }
        if (this.formulario.invalid) {
            this.formulario.markAllAsTouched();
            return;
        }

        const { idEstabelecimento, idProduto, quantidade, referenciaOrigem } = this.formulario.getRawValue();
        if (idEstabelecimento === null || idProduto === null) { return; }

        const referencia = referenciaOrigem.trim();
        const [parteInteira, parteDecimal = ''] = quantidade.split('.');
        const inteira = parteInteira.replace(/^0+(?=\d)/, '');
        const decimal = parteDecimal.replace(/0+$/, '');
        const quantidadeParaReenvio = decimal ? `${inteira}.${decimal}` : inteira;
        const entrada = JSON.stringify([
            this.idOrganizacao, idEstabelecimento, idProduto, quantidadeParaReenvio, referencia
        ]);
        const chaveIdempotencia = this.chavesPendentes.get(entrada) ?? crypto.randomUUID();
        this.chavesPendentes.set(entrada, chaveIdempotencia);
        this.confirmacao = null;
        this.erro = null;
        this.salvando = true;

        this.envio = this.service.registrar({
            idEstabelecimento, idProduto, quantidade, referenciaOrigem: referencia, chaveIdempotencia
        }).pipe(
            takeUntilDestroyed(this.destroyRef),
            finalize(() => { this.salvando = false; })
        ).subscribe({
            next: confirmacao => {
                this.chavesPendentes.delete(entrada);
                this.confirmacao = confirmacao;
                this.formulario.reset();
            },
            error: (falha: unknown) => {
                const rejeicaoConfirmada = falha instanceof HttpErrorResponse
                    && falha.status >= 400 && falha.status < 500 && falha.status !== 408;
                this.erro = rejeicaoConfirmada
                    ? 'A entrada foi rejeitada. Confira os dados e sua permissão de registro.'
                    : 'O resultado da entrada é incerto. Reenvie os mesmos dados nesta tela para evitar duplicidade.';
            }
        });
    }
}
