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

    readonly pagina = 'Organizacoes';
    readonly descricao = 'Administre as organizacoes cadastradas na plataforma';
    readonly breadcrumb: ItemBreadcrumbPagina[] = [{titulo: 'Plataforma'}];
    readonly isLista = true;

    tenants: TenantResumo[] = [];
    totalTenants = 0;
    paginaTenants = 0;
    tamanhoPaginaTenants = 10;
    filtroTenants = '';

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
