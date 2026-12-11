import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ToastrService} from 'ngx-toastr';
import {of, Subject, throwError} from 'rxjs';

import {OrganizacaoPlataformaComponent} from './organizacao-plataforma.component';
import {OrganizacaoPlataformaService, Pagina, TenantResumo} from './services/organizacao-plataforma.service';

describe('OrganizacaoPlataformaComponent', () => {
    let fixture: ComponentFixture<OrganizacaoPlataformaComponent>;
    let component: OrganizacaoPlataformaComponent;
    let service: jasmine.SpyObj<OrganizacaoPlataformaService>;
    let toastr: jasmine.SpyObj<ToastrService>;

    const tenant: TenantResumo = {
        id: 7,
        subdominio: 'cliente-a',
        estadoCicloVida: 'ATIVO',
        acessoHabilitado: true
    };

    beforeEach(async () => {
        service = jasmine.createSpyObj<OrganizacaoPlataformaService>(
            'OrganizacaoPlataformaService', ['listar', 'listarTenants']
        );
        service.listarTenants.and.returnValue(of({content: [tenant], totalElements: 51}));
        toastr = jasmine.createSpyObj<ToastrService>('ToastrService', ['error']);

        await TestBed.configureTestingModule({
            declarations: [OrganizacaoPlataformaComponent],
            providers: [
                {provide: OrganizacaoPlataformaService, useValue: service},
                {provide: ToastrService, useValue: toastr}
            ]
        }).overrideComponent(OrganizacaoPlataformaComponent, {
            set: {template: ''}
        }).compileComponents();

        fixture = TestBed.createComponent(OrganizacaoPlataformaComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('deve carregar clientes do catalogo ao inicializar', () => {
        expect(service.listarTenants).toHaveBeenCalledOnceWith(0, 10, '');
        expect(service.listar).not.toHaveBeenCalled();
        expect(component.tenants).toEqual([tenant]);
        expect(component.totalTenants).toBe(51);
    });

    it('deve pesquisar clientes por subdominio a partir da primeira pagina', () => {
        service.listarTenants.calls.reset();
        component.paginaTenants = 2;
        component.filtroTenants = 'cliente-a';

        component.carregarTenants(0);

        expect(service.listarTenants).toHaveBeenCalledOnceWith(0, 10, 'cliente-a');
        expect(component.paginaTenants).toBe(0);
    });

    it('deve alterar a paginacao preservando o filtro de clientes', () => {
        service.listarTenants.calls.reset();
        component.filtroTenants = 'cliente';

        component.carregarTenants(2, 20);

        expect(service.listarTenants).toHaveBeenCalledOnceWith(2, 20, 'cliente');
        expect(component.paginaTenants).toBe(2);
        expect(component.tamanhoPaginaTenants).toBe(20);
    });

    it('deve ignorar a resposta de uma consulta anterior', () => {
        const anterior = new Subject<Pagina<TenantResumo>>();
        const atual = new Subject<Pagina<TenantResumo>>();
        const clienteMaisRecente = {...tenant, id: 8, subdominio: 'cliente-b'};
        service.listarTenants.and.returnValues(anterior, atual);

        component.filtroTenants = 'cliente-a';
        component.carregarTenants(0, 10);
        component.filtroTenants = 'cliente-b';
        component.carregarTenants(1, 20);

        atual.next({content: [clienteMaisRecente], totalElements: 21});
        anterior.next({content: [tenant], totalElements: 1});

        expect(component.tenants).toEqual([clienteMaisRecente]);
        expect(component.totalTenants).toBe(21);
        expect(component.paginaTenants).toBe(1);
        expect(component.tamanhoPaginaTenants).toBe(20);
    });

    it('deve informar falha na consulta sem mudar a lista nem a pagina atual', () => {
        service.listarTenants.and.returnValue(throwError(() => new Error('Catalogo indisponivel')));

        component.carregarTenants(1);

        expect(toastr.error).toHaveBeenCalledOnceWith('Nao foi possivel carregar os clientes');
        expect(component.tenants).toEqual([tenant]);
        expect(component.totalTenants).toBe(51);
        expect(component.paginaTenants).toBe(0);
    });
});
