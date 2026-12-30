import {
    provideHttpClient
} from '@angular/common/http';
import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';
import {
    TestBed
} from '@angular/core/testing';

import {
    environment
} from 'environments/environment';

import {
    MarcaAtualizacao,
    MarcaDetalhe,
    MarcaLista
} from '../models/marca.model';
import {
    MarcaService
} from './marca.service';

describe('MarcaService', () => {
    let service: MarcaService;
    let httpTestingController: HttpTestingController;

    const url = `${environment.api}/cadastro/marca`;

    const marca: MarcaLista = {
        id: '5',
        nome: 'Marca Exemplo',
        status: 'ATIVO'
    };

    const detalhe: MarcaDetalhe = {
        ...marca,
        auditoria: {
            criadoEm: null,
            criadoPor: null,
            atualizadoEm: null,
            atualizadoPor: null,
            removidoEm: null,
            removidoPor: null
        }
    };

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                MarcaService,
                provideHttpClient(),
                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(MarcaService);
        httpTestingController =
            TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpTestingController.verify();
    });

    it('deve listar usando os filtros padrão', () => {
        service.listar().subscribe();

        const request = httpTestingController.expectOne(
            requisicao => requisicao.url === url
        );

        expect(request.request.method).toBe('GET');
        expect(request.request.params.get('page')).toBe('0');
        expect(request.request.params.get('size')).toBe('10');
        expect(request.request.params.get('status')).toBe('ATIVO');
        expect(request.request.params.get('sort')).toBe('id,desc');
        expect(request.request.params.has('filtro')).toBeFalse();

        request.flush({
            content: [marca],
            totalElements: 1
        });
    });

    it('deve listar marcas removidas com os filtros informados', () => {
        service.listar(
            2,
            20,
            'Marca',
            'REMOVIDO',
            'nome,asc'
        ).subscribe();

        const request = httpTestingController.expectOne(
            requisicao => requisicao.url === url
        );

        expect(request.request.method).toBe('GET');
        expect(request.request.params.get('page')).toBe('2');
        expect(request.request.params.get('size')).toBe('20');
        expect(request.request.params.get('filtro')).toBe('Marca');
        expect(request.request.params.get('status')).toBe('REMOVIDO');
        expect(request.request.params.get('sort')).toBe('nome,asc');

        request.flush({
            content: [],
            totalElements: 0
        });
    });

    it('deve cadastrar uma marca', () => {
        const dados = { nome: 'Marca Nova' };

        service.cadastrar(dados).subscribe();

        const request = httpTestingController.expectOne(url);
        expect(request.request.method).toBe('POST');
        expect(request.request.body).toEqual(dados);
        request.flush(detalhe);
    });

    it('deve atualizar uma marca', () => {
        const dados: MarcaAtualizacao = {
            id: '5',
            nome: 'Marca Atualizada'
        };

        service.atualizar(dados).subscribe();

        const request = httpTestingController.expectOne(url);
        expect(request.request.method).toBe('PUT');
        expect(request.request.body).toEqual(dados);
        request.flush({
            ...detalhe,
            nome: dados.nome
        });
    });

    it('deve consultar uma marca por id', () => {
        service.detalhar('5').subscribe();

        const request =
            httpTestingController.expectOne(`${url}/5`);

        expect(request.request.method).toBe('GET');
        request.flush(detalhe);
    });

    it('deve inativar e reativar uma marca por PUT', () => {
        service.inativar('5').subscribe();

        const inativar =
            httpTestingController.expectOne(`${url}/5/inativar`);

        expect(inativar.request.method).toBe('PUT');
        expect(inativar.request.body).toBeNull();
        inativar.flush({
            ...detalhe,
            status: 'INATIVO'
        });

        service.reativar('5').subscribe();

        const reativar =
            httpTestingController.expectOne(`${url}/5/reativar`);

        expect(reativar.request.method).toBe('PUT');
        expect(reativar.request.body).toBeNull();
        reativar.flush(detalhe);
    });

    it('deve excluir uma marca', () => {
        service.excluir('5').subscribe();

        const request =
            httpTestingController.expectOne(`${url}/5`);

        expect(request.request.method).toBe('DELETE');
        request.flush(null);
    });

    it('deve listar opções de marcas ativas', () => {
        service.listarOpcoes().subscribe();

        const request =
            httpTestingController.expectOne(`${url}/opcoes`);

        expect(request.request.method).toBe('GET');
        request.flush([marca]);
    });
});
