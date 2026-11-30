import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { ToastrService } from 'ngx-toastr';

import { BaseService } from '@services/base/base.service';
import { ChavePermissao } from '@/core/autorizacao/models/chave-permissao';
import { AutorizacaoService } from '@/core/autorizacao/services/autorizacao.service';
import { ContextoOrganizacaoService } from '@/core/organizacao/services/contexto-organizacao.service';
import { CadastroMarcaComponent } from './cadastro-marca.component';
import { MarcaDetalhe, MarcaLista } from './models/cadastro-marca.model';
import { MarcaService } from './services/marca.service';

describe('CadastroMarcaComponent', () => {
    let fixture: ComponentFixture<CadastroMarcaComponent>;
    let component: CadastroMarcaComponent;
    let api: jasmine.SpyObj<MarcaService>;
    let autorizacao: jasmine.SpyObj<AutorizacaoService>;
    let contexto: BehaviorSubject<{ id: number; nome: string } | null>;

    const marca: MarcaDetalhe = {
        id: 1,
        nome: 'Marca A',
        status: 'ATIVO',
        auditoria: {
            criadoEm: null,
            criadoPor: null,
            atualizadoEm: null,
            atualizadoPor: null,
            removidoEm: null,
            removidoPor: null
        }
    };

    beforeEach(async () => {
        contexto = new BehaviorSubject<
            { id: number; nome: string } | null
        >({ id: 1, nome: 'Organização 1' });

        api = jasmine.createSpyObj<MarcaService>('MarcaService', [
            'listar',
            'detalhar',
            'cadastrar',
            'atualizar',
            'excluir',
            'inativar',
            'reativar'
        ]);

        api.listar.and.returnValue(of({
            content: [],
            totalElements: 100
        }));
        api.detalhar.and.returnValue(of(marca));
        api.cadastrar.and.returnValue(of(marca));
        api.atualizar.and.returnValue(of(marca));
        api.excluir.and.returnValue(of(undefined));
        api.inativar.and.returnValue(of({
            ...marca,
            status: 'INATIVO'
        }));
        api.reativar.and.returnValue(of(marca));

        autorizacao = jasmine.createSpyObj<AutorizacaoService>(
            'AutorizacaoService',
            ['possuiPermissao']
        );
        autorizacao.possuiPermissao.and.returnValue(true);

        await TestBed.configureTestingModule({
            declarations: [CadastroMarcaComponent],
            providers: [
                FormBuilder,
                { provide: MarcaService, useValue: api },
                { provide: BaseService, useValue: {} },
                { provide: AutorizacaoService, useValue: autorizacao },
                {
                    provide: ContextoOrganizacaoService,
                    useValue: {
                        retornarOrganizacaoProntaObservable:
                            () => contexto.asObservable()
                    }
                },
                { provide: Router, useValue: {} },
                { provide: ActivatedRoute, useValue: {} },
                {
                    provide: ToastrService,
                    useValue: jasmine.createSpyObj(
                        'ToastrService',
                        ['success', 'error', 'info']
                    )
                }
            ]
        })
            .overrideComponent(CadastroMarcaComponent, {
                set: { template: '' }
            })
            .compileComponents();

        fixture = TestBed.createComponent(CadastroMarcaComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    afterEach(() => fixture.destroy());

    it('reinicia a página ao pesquisar ou trocar a situação, preservando os demais filtros', () => {
        component.carregarLista(2, 20, undefined, 'Anterior');
        api.listar.calls.reset();

        component.pesquisar('Marca');

        expect(api.listar).toHaveBeenCalledOnceWith(
            0, 20, 'Marca', 'ATIVO', 'id,desc'
        );
        expect(component.paginacao).toEqual({
            pageIndex: 0,
            pageSize: 20
        });

        component.quantidadePorPagina({ page: 2, size: 20 });
        api.listar.calls.reset();

        component.alterarSituacao('INATIVO');

        expect(api.listar).toHaveBeenCalledOnceWith(
            0, 20, 'Marca', 'INATIVO', 'id,desc'
        );
        expect(component.filtroPesquisa).toBe('Marca');
        expect(component.paginacao.pageIndex).toBe(0);
        expect(component.paginacao.pageSize).toBe(20);
    });

    it('cancela consultas e limpa o contexto antes de carregar outra organização', () => {
        const listaAnterior = new Subject<{
            content: MarcaLista[];
            totalElements: number;
        }>();
        const detalheAnterior = new Subject<MarcaDetalhe>();

        api.listar.and.returnValue(listaAnterior);
        api.detalhar.and.returnValue(detalheAnterior);

        component.carregarLista(2, 20, undefined, 'Anterior');
        component.botaoEditar(1);

        expect(listaAnterior.observed).toBeTrue();
        expect(detalheAnterior.observed).toBeTrue();

        contexto.next(null);

        expect(listaAnterior.observed).toBeFalse();
        expect(detalheAnterior.observed).toBeFalse();
        expect(component.lista).toEqual([]);
        expect(component.totalRegistros).toBe(0);
        expect(component.formulario.get('nome')?.value).toBe('');
        expect(component.formulario.get('id')).toBeNull();
        expect(component.isFormulario).toBeFalse();
        expect(component.carregandoDetalhe).toBeFalse();
        expect(component.filtroPesquisa).toBe('');
        expect(component.statusFiltro).toBe('ATIVO');
        expect(component.paginacao).toEqual({
            pageIndex: 0,
            pageSize: 20
        });

        listaAnterior.next({
            content: [marca],
            totalElements: 1
        });
        detalheAnterior.next(marca);

        expect(component.lista).toEqual([]);
        expect(component.formulario.get('id')).toBeNull();

        api.listar.calls.reset();
        api.listar.and.returnValue(of({
            content: [],
            totalElements: 0
        }));

        contexto.next({ id: 2, nome: 'Organização 2' });

        expect(api.listar).toHaveBeenCalledOnceWith(
            0, 20, '', 'ATIVO', 'id,desc'
        );
    });

    it('separa a permissão de edição das permissões das transições', () => {
        autorizacao.possuiPermissao.and.returnValue(false);

        expect(component.acoesExtras).toEqual([]);
        component.lista = [marca];
        component.botaoAcaoExtra({ chave: 'inativar', id: 1 });
        expect(api.inativar).not.toHaveBeenCalled();

        autorizacao.possuiPermissao.and.callFake(
            chave => chave === ChavePermissao.MarcaDetalhar
        );

        component.botaoEditar(1);
        expect(api.detalhar).not.toHaveBeenCalled();

        component.botaoVisualizar(1);
        expect(component.formulario.disabled).toBeTrue();

        component.salvar();
        expect(api.atualizar).not.toHaveBeenCalled();
        expect(api.cadastrar).not.toHaveBeenCalled();

        component.cancelar();
        api.detalhar.calls.reset();

        autorizacao.possuiPermissao.and.callFake(
            chave => chave === ChavePermissao.MarcaEditar
        );

        component.botaoEditar(1);
        expect(component.podeEditar).toBeFalse();
        expect(api.detalhar).not.toHaveBeenCalled();

        expect(component.acoesExtras.map(acao => acao.chave))
            .toEqual(['inativar']);

        component.lista = [marca];
        component.botaoAcaoExtra({ chave: 'inativar', id: 1 });
        expect(api.inativar).toHaveBeenCalledOnceWith(1);

        component.alterarSituacao('INATIVO');
        component.lista = [{ ...marca, status: 'INATIVO' }];

        expect(component.acoesExtras.map(acao => acao.chave))
            .toEqual(['reativar']);

        component.botaoAcaoExtra({ chave: 'reativar', id: 1 });
        expect(api.reativar).toHaveBeenCalledOnceWith(1);

        autorizacao.possuiPermissao.and.callFake(chave =>
            chave === ChavePermissao.MarcaEditar ||
            chave === ChavePermissao.MarcaDetalhar
        );

        component.botaoEditar(1);

        expect(component.podeEditar).toBeTrue();
        expect(api.detalhar).toHaveBeenCalledOnceWith(1);
        expect(component.formulario.enabled).toBeTrue();
        expect(component.formulario.get('id')?.value).toBe(1);
    });

    it('impede envios simultâneos e libera o salvamento ao concluir', () => {
        const salvamento = new Subject<MarcaDetalhe>();
        api.cadastrar.and.returnValue(salvamento);

        component.botaoAdicionar();
        component.formulario.patchValue({ nome: 'Marca A' });

        component.salvar();
        component.salvar();

        expect(api.cadastrar).toHaveBeenCalledOnceWith({
            nome: 'Marca A'
        });
        expect(component.salvando).toBeTrue();

        salvamento.next(marca);
        salvamento.complete();

        expect(component.salvando).toBeFalse();
        expect(component.isFormulario).toBeFalse();
        expect(component.isLista).toBeTrue();
    });

    it('recua a página após excluir seu último registro, preservando os filtros', () => {
        component.alterarSituacao('INATIVO');
        component.carregarLista(1, 10, undefined, 'Marca');
        component.lista = [{ ...marca, status: 'INATIVO' }];

        api.listar.calls.reset();
        api.listar.and.returnValues(
            of({ content: [], totalElements: 10 }),
            of({
                content: [{ ...marca, status: 'INATIVO' }],
                totalElements: 10
            })
        );

        component.botaoExcluir(1);

        expect(api.excluir).toHaveBeenCalledOnceWith(1);
        expect(api.listar.calls.allArgs()).toEqual([
            [1, 10, 'Marca', 'INATIVO', 'id,desc'],
            [0, 10, 'Marca', 'INATIVO', 'id,desc']
        ]);
        expect(component.paginacao.pageIndex).toBe(0);
        expect(component.filtroPesquisa).toBe('Marca');
        expect(component.statusFiltro).toBe('INATIVO');
        expect(component.lista).toEqual([
            { ...marca, status: 'INATIVO' }
        ]);
    });
});
