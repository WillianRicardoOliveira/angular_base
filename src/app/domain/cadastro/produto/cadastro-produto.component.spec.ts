import { TestBed, ComponentFixture } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { BaseService } from '@services/base/base.service';
import { AutorizacaoService } from '@/core/autorizacao/services/autorizacao.service';
import { ChavePermissao } from '@/core/autorizacao/models/chave-permissao';
import { ContextoOrganizacaoService } from '@/core/organizacao/services/contexto-organizacao.service';
import { CadastroProdutoComponent } from './cadastro-produto.component';
import { ProdutoDetalhe, UnidadeMedida } from './models/cadastro-produto.model';

describe('CadastroProdutoComponent', () => {
    let fixture: ComponentFixture<CadastroProdutoComponent>;
    let component: CadastroProdutoComponent;
    let api: jasmine.SpyObj<BaseService>;
    let autorizacao: jasmine.SpyObj<AutorizacaoService>;
    let contexto: BehaviorSubject<{ id: string; nome: string } | null>;
    const produto: ProdutoDetalhe = {
        estocavel: false,
        id: '1',
        codigo: '9007199254740993',
        nome: 'Motor',
        descricao: null,
        status: 'ATIVO',
        unidadeMedida: '7',
        codigoUnidadeMedida: 'UN',
        descricaoUnidadeMedida: 'Unidade'
    };

    beforeEach(async () => {
        contexto = new BehaviorSubject({ id: '1', nome: 'Organização 1' });
        api = jasmine.createSpyObj('BaseService', ['listar', 'detalhar', 'cadastrar', 'atualizar', 'excluir']);
        api.listar.and.callFake((endPoint: string) => {
            if (endPoint === 'cadastro/unidade-medida') {
                return of([{
                    id: '7',
                    codigo: 'UN',
                    descricao: 'Unidade'
                }]);
            }

            return of({ content: [], totalElements: 0 }) as never;
        });
        api.detalhar.and.returnValue(of(produto));
        api.cadastrar.and.returnValue(of(produto));
        api.atualizar.and.returnValue(of(produto));
        api.excluir.and.returnValue(of(null));
        autorizacao = jasmine.createSpyObj('AutorizacaoService', ['possuiPermissao']);
        autorizacao.possuiPermissao.and.returnValue(true);
        await TestBed.configureTestingModule({
            declarations: [CadastroProdutoComponent],
            providers: [
                FormBuilder,
                { provide: BaseService, useValue: api },
                { provide: AutorizacaoService, useValue: autorizacao },
                { provide: ContextoOrganizacaoService, useValue: { retornarOrganizacaoProntaObservable: () => contexto.asObservable() } },
                { provide: Router, useValue: {} },
                { provide: ActivatedRoute, useValue: {} },
                { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error', 'info']) }
            ]
        }).overrideComponent(CadastroProdutoComponent, { set: { template: '' } }).compileComponents();
        fixture = TestBed.createComponent(CadastroProdutoComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    afterEach(() => fixture.destroy());

    it('valida nome obrigatório sem espaços e limites 100/250, sem mínimo de três', () => {
        const form = component.campos();
        expect(form.valid).toBeFalse();
        form.patchValue({ nome: ' ' });
        expect(form.valid).toBeFalse();
        form.patchValue({ nome: 'A' });
        expect(form.get('unidadeMedida')?.hasError('required')).toBeTrue();
        expect(form.valid).toBeFalse();

        form.patchValue({ unidadeMedida: '7' });
        expect(form.valid).toBeTrue();
        form.patchValue({ nome: 'A'.repeat(100), descricao: 'B'.repeat(250) });
        expect(form.valid).toBeTrue();
        form.patchValue({ nome: 'A'.repeat(101) });
        expect(form.valid).toBeFalse();
        form.patchValue({ nome: 'A', descricao: 'B'.repeat(251) });
        expect(form.valid).toBeFalse();
    });

    it('cadastra com somente CRIAR e envia a unidade UN pré-selecionada, sem código ou ID do produto', () => {
        autorizacao.possuiPermissao.and.callFake(chave => chave === ChavePermissao.ProdutoCriar);
        component.botaoAdicionar();
        component.formulario.patchValue({
            nome: 'Motor',
            descricao: 'Descrição'
        });

        expect(component.podeEditar).toBeFalse();
        expect(component.formulario.get('unidadeMedida')?.value).toBe('7');
        component.salvar();

        expect(api.cadastrar).toHaveBeenCalledWith('cadastro/produto', {
            nome: 'Motor',
            descricao: 'Descrição',
            unidadeMedida: '7'
        });
    });

    it('edita com DETALHAR e EDITAR, preservando código textual e unidade vinculada', () => {
        autorizacao.possuiPermissao.and.callFake(chave =>
            chave === ChavePermissao.ProdutoDetalhar || chave === ChavePermissao.ProdutoEditar);
        const unidadesPendentes = new Subject<UnidadeMedida[]>();
        api.listar.withArgs('cadastro/unidade-medida').and.returnValue(unidadesPendentes);
        component.botaoEditar('1');
        unidadesPendentes.next([{ id: '9', codigo: 'UN', descricao: 'Unidade' }]);
        expect(component.podeEditar).toBeTrue();
        expect(component.formulario.enabled).toBeTrue();
        expect(component.formulario.get('unidadeMedida')?.value).toBe('7');
        expect(component.codigoConsulta).toBe('9007199254740993');
        expect(component.formulario.contains('codigo')).toBeFalse();
        component.formulario.patchValue({ nome: 'Motor novo' });
        component.salvar();
        expect(api.atualizar).toHaveBeenCalledWith('cadastro/produto', {
            id: '1',
            nome: 'Motor novo',
            descricao: null,
            unidadeMedida: '7'
        });
    });

    it('habilita estoque uma única vez e aguarda a confirmação sem perder a edição', () => {
        const resposta = new Subject<null>();
        api.atualizar.and.returnValue(resposta);
        component.botaoEditar(produto.id);
        component.formulario.patchValue({ nome: 'Motor em edição' });

        component.habilitarEstoque();
        component.habilitarEstoque();

        expect(api.atualizar).toHaveBeenCalledOnceWith('cadastro/produto/1/estoque/habilitacao', null);
        expect(component.estocavel).toBeFalse();
        expect(component.salvando).toBeTrue();

        resposta.next(null);
        resposta.complete();
        component.habilitarEstoque();

        expect(component.estocavel).toBeTrue();
        expect(component.salvando).toBeFalse();
        expect(component.formulario.get('nome')?.value).toBe('Motor em edição');
        expect(api.atualizar).toHaveBeenCalledTimes(1);
    });

    it('mantém o estoque desabilitado quando o comando falha', () => {
        api.atualizar.and.returnValue(throwError(() => new Error('Falha na habilitação')));
        component.botaoEditar(produto.id);

        component.habilitarEstoque();

        expect(component.estocavel).toBeFalse();
        expect(component.salvando).toBeFalse();
    });

    it('somente DETALHAR permite consultar a unidade, sem abrir edição ou salvar', () => {
        autorizacao.possuiPermissao.and.callFake(chave => chave === ChavePermissao.ProdutoDetalhar);
        expect(component.podeEditar).toBeFalse();
        component.botaoEditar('1');
        expect(api.detalhar).not.toHaveBeenCalled();
        component.botaoVisualizar('1');

        expect(component.formulario.disabled).toBeTrue();
        expect(component.unidadeMedidaConsulta).toEqual({
            id: '7',
            codigo: 'UN',
            descricao: 'Unidade'
        });
        expect(api.listar).not.toHaveBeenCalledWith('cadastro/unidade-medida');

        component.salvar();

        expect(api.atualizar).not.toHaveBeenCalled();
        expect(api.cadastrar).not.toHaveBeenCalled();
    });

    it('não cadastra sem unidade disponível na organização', () => {
        api.listar.withArgs('cadastro/unidade-medida').and.returnValue(of([]));
        component.botaoAdicionar();
        component.formulario.patchValue({ nome: 'Motor' });

        component.salvar();

        expect(component.formulario.get('unidadeMedida')?.hasError('required')).toBeTrue();
        expect(api.cadastrar).not.toHaveBeenCalled();
    });

    it('somente EDITAR não permite abrir nem salvar edição sem DETALHAR', () => {
        autorizacao.possuiPermissao.and.callFake(chave => chave === ChavePermissao.ProdutoEditar);
        expect(component.podeEditar).toBeFalse();
        component.botaoEditar('1');
        expect(component.isFormulario).toBeFalse();
        expect(api.detalhar).not.toHaveBeenCalled();
        component.formulario = component.campos(produto);
        expect(component.podeSalvar).toBeFalse();
        component.salvar();
        expect(api.atualizar).not.toHaveBeenCalled();
    });

    it('sem DETALHAR e EDITAR não permite consultar nem abrir edição', () => {
        autorizacao.possuiPermissao.and.returnValue(false);
        expect(component.podeEditar).toBeFalse();
        expect(component.podeDetalhar).toBeFalse();
        component.botaoEditar('1');
        component.botaoVisualizar('1');
        expect(component.isFormulario).toBeFalse();
        expect(api.detalhar).not.toHaveBeenCalled();
    });

    it('permite filtro curto e o mantém na paginação', () => {
        component.pesquisar('1');
        component.quantidadePorPagina({ page: 1, size: 20 });
        expect(api.listar).toHaveBeenCalledWith('cadastro/produto', 1, 20, undefined, '1', undefined, 1);
    });

    it('volta à primeira página ao pesquisar sem perder o tamanho selecionado', () => {
        api.listar.and.returnValue(of({ content: [produto], totalElements: 60 }) as never);
        component.quantidadePorPagina({ page: 2, size: 20 });
        component.pesquisar('Motor');
        expect(api.listar).toHaveBeenCalledWith('cadastro/produto', 0, 20, undefined, 'Motor', undefined, 1);
        expect(component.paginacao).toEqual({ pageIndex: 0, pageSize: 20 });
        expect(component.lista).toEqual([produto]);
    });

    it('preserva filtro, página, tamanho e resultados ao cancelar o formulário', () => {
        api.listar.and.callFake((endPoint: string) => {
            if (endPoint === 'cadastro/unidade-medida') {
                return of([{ id: '7', codigo: 'UN', descricao: 'Unidade' }]);
            }

            return of({ content: [produto], totalElements: 60 }) as never;
        });
        component.pesquisar('Motor');
        component.quantidadePorPagina({ page: 1, size: 20 });
        component.botaoEditar('1');
        component.cancelar();
        expect(component.isLista).toBeTrue();
        expect(component.paginacao).toEqual({ pageIndex: 1, pageSize: 20 });
        expect(component.lista).toEqual([produto]);
        expect(component.filtroPesquisa).toBe('Motor');
        component.carregarLista();
        expect(api.listar).toHaveBeenCalledWith('cadastro/produto', 1, 20, undefined, 'Motor', undefined, 1);
    });

    it('recarrega a página atual com o mesmo tamanho ao salvar o formulário', () => {
        api.listar.and.callFake((endPoint: string) => {
            if (endPoint === 'cadastro/unidade-medida') {
                return of([{ id: '7', codigo: 'UN', descricao: 'Unidade' }]);
            }

            return of({ content: [produto], totalElements: 60 }) as never;
        });
        component.quantidadePorPagina({ page: 1, size: 20 });
        component.botaoEditar('1');
        api.listar.calls.reset();
        component.salvar();
        expect(api.listar).toHaveBeenCalledOnceWith('cadastro/produto', 1, 20, undefined, '', undefined, 1);
        expect(component.paginacao).toEqual({ pageIndex: 1, pageSize: 20 });
        expect(component.lista).toEqual([produto]);
    });

    it('recua para a última página válida ao excluir o último item da página', () => {
        api.listar.and.returnValue(of({ content: [produto], totalElements: 21 }) as never);
        component.quantidadePorPagina({ page: 1, size: 20 });
        api.listar.calls.reset();
        api.listar.and.returnValues(
            of({ content: [], totalElements: 20 }) as never,
            of({ content: [produto], totalElements: 20 }) as never
        );
        component.botaoExcluir('1');
        expect(api.listar.calls.allArgs()).toEqual([
            ['cadastro/produto', 1, 20, undefined, '', undefined, 1],
            ['cadastro/produto', 0, 20, undefined, '', undefined, 1]
        ]);
        expect(component.paginacao).toEqual({ pageIndex: 0, pageSize: 20 });
        expect(component.lista).toEqual([produto]);
        expect(component.totalRegistros).toBe(20);
    });

    it('não mantém resultados da página anterior durante uma nova requisição', () => {
        component.lista = [produto];
        const pendente = new Subject<any>();
        api.listar.and.returnValue(pendente);
        component.quantidadePorPagina({ page: 1, size: 20 });
        expect(component.paginacao).toEqual({ pageIndex: 1, pageSize: 20 });
        expect(component.lista).toEqual([]);
        pendente.next({ content: [produto], totalElements: 40 });
        expect(component.lista).toEqual([produto]);
    });

    it('mantém uma lista vazia e paginação consistente em erro de carregamento', () => {
        component.lista = [produto];
        api.listar.and.returnValue(throwError(() => new Error('Falha')));
        component.quantidadePorPagina({ page: 1, size: 20 });
        expect(component.lista).toEqual([]);
        expect(component.totalRegistros).toBe(0);
        expect(component.paginacao).toEqual({ pageIndex: 0, pageSize: 20 });
    });

    it('descarta consultas pendentes e limpa formulário ao trocar organização', () => {
        const anterior = new Subject<any>();
        const unidadesAnteriores = new Subject<UnidadeMedida[]>();
        const detalheAnterior = new Subject<ProdutoDetalhe>();
        api.detalhar.and.returnValue(detalheAnterior);

        api.listar.and.callFake((endPoint: string) =>
            endPoint === 'cadastro/unidade-medida'
                ? unidadesAnteriores
                : anterior
        );

        component.carregarLista();
        component.botaoEditar('1');

        api.listar.and.returnValue(
            of({ content: [], totalElements: 0 }) as never
        );
        contexto.next({ id: '2', nome: 'Organização 2' });

        anterior.next({ content: [produto], totalElements: 1 });
        unidadesAnteriores.next([
            { id: '7', codigo: 'UN', descricao: 'Unidade' }
        ]);
        detalheAnterior.next(produto);

        expect(component.lista).toEqual([]);
        expect(component.unidadesMedida).toEqual([]);
        expect(component.codigoConsulta).toBeNull();
        expect(component.unidadeMedidaConsulta).toBeNull();
        expect(component.isFormulario).toBeFalse();
    });

    it('cancela retorno de gravação do contexto anterior sem repopular a lista', () => {
        const anterior = new Subject<ProdutoDetalhe>();
        api.cadastrar.and.returnValue(anterior);
        component.botaoAdicionar();
        component.formulario.patchValue({ nome: 'Motor' });
        component.salvar();
        contexto.next(null);
        const chamadas = api.listar.calls.count();
        anterior.next(produto);
        expect(api.listar.calls.count()).toBe(chamadas);
        expect(component.salvando).toBeFalse();
    });

    it('respeita permissões e não exclui item de uma lista anterior', () => {
        autorizacao.possuiPermissao.and.callFake(chave => chave !== ChavePermissao.ProdutoCriar);
        component.botaoAdicionar();
        expect(component.isFormulario).toBeFalse();
        component.botaoExcluir('1');
        expect(api.excluir).not.toHaveBeenCalled();
        component.lista = [produto];
        component.botaoExcluir('1');
        expect(api.excluir).toHaveBeenCalledWith('cadastro/produto', '1');
    });
});
