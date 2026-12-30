import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';

import { ChavePermissao } from '@/core/autorizacao/models/chave-permissao';
import { AutorizacaoService } from '@/core/autorizacao/services/autorizacao.service';
import { ContextoOrganizacaoService } from '@/core/organizacao/services/contexto-organizacao.service';
import { EntradaEstoqueConfirmada, EntradaEstoqueService, EstabelecimentoParaEntrada, PaginaProdutosParaEntrada } from '../services/entrada-estoque.service';
import { EntradaEstoqueComponent } from './entrada-estoque.component';

describe('EntradaEstoqueComponent', () => {
    let fixture: ComponentFixture<EntradaEstoqueComponent>;
    let component: EntradaEstoqueComponent;
    let service: jasmine.SpyObj<EntradaEstoqueService>;
    let autorizacao: jasmine.SpyObj<AutorizacaoService>;
    let organizacao: BehaviorSubject<{ id: string }>;

    const dados = {
        idEstabelecimento: '1',
        idProduto: '2',
        quantidade: '1.250000',
        referenciaOrigem: 'Documento 3'
    };
    const confirmacao: EntradaEstoqueConfirmada = {
        ...dados,
        id: '4',
        idUnidadeMedida: '5',
        registradoEm: '2026-12-11T10:00:00'
    };

    beforeEach(() => {
        organizacao = new BehaviorSubject({ id: '10' });
        service = jasmine.createSpyObj<EntradaEstoqueService>('EntradaEstoqueService', ['registrar', 'pesquisarProdutos', 'listarEstabelecimentos']);
        service.listarEstabelecimentos.and.returnValue(of([{ id: dados.idEstabelecimento, nome: 'Matriz' }]));
        autorizacao = jasmine.createSpyObj<AutorizacaoService>('AutorizacaoService', ['possuiPermissao']);
        autorizacao.possuiPermissao.and.returnValue(false);
        TestBed.configureTestingModule({
            imports: [EntradaEstoqueComponent],
            providers: [
                provideRouter([]),
                { provide: EntradaEstoqueService, useValue: service },
                { provide: AutorizacaoService, useValue: autorizacao },
                { provide: ContextoOrganizacaoService, useValue: {
                    retornarOrganizacaoProntaObservable: () => organizacao.asObservable()
                } }
            ]
        });
        fixture = TestBed.createComponent(EntradaEstoqueComponent);
        component = fixture.componentInstance;
        component.formulario.setValue(dados);
    });

    it('reutiliza a chave ao reenviar os mesmos dados depois de uma falha', () => {
        service.registrar.and.returnValues(throwError(() => new Error('Falha de rede')), of(confirmacao));

        component.registrar();
        expect(component.erro).not.toBeNull();

        component.registrar();
        expect(service.registrar).toHaveBeenCalledTimes(2);
        const primeiraEntrada = service.registrar.calls.first().args[0];
        expect(primeiraEntrada).toEqual({ ...dados, chaveIdempotencia: jasmine.any(String) });
        expect(service.registrar.calls.mostRecent().args[0]).toEqual(primeiraEntrada);
        expect(component.confirmacao).toEqual(confirmacao);
    });

    it('exibe o atalho de saldo apenas com a permissão e usa os IDs da confirmação', () => {
        autorizacao.possuiPermissao.and.returnValue(false);
        const entradaConfirmada = { ...confirmacao, idEstabelecimento: '31', idProduto: '32' };
        service.registrar.and.returnValue(of(entradaConfirmada));
        component.registrar();
        fixture.detectChanges();

        const tela: HTMLElement = fixture.nativeElement;
        const seletorAtalho = 'a[href*="/estoque/saldo"]';
        expect(tela.querySelector(seletorAtalho)).toBeNull();

        autorizacao.possuiPermissao.and.callFake(chave => chave === ChavePermissao.EstoqueConsultar);
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();

        const atalho = tela.querySelector<HTMLAnchorElement>(seletorAtalho);
        const parametros = new URLSearchParams(atalho?.search);
        expect(atalho?.textContent).toContain('Consultar saldo deste produto');
        expect(parametros.get('idEstabelecimento')).toBe('31');
        expect(parametros.get('idProduto')).toBe('32');
        expect(parametros.get('idOrganizacao')).toBe('10');

        organizacao.next({ id: '20' });
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();

        expect(tela.querySelector(seletorAtalho)).toBeNull();
    });

    it('mantém a referência confirmada visível depois de limpar o formulário', () => {
        const entradaConfirmada = { ...confirmacao, referenciaOrigem: 'Documento confirmado 3' };
        service.registrar.and.returnValue(of(entradaConfirmada));

        component.registrar();
        fixture.detectChanges();

        expect(component.formulario.controls.referenciaOrigem.value).toBe('');
        expect(fixture.nativeElement.textContent).toContain('Referência de origem: Documento confirmado 3.');
    });

    it('preserva a chave quando a quantidade é reenviada com formatação equivalente', () => {
        service.registrar.and.returnValues(throwError(() => new Error('Falha de rede')), of(confirmacao));

        component.registrar();
        component.formulario.controls.quantidade.setValue('01.25');
        component.registrar();

        expect(service.registrar).toHaveBeenCalledTimes(2);
        const primeiraEntrada = service.registrar.calls.first().args[0];
        const reenvio = service.registrar.calls.mostRecent().args[0];
        expect(primeiraEntrada.quantidade).toBe('1.250000');
        expect(reenvio).toEqual({ ...primeiraEntrada, quantidade: '01.25' });
        expect(component.confirmacao).toEqual(confirmacao);
    });

    it('orienta a conferir os dados quando a entrada é rejeitada', () => {
        service.registrar.and.returnValue(throwError(() => new HttpErrorResponse({ status: 403 })));

        component.registrar();

        expect(component.erro).toContain('A entrada foi rejeitada');
        expect(component.erro).not.toContain('Reenvie');
        expect(component.confirmacao).toBeNull();
    });

    it('orienta a reenviar os mesmos dados quando o resultado é incerto', () => {
        service.registrar.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));

        component.registrar();

        expect(component.erro).toContain('O resultado da entrada é incerto');
        expect(component.erro).toContain('Reenvie os mesmos dados nesta tela');
        expect(component.formulario.getRawValue()).toEqual(dados);
    });

    it('bloqueia outro envio enquanto aguarda a confirmação', () => {
        const resposta = new Subject<EntradaEstoqueConfirmada>();
        service.registrar.and.returnValue(resposta);

        component.registrar();
        component.registrar();

        expect(service.registrar).toHaveBeenCalledTimes(1);
        expect(component.salvando).toBeTrue();
        resposta.next(confirmacao);
        resposta.complete();
        expect(component.salvando).toBeFalse();
    });

    it('descarta os estabelecimentos da organização anterior ao trocar de contexto', () => {
        const respostaAnterior = new Subject<EstabelecimentoParaEntrada[]>();
        const opcoesAtuais = [{ id: '22', nome: 'Estabelecimento atual' }];
        service.listarEstabelecimentos.and.returnValues(respostaAnterior, of(opcoesAtuais));

        organizacao.next({ id: '20' });
        expect(component.carregandoEstabelecimentos).toBeTrue();

        organizacao.next({ id: '30' });
        respostaAnterior.next([{ id: '12', nome: 'Estabelecimento anterior' }]);
        respostaAnterior.complete();

        expect(component.estabelecimentos).toEqual(opcoesAtuais);
        expect(component.carregandoEstabelecimentos).toBeFalse();
        expect(component.formulario.controls.idEstabelecimento.value).toBeNull();
    });

    it('mantém o filtro aplicado ao paginar e inicia uma nova busca na primeira página', () => {
        service.pesquisarProdutos.and.returnValue(of({ content: [], totalElements: 21, page: 0, size: 20 }));

        component.pesquisarProdutos('  Motor  ');
        component.pesquisarProdutos('Correia', 1);
        component.pesquisarProdutos('Correia', 0);
        component.pesquisarProdutos('Correia');

        expect(service.pesquisarProdutos.calls.allArgs()).toEqual([
            [dados.idEstabelecimento, 'Motor', 0],
            [dados.idEstabelecimento, 'Motor', 1],
            [dados.idEstabelecimento, 'Motor', 0],
            [dados.idEstabelecimento, 'Correia', 0]
        ]);
    });

    it('exige nova seleção de produto após trocar de página antes de registrar', () => {
        const primeiroProduto = { id: dados.idProduto, codigo: '002', nome: 'Motor', codigoUnidadeMedida: 'UN' };
        const proximoProduto = { id: '9', codigo: '009', nome: 'Correia', codigoUnidadeMedida: 'M' };
        service.pesquisarProdutos.and.returnValues(
            of({ content: [primeiroProduto], totalElements: 2, page: 0, size: 1 }),
            of({ content: [proximoProduto], totalElements: 2, page: 1, size: 1 })
        );
        service.registrar.and.returnValue(of({ ...confirmacao, idProduto: proximoProduto.id }));

        component.pesquisarProdutos();
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Motor (UN)');
        component.formulario.controls.idProduto.setValue(primeiroProduto.id);
        component.pesquisarProdutos('', 1);
        component.registrar();

        expect(component.formulario.controls.idProduto.value).toBeNull();
        expect(service.registrar).not.toHaveBeenCalled();

        component.formulario.controls.idProduto.setValue(proximoProduto.id);
        component.registrar();

        expect(service.registrar).toHaveBeenCalledOnceWith({
            ...dados, idProduto: proximoProduto.id, chaveIdempotencia: jasmine.any(String)
        });
    });

    it('cancela a busca e limpa o produto quando o estabelecimento muda', () => {
        const respostaAnterior = new Subject<PaginaProdutosParaEntrada>();
        const produto = { id: dados.idProduto, codigo: '002', nome: 'Motor', codigoUnidadeMedida: 'UN' };
        const pagina = { content: [produto], totalElements: 1, page: 0, size: 20 };
        service.pesquisarProdutos.and.returnValues(respostaAnterior, of(pagina));

        component.pesquisarProdutos('  Motor  ');
        expect(service.pesquisarProdutos).toHaveBeenCalledWith('1', 'Motor', 0);
        expect(component.carregandoProdutos).toBeTrue();

        component.formulario.controls.idEstabelecimento.setValue('2');
        respostaAnterior.next(pagina);
        respostaAnterior.complete();

        expect(component.formulario.controls.idProduto.value).toBeNull();
        expect(component.paginaProdutos).toBeNull();
        expect(component.carregandoProdutos).toBeFalse();

        component.pesquisarProdutos('Motor');
        expect(service.pesquisarProdutos).toHaveBeenCalledWith('2', 'Motor', 0);
        expect(component.paginaProdutos).toEqual(pagina);
    });

    it('descarta a resposta anterior e separa as chaves ao trocar de organização', () => {
        const respostaAnterior = new Subject<EntradaEstoqueConfirmada>();
        service.registrar.and.returnValues(respostaAnterior, of(confirmacao));
        component.registrar();
        const chaveAnterior = service.registrar.calls.first().args[0].chaveIdempotencia;

        organizacao.next({ id: '20' });
        respostaAnterior.next(confirmacao);
        respostaAnterior.complete();

        expect(component.confirmacao).toBeNull();
        expect(component.salvando).toBeFalse();
        expect(component.formulario.getRawValue().idProduto).toBeNull();

        component.formulario.setValue(dados);
        component.registrar();
        expect(service.registrar.calls.mostRecent().args[0].chaveIdempotencia).not.toBe(chaveAnterior);
        expect(component.confirmacao).toEqual(confirmacao);
    });
});
