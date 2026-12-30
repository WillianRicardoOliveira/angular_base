import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, ParamMap } from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';

import { ChavePermissao } from '@/core/autorizacao/models/chave-permissao';
import { AutorizacaoService } from '@/core/autorizacao/services/autorizacao.service';
import { ContextoOrganizacaoService } from '@/core/organizacao/services/contexto-organizacao.service';
import { ConsultaEstoqueService, MovimentoEstoque, PaginaMovimentosEstoque, SaldoEstoque } from '../services/consulta-estoque.service';
import { EntradaEstoqueService, EstornoEstoqueConfirmado } from '../services/entrada-estoque.service';
import { SaldoEstoqueComponent } from './saldo-estoque.component';

describe('SaldoEstoqueComponent', () => {
    let fixture: ComponentFixture<SaldoEstoqueComponent>;
    let component: SaldoEstoqueComponent;
    let service: jasmine.SpyObj<ConsultaEstoqueService>;
    let entradas: jasmine.SpyObj<EntradaEstoqueService>;
    let autorizacao: jasmine.SpyObj<AutorizacaoService>;
    let organizacao: BehaviorSubject<{ id: string }>;
    let rota: { snapshot: { queryParamMap: ParamMap } };

    const selecao = { idEstabelecimento: '1', idProduto: '2' };
    const saldo: SaldoEstoque = {
        ...selecao,
        idUnidadeMedida: '3',
        codigoUnidadeMedida: 'KG',
        saldoFisico: '1234567890123.123456'
    };

    const historico: PaginaMovimentosEstoque = {
        content: [{
            id: '4',
            tipo: 'ESTORNO',
            entradaEstornada: false,
            quantidade: '1.250000',
            idUnidadeMedida: '3',
            idUsuario: '5',
            referenciaOrigem: null,
            idMovimentoOriginal: '6',
            motivoEstorno: 'Recebimento cancelado',
            registradoEm: '2026-12-11T10:00:00'
        }],
        totalElements: 1,
        page: 0,
        size: 20
    };

    beforeEach(() => {
        organizacao = new BehaviorSubject({ id: '10' });
        rota = { snapshot: { queryParamMap: convertToParamMap({}) } };
        service = jasmine.createSpyObj<ConsultaEstoqueService>(
            'ConsultaEstoqueService', ['listarEstabelecimentos', 'pesquisarProdutos', 'consultarSaldo', 'consultarHistorico']
        );
        service.listarEstabelecimentos.and.returnValue(of([{ id: selecao.idEstabelecimento, nome: 'Matriz' }]));

        entradas = jasmine.createSpyObj<EntradaEstoqueService>('EntradaEstoqueService', ['estornar']);
        autorizacao = jasmine.createSpyObj<AutorizacaoService>('AutorizacaoService', ['possuiPermissao']);
        autorizacao.possuiPermissao.and.returnValue(false);

        TestBed.configureTestingModule({
            imports: [SaldoEstoqueComponent],
            providers: [
                { provide: ConsultaEstoqueService, useValue: service },
                { provide: ActivatedRoute, useValue: rota },
                { provide: EntradaEstoqueService, useValue: entradas },
                { provide: AutorizacaoService, useValue: autorizacao },
                { provide: ContextoOrganizacaoService, useValue: {
                    retornarOrganizacaoProntaObservable: () => organizacao.asObservable()
                } }
            ]
        });
        fixture = TestBed.createComponent(SaldoEstoqueComponent);
        component = fixture.componentInstance;
        component.formulario.setValue(selecao);
    });

    it('seleciona o destino do atalho apenas depois de a API confirmar o saldo', () => {
        const resposta = new Subject<SaldoEstoque>();
        service.consultarSaldo.and.returnValue(resposta);
        service.consultarHistorico.and.returnValue(of(historico));
        rota.snapshot.queryParamMap = convertToParamMap({
            idOrganizacao: '10',
            idEstabelecimento: String(selecao.idEstabelecimento), idProduto: String(selecao.idProduto)
        });

        fixture.destroy();
        fixture = TestBed.createComponent(SaldoEstoqueComponent);
        component = fixture.componentInstance;

        expect(service.consultarSaldo).toHaveBeenCalledOnceWith(selecao.idEstabelecimento, selecao.idProduto);
        expect(component.formulario.getRawValue()).toEqual({ idEstabelecimento: null, idProduto: null });
        expect(service.consultarHistorico).not.toHaveBeenCalled();

        resposta.next(saldo);
        resposta.complete();

        expect(component.formulario.getRawValue()).toEqual(selecao);
        expect(component.saldo).toEqual(saldo);
        expect(service.consultarHistorico).toHaveBeenCalledOnceWith(selecao.idEstabelecimento, selecao.idProduto, 0);
    });

    for (const idOrganizacao of [undefined, '20']) {
        it(`ignora o atalho com ${idOrganizacao ? 'outra organização' : 'organização ausente'}`, () => {
            rota.snapshot.queryParamMap = convertToParamMap({
                ...(idOrganizacao ? { idOrganizacao } : {}),
                idEstabelecimento: String(selecao.idEstabelecimento),
                idProduto: String(selecao.idProduto)
            });

            fixture.destroy();
            fixture = TestBed.createComponent(SaldoEstoqueComponent);
            component = fixture.componentInstance;

            expect(service.consultarSaldo).not.toHaveBeenCalled();
            expect(service.consultarHistorico).not.toHaveBeenCalled();
            expect(component.formulario.getRawValue()).toEqual({ idEstabelecimento: null, idProduto: null });
        });
    }

    it('não consulta o saldo de um estabelecimento sugerido fora da lista autorizada', () => {
        rota.snapshot.queryParamMap = convertToParamMap({ idOrganizacao: '10', idEstabelecimento: '99', idProduto: '2' });

        fixture.destroy();
        fixture = TestBed.createComponent(SaldoEstoqueComponent);
        component = fixture.componentInstance;

        expect(service.consultarSaldo).not.toHaveBeenCalled();
        expect(service.consultarHistorico).not.toHaveBeenCalled();
        expect(component.formulario.getRawValue()).toEqual({ idEstabelecimento: null, idProduto: null });
    });

    it('mantém o filtro aplicado na paginação e reinicia a página em uma nova busca', () => {
        service.pesquisarProdutos.and.returnValue(of({ content: [], totalElements: 21, page: 0, size: 20 }));

        component.pesquisarProdutos('  Motor  ');
        component.pesquisarProdutos('Correia', 1);
        component.pesquisarProdutos('Correia', 0);
        component.pesquisarProdutos('Correia');

        expect(service.pesquisarProdutos.calls.allArgs()).toEqual([
            [selecao.idEstabelecimento, 'Motor', 0],
            [selecao.idEstabelecimento, 'Motor', 1],
            [selecao.idEstabelecimento, 'Motor', 0],
            [selecao.idEstabelecimento, 'Correia', 0]
        ]);
    });

    it('limpa a seleção, o saldo e o histórico ao trocar de página de produtos', () => {
        service.pesquisarProdutos.and.returnValues(
            of({ content: [{ id: selecao.idProduto, codigo: '002', nome: 'Motor', codigoUnidadeMedida: 'UN' }], totalElements: 2, page: 0, size: 1 }),
            of({ content: [{ id: '9', codigo: '009', nome: 'Correia', codigoUnidadeMedida: 'M' }], totalElements: 2, page: 1, size: 1 })
        );
        service.consultarSaldo.and.returnValue(of(saldo));
        service.consultarHistorico.and.returnValue(of(historico));

        component.pesquisarProdutos();
        component.formulario.controls.idProduto.setValue(selecao.idProduto);
        component.consultar();
        expect(component.saldo).toEqual(saldo);
        expect(component.historico).toEqual(historico);

        component.pesquisarProdutos('', 1);
        component.consultar();

        expect(component.formulario.controls.idProduto.value).toBeNull();
        expect(component.saldo).toBeNull();
        expect(component.historico).toBeNull();
        expect(service.consultarSaldo).toHaveBeenCalledTimes(1);
        expect(service.consultarHistorico).toHaveBeenCalledTimes(1);
    });

    it('mantém a referência aplicada ao paginar e limpa o filtro ao trocar de produto', () => {
        const { idEstabelecimento, idProduto } = selecao;
        const outroProduto = '9';
        service.consultarHistorico.and.returnValue(of(historico));

        component.filtroReferencia.setValue('  NF 123  ');
        component.filtrarHistorico();
        component.filtroReferencia.setValue('NF 456');
        component.carregarHistorico(1);
        component.formulario.controls.idProduto.setValue(outroProduto);
        component.carregarHistorico(0);

        expect(service.consultarHistorico.calls.allArgs()).toEqual([
            [idEstabelecimento, idProduto, 0, undefined, 'NF 123'],
            [idEstabelecimento, idProduto, 1, undefined, 'NF 123'],
            [idEstabelecimento, outroProduto, 0]
        ]);
        expect(component.filtroReferencia.value).toBe('');
    });

    it('exibe o erro e bloqueia a consulta quando o período está invertido', () => {
        component.filtroDataInicial.setValue('2026-12-11');
        component.filtroDataFinal.setValue('2026-12-01');
        component.filtrarHistorico();
        fixture.detectChanges();

        const tela: HTMLElement = fixture.nativeElement;
        const filtro = tela.querySelector<HTMLInputElement>('#historico-data-inicial')
            ?.closest('form')?.querySelector<HTMLButtonElement>('button[type="submit"]');
        expect(tela.querySelector('#historico-periodo-invalido')?.textContent)
            .toContain('A data inicial deve ser anterior ou igual à data final.');
        expect(filtro?.disabled).toBeTrue();
        expect(service.consultarHistorico).not.toHaveBeenCalled();
    });

    it('mantém o período aplicado ao paginar e limpa as datas ao trocar de produto', () => {
        const { idEstabelecimento, idProduto } = selecao;
        service.consultarHistorico.and.returnValue(of(historico));

        component.filtroReferencia.setValue('NF 123');
        component.filtroDataInicial.setValue('2026-12-01');
        component.filtroDataFinal.setValue('2026-12-11');
        component.filtrarHistorico();
        component.filtroDataFinal.setValue('2026-12-12');
        component.carregarHistorico(1);
        component.formulario.controls.idProduto.setValue('9');
        component.carregarHistorico(0);

        expect(service.consultarHistorico.calls.allArgs()).toEqual([
            [idEstabelecimento, idProduto, 0, undefined, 'NF 123', '2026-12-01', '2026-12-11'],
            [idEstabelecimento, idProduto, 1, undefined, 'NF 123', '2026-12-01', '2026-12-11'],
            [idEstabelecimento, '9', 0]
        ]);
        expect(component.filtroDataInicial.value).toBe('');
        expect(component.filtroDataFinal.value).toBe('');
    });

    it('exporta apenas a página atual com quantidade textual e referência protegida', async () => {
        const movimento: MovimentoEstoque = {
            ...historico.content[0], tipo: 'ENTRADA', quantidade: '1234567890123.123456',
            referenciaOrigem: '=1+1;"documento"', idMovimentoOriginal: null, motivoEstorno: null
        };
        component.historico = { content: [movimento], totalElements: 3, page: 1, size: 1 };
        const criarUrl = spyOn(URL, 'createObjectURL').and.returnValue('blob:historico-teste');
        let nomeArquivo = '';
        spyOn(HTMLAnchorElement.prototype, 'click').and.callFake(function (this: HTMLAnchorElement) {
            nomeArquivo = this.download;
        });

        component.exportarHistoricoCsv();

        expect(nomeArquivo).toBe('historico-estoque-pagina-2.csv');
        expect(criarUrl).toHaveBeenCalledTimes(1);
        const arquivo = criarUrl.calls.mostRecent().args[0] as Blob;
        const linhas = (await arquivo.text()).split('\r\n');
        expect(linhas.length).toBe(2);
        expect(linhas[0]).toContain('"Referência de origem"');
        expect(linhas[1]).toContain('"1234567890123.123456"');
        expect(linhas[1]).toContain(`"'=1+1;""documento"""`);
    });

    it('exibe o saldo decimal com a precisão retornada pelo backend', () => {
        service.consultarSaldo.and.returnValue(of(saldo));
        service.consultarHistorico.and.returnValue(of(historico));

        component.consultar();
        fixture.detectChanges();

        expect(service.consultarSaldo).toHaveBeenCalledWith(selecao.idEstabelecimento, selecao.idProduto);
        expect(fixture.nativeElement.textContent).toContain(`${saldo.saldoFisico} ${saldo.codigoUnidadeMedida}`);
        expect(service.consultarHistorico).toHaveBeenCalledWith(selecao.idEstabelecimento, selecao.idProduto, 0);
        expect(fixture.nativeElement.textContent).toContain('Entrada 6. Recebimento cancelado');
        expect(fixture.nativeElement.textContent).toContain('1.250000');
    });

    it('exige permissão e motivo, preserva a chave no reenvio e atualiza a consulta', () => {
        const entrada: MovimentoEstoque = {
            ...historico.content[0], id: '6', tipo: 'ENTRADA',
            idMovimentoOriginal: null, motivoEstorno: null, referenciaOrigem: 'Documento 3'
        };
        service.consultarSaldo.and.returnValue(of(saldo));
        service.consultarHistorico.and.returnValues(of({ ...historico, content: [entrada] }), of(historico));
        entradas.estornar.and.returnValues(
            throwError(() => new HttpErrorResponse({ status: 403 })),
            throwError(() => new HttpErrorResponse({ status: 0 })),
            of({
                ...selecao, id: '4', idMovimentoOriginal: entrada.id, idUnidadeMedida: '3',
                quantidade: '1.250000', motivoEstorno: 'Ajuste de lançamento', registradoEm: '2026-12-11T10:00:00'
            })
        );

        component.consultar();
        component.iniciarEstorno(entrada.id);
        expect(component.entradaParaEstorno).toBeNull();

        autorizacao.possuiPermissao.and.callFake(chave => chave === ChavePermissao.EstoqueEntradaEstornar);
        component.iniciarEstorno(entrada.id);
        component.confirmarEstorno();
        expect(entradas.estornar).not.toHaveBeenCalled();

        component.motivoEstorno.setValue('Ajuste de lançamento');
        component.confirmarEstorno();
        expect(component.erroEstorno).toContain('O estorno foi rejeitado');
        expect(component.erroEstorno).not.toContain('Reenvie');
        component.confirmarEstorno();
        expect(component.erroEstorno).toContain('Reenvie o mesmo motivo nesta tela');
        expect(component.motivoEstorno.value).toBe('Ajuste de lançamento');
        component.confirmarEstorno();

        expect(entradas.estornar).toHaveBeenCalledTimes(3);
        const primeiraTentativa = entradas.estornar.calls.first().args;
        expect(primeiraTentativa).toEqual([entrada.id, {
            motivo: 'Ajuste de lançamento', chaveIdempotencia: jasmine.any(String)
        }]);
        expect(entradas.estornar.calls.argsFor(1)).toEqual(primeiraTentativa);
        expect(entradas.estornar.calls.mostRecent().args).toEqual(primeiraTentativa);
        expect(service.consultarSaldo).toHaveBeenCalledTimes(2);
        expect(service.consultarHistorico).toHaveBeenCalledTimes(2);
        expect(component.entradaParaEstorno).toBeNull();
        expect(component.historico).toEqual(historico);
    });

    it('bloqueia a troca de seleção durante o estorno e libera os controles após a resposta', () => {
        const entrada: MovimentoEstoque = {
            ...historico.content[0], id: '6', tipo: 'ENTRADA',
            idMovimentoOriginal: null, motivoEstorno: null, referenciaOrigem: 'Documento 3'
        };
        const resposta = new Subject<EstornoEstoqueConfirmado>();
        autorizacao.possuiPermissao.and.callFake(chave => chave === ChavePermissao.EstoqueEntradaEstornar);
        service.consultarSaldo.and.returnValue(of(saldo));
        service.consultarHistorico.and.returnValue(of({ ...historico, content: [entrada] }));
        entradas.estornar.and.returnValue(resposta);

        component.consultar();
        component.iniciarEstorno(entrada.id);
        component.motivoEstorno.setValue('Ajuste de lançamento');
        fixture.detectChanges();
        component.confirmarEstorno();
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();

        const tela: HTMLElement = fixture.nativeElement;
        const estabelecimento = tela.querySelector<HTMLSelectElement>('#saldo-estabelecimento');
        const produtos = tela.querySelector<HTMLFieldSetElement>('form fieldset');
        const consultar = tela.querySelector<HTMLButtonElement>('form button[type="submit"]');
        expect(estabelecimento?.disabled).toBeTrue();
        expect(produtos?.disabled).toBeTrue();
        expect(consultar?.disabled).toBeTrue();

        resposta.error(new HttpErrorResponse({ status: 403 }));
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();

        expect(estabelecimento?.disabled).toBeFalse();
        expect(produtos?.disabled).toBeFalse();
        expect(consultar?.disabled).toBeFalse();
    });

    it('exibe a entrada como já estornada quando o estorno está fora da página', () => {
        const entrada: MovimentoEstoque = {
            ...historico.content[0], id: '6', tipo: 'ENTRADA', entradaEstornada: true,
            idMovimentoOriginal: null, motivoEstorno: null, referenciaOrigem: 'Documento 3'
        };
        autorizacao.possuiPermissao.and.callFake(chave => chave === ChavePermissao.EstoqueEntradaEstornar);
        service.consultarSaldo.and.returnValue(of(saldo));
        service.consultarHistorico.and.returnValue(of({ content: [entrada], totalElements: 2, page: 1, size: 1 }));

        component.consultar();
        fixture.detectChanges();

        const tela: HTMLElement = fixture.nativeElement;
        expect(tela.textContent).toContain('Já estornada');
        expect(tela.querySelector('[aria-label="Estornar entrada 6"]')).toBeNull();
        component.iniciarEstorno(entrada.id);
        expect(component.entradaParaEstorno).toBeNull();
        expect(entradas.estornar).not.toHaveBeenCalled();
    });

    it('cancela a consulta pendente e limpa a seleção ao trocar de organização', () => {
        const respostaAnterior = new Subject<SaldoEstoque>();
        service.consultarSaldo.and.returnValue(respostaAnterior);
        const historicoAnterior = new Subject<PaginaMovimentosEstoque>();
        service.consultarHistorico.and.returnValue(historicoAnterior);

        component.consultar();
        expect(component.carregandoSaldo).toBeTrue();

        organizacao.next({ id: '20' });
        respostaAnterior.next(saldo);
        respostaAnterior.complete();
        historicoAnterior.next(historico);
        historicoAnterior.complete();
        fixture.detectChanges();

        expect(component.formulario.getRawValue()).toEqual({ idEstabelecimento: null, idProduto: null });
        expect(component.carregandoSaldo).toBeFalse();
        expect(component.saldo).toBeNull();
        expect(component.historico).toBeNull();
        expect(component.carregandoHistorico).toBeFalse();
        expect(fixture.nativeElement.textContent).not.toContain('Recebimento cancelado');
        expect(fixture.nativeElement.textContent).not.toContain(saldo.saldoFisico);
    });
});
