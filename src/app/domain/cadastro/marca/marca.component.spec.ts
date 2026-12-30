import { Component, EventEmitter, Input, Output } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelect, MatSelectModule } from '@angular/material/select';

import { AcaoExtraGrid } from '@components/grid/grid.component';
import { BaseService } from '@services/base/base.service';
import { ChavePermissao } from '@/core/autorizacao/models/chave-permissao';
import { AutorizacaoService } from '@/core/autorizacao/services/autorizacao.service';
import { ContextoOrganizacaoService } from '@/core/organizacao/services/contexto-organizacao.service';
import { MarcaComponent } from './marca.component';
import { MarcaDetalhe, MarcaLista } from './models/marca.model';
import { MarcaService } from './services/marca.service';

@Component({
    selector: 'app-cabecalho-pagina',
    template: '',
    standalone: false
})
class CabecalhoPaginaStubComponent {
    @Input() pagina = '';
    @Input() descricao = '';
    @Input() breadcrumb: { titulo: string }[] = [];
}

@Component({
    selector: 'app-grid',
    template: '',
    standalone: false
})
class GridStubComponent {
    @Input() totalRegistros = 0;
    @Input() lista: MarcaLista[] = [];
    @Input() coluna: string[] = [];
    @Input() camposExibidos: string[] = [];
    @Input() filtro = '';
    @Input() paginacao?: { pageIndex: number; pageSize: number };
    @Input() placeholderPesquisa = '';
    @Input() ariaLabelPesquisa = '';
    @Input() b_adicionar = true;
    @Input() textoAdicionar = '';
    @Input() b_editar = true;
    @Input() b_excluir = true;
    @Input() b_visualizar = false;
    @Input() acoesExtras: AcaoExtraGrid[] = [];

    @Output() pesquisa = new EventEmitter<string>();
    @Output() adicionar = new EventEmitter<void>();
    @Output() editar = new EventEmitter<string>();
    @Output() excluir = new EventEmitter<string>();
    @Output() visualizar = new EventEmitter<string>();
    @Output() acaoExtra = new EventEmitter<{ chave: string; id: string }>();
    @Output() p_paginacao =
        new EventEmitter<{ page: number; size: number }>();
}

describe('MarcaComponent', () => {
    let fixture: ComponentFixture<MarcaComponent>;
    let component: MarcaComponent;
    let api: jasmine.SpyObj<MarcaService>;
    let autorizacao: jasmine.SpyObj<AutorizacaoService>;
    let mensagens: jasmine.SpyObj<ToastrService>;
    let contexto: BehaviorSubject<{ id: string; nome: string } | null>;

    const marca: MarcaDetalhe = {
        id: '1',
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
            { id: string; nome: string } | null
        >({ id: '1', nome: 'Organização 1' });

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
        mensagens = jasmine.createSpyObj<ToastrService>(
            'ToastrService',
            ['success', 'error', 'info']
        );

        await TestBed.configureTestingModule({
            declarations: [
                MarcaComponent,
                CabecalhoPaginaStubComponent,
                GridStubComponent
            ],
            imports: [
                ReactiveFormsModule,
                MatButtonModule,
                MatFormFieldModule,
                MatInputModule,
                MatSelectModule
            ],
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
                    useValue: mensagens
                }
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(MarcaComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    afterEach(() => fixture.destroy());

    it('apresenta os três filtros de situação e oculta ações de alteração para marcas removidas', () => {
        const seletor = fixture.debugElement
            .query(By.directive(MatSelect))
            .componentInstance as MatSelect;

        expect(seletor.value).toBe('ATIVO');
        expect(seletor.options.map(opcao => opcao.value)).toEqual([
            'ATIVO',
            'INATIVO',
            'REMOVIDO'
        ]);

        component.statusFiltro = 'REMOVIDO';
        fixture.detectChanges();

        const grid = fixture.debugElement
            .query(By.directive(GridStubComponent))
            .componentInstance as GridStubComponent;

        expect(grid.b_editar).toBeFalse();
        expect(grid.b_excluir).toBeFalse();
        expect(grid.b_visualizar).toBeTrue();
        expect(grid.acoesExtras).toEqual([]);
    });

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
        component.botaoEditar('1');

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

        contexto.next({ id: '2', nome: 'Organização 2' });

        expect(api.listar).toHaveBeenCalledOnceWith(
            0, 20, '', 'ATIVO', 'id,desc'
        );
    });

    it('separa a permissão de edição das permissões das transições', () => {
        autorizacao.possuiPermissao.and.returnValue(false);

        expect(component.acoesExtras).toEqual([]);
        component.lista = [marca];
        component.botaoAcaoExtra({ chave: 'inativar', id: '1' });
        expect(api.inativar).not.toHaveBeenCalled();

        autorizacao.possuiPermissao.and.callFake(
            chave => chave === ChavePermissao.MarcaDetalhar
        );

        component.botaoEditar('1');
        expect(api.detalhar).not.toHaveBeenCalled();

        component.botaoVisualizar('1');
        expect(component.formulario.disabled).toBeTrue();

        component.salvar();
        expect(api.atualizar).not.toHaveBeenCalled();
        expect(api.cadastrar).not.toHaveBeenCalled();

        component.cancelar();
        api.detalhar.calls.reset();

        autorizacao.possuiPermissao.and.callFake(
            chave => chave === ChavePermissao.MarcaEditar
        );

        component.botaoEditar('1');
        expect(component.podeEditar).toBeFalse();
        expect(api.detalhar).not.toHaveBeenCalled();

        expect(component.acoesExtras.map(acao => acao.chave))
            .toEqual(['inativar']);

        component.lista = [marca];
        component.botaoAcaoExtra({ chave: 'inativar', id: '1' });
        expect(api.inativar).toHaveBeenCalledOnceWith('1');

        component.alterarSituacao('INATIVO');
        component.lista = [{ ...marca, status: 'INATIVO' }];

        expect(component.acoesExtras.map(acao => acao.chave))
            .toEqual(['reativar']);

        component.botaoAcaoExtra({ chave: 'reativar', id: '1' });
        expect(api.reativar).toHaveBeenCalledOnceWith('1');

        autorizacao.possuiPermissao.and.callFake(chave =>
            chave === ChavePermissao.MarcaEditar ||
            chave === ChavePermissao.MarcaDetalhar
        );

        component.botaoEditar('1');

        expect(component.podeEditar).toBeTrue();
        expect(api.detalhar).toHaveBeenCalledOnceWith('1');
        expect(component.formulario.enabled).toBeTrue();
        expect(component.formulario.get('id')?.value).toBe('1');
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

    it('mostra a mensagem da regra de negócio e mantém mensagem genérica para outros erros ao excluir', () => {
        component.lista = [marca];
        api.excluir.and.returnValue(
            throwError(() => new HttpErrorResponse({
                status: 400,
                error: {
                    erro: 'REGRA_DE_NEGOCIO',
                    mensagem: 'Exclusão bloqueada por vínculo.'
                }
            }))
        );

        component.botaoExcluir(marca.id);

        expect(mensagens.error).toHaveBeenCalledOnceWith(
            'Exclusão bloqueada por vínculo.'
        );

        mensagens.error.calls.reset();
        api.excluir.and.returnValue(
            throwError(() => new HttpErrorResponse({
                status: 500,
                error: {
                    erro: 'ERRO_INTERNO',
                    mensagem: 'Detalhe técnico'
                }
            }))
        );

        component.botaoExcluir(marca.id);

        expect(mensagens.error).toHaveBeenCalledOnceWith(
            'Não foi possível remover a marca'
        );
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

        component.botaoExcluir('1');

        expect(api.excluir).toHaveBeenCalledOnceWith('1');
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
