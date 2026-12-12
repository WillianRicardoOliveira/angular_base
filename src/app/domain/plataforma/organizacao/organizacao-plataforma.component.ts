import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

import { ChavePermissao } from '@/core/autorizacao/models/chave-permissao';
import { AutorizacaoService } from '@/core/autorizacao/services/autorizacao.service';

import {Component, DestroyRef, OnInit, inject} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ToastrService} from 'ngx-toastr';
import type {Subscription} from 'rxjs';

import {ItemBreadcrumbPagina} from '@components/cabecalho-pagina/cabecalho-pagina.component';

import {
    OrganizacaoPlataformaService,
    TenantResumo
} from './services/organizacao-plataforma.service';

@Component({
    selector: 'app-organizacao-plataforma',
    templateUrl: './organizacao-plataforma.component.html',
    styleUrls: ['./organizacao-plataforma.component.scss'],
    standalone: false
})
export class OrganizacaoPlataformaComponent implements OnInit {
    private readonly service = inject(OrganizacaoPlataformaService);
    private readonly toastr = inject(ToastrService);
    private readonly destroyRef = inject(DestroyRef);
    private consultaClientes?: Subscription;
    private readonly autorizacao = inject(AutorizacaoService);
    private readonly chavesCadastro = new Map<string, string>();

    readonly pagina = 'Organizacoes';
    readonly descricao = 'Administre as organizacoes cadastradas na plataforma';
    readonly breadcrumb: ItemBreadcrumbPagina[] = [{titulo: 'Plataforma'}];
    readonly colunasClientes = ['ID', 'Subdomínio', 'Estado', 'Acesso'];
    readonly camposClientes = ['id', 'subdominio', 'estadoCicloVida', 'acesso'];
    linhasClientes: Array<Pick<TenantResumo, 'id' | 'subdominio' | 'estadoCicloVida'> & {acesso: string}> = [];

    get isLista(): boolean {
        return !this.cadastroAberto;
    }

    get paginacaoClientes(): {pageIndex: number; pageSize: number} {
        return {pageIndex: this.paginaTenants, pageSize: this.tamanhoPaginaTenants};
    }

    pesquisarClientes(filtro: string): void {
        this.filtroTenants = filtro;
        this.carregarTenants(0);
    }

    tenants: TenantResumo[] = [];
    totalTenants = 0;
    paginaTenants = 0;
    tamanhoPaginaTenants = 10;
    filtroTenants = '';

    readonly subdominioCadastro = new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.pattern(/^(?!xn--)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i)]
    });
    cadastroAberto = false;
    cadastrando = false;
    erroCadastro: string | null = null;

    get podeCadastrar(): boolean {
        return this.autorizacao.possuiPermissao(ChavePermissao.PlataformaTenantProvisionar);
    }

    abrirCadastro(): void {
        if (!this.podeCadastrar || this.cadastrando) { return; }
        this.erroCadastro = null;
        this.cadastroAberto = true;
    }

    cancelarCadastro(): void {
        if (this.cadastrando) { return; }
        this.cadastroAberto = false;
        this.subdominioCadastro.reset();
        this.erroCadastro = null;
    }

    confirmarCadastro(): void {
        if (!this.cadastroAberto || !this.podeCadastrar || this.cadastrando) { return; }
        if (this.subdominioCadastro.invalid) {
            this.subdominioCadastro.markAsTouched();
            return;
        }

        const subdominio = this.subdominioCadastro.value.toLowerCase();
        const chaveIdempotencia = this.chavesCadastro.get(subdominio) ?? crypto.randomUUID();
        this.chavesCadastro.set(subdominio, chaveIdempotencia);
        this.erroCadastro = null;
        this.cadastrando = true;

        this.service.cadastrarTenant({ subdominio, chaveIdempotencia }).pipe(
            takeUntilDestroyed(this.destroyRef),
            finalize(() => { this.cadastrando = false; })
        ).subscribe({
            next: () => {
                this.chavesCadastro.delete(subdominio);
                this.cadastroAberto = false;
                this.subdominioCadastro.reset();
                this.filtroTenants = '';
                this.carregarTenants(0);
                this.toastr.success('Cliente cadastrado com acesso bloqueado.');
            },
            error: (falha: unknown) => {
                this.erroCadastro = falha instanceof HttpErrorResponse && falha.status === 409
                    ? 'O cadastro entrou em conflito com um registro existente.'
                    : 'Nao foi possivel confirmar o cadastro. Para tentar novamente, use o mesmo subdominio nesta tela.';
            }
        });
    }

    ngOnInit(): void {
        this.carregarTenants();
    }

    carregarTenants(page = this.paginaTenants, size = this.tamanhoPaginaTenants): void {
        this.consultaClientes?.unsubscribe();

        this.consultaClientes = this.service.listarTenants(page, size, this.filtroTenants)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: ({content, totalElements}) => {
                    this.tenants = content;
                    this.linhasClientes = content.map(({id, subdominio, estadoCicloVida, acessoHabilitado}) => ({
                        id, subdominio, estadoCicloVida,
                        acesso: acessoHabilitado ? 'Habilitado' : 'Bloqueado'
                    }));
                    this.totalTenants = totalElements;
                    this.paginaTenants = page;
                    this.tamanhoPaginaTenants = size;
                },
                error: () => {
                    this.toastr.error('Nao foi possivel carregar os clientes');
                }
            });
    }
}
