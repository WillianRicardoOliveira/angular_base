import { TestBed } from '@angular/core/testing';

import { simularLocalStorage } from '../../../../local-storage.testing';
import { TokenService } from './token.service';

describe('TokenService', () => {
    let service: TokenService;

    beforeEach(() => {
        simularLocalStorage();
        TestBed.configureTestingModule({});
        service = TestBed.inject(TokenService);
    });

    it('mantém JWT web somente em memória e remove as duas credenciais legadas', () => {
        service.salvarToken('antigo');
        service.salvarRefreshToken('anterior');
        const referencia = 'a'.repeat(43);
        service.salvarWeb('jwt-web', referencia);
        expect(localStorage.getItem('accessToken')).toBeNull();
        expect(localStorage.getItem('refreshToken')).toBeNull();
        expect(service.retornarToken()).toBe('jwt-web');
        expect(service.retornarRefreshToken()).toBe('');
        expect(service.possuiRefreshToken()).toBeTrue();
        const aba = new TokenService();
        expect(aba.referenciaWeb).toBe(referencia);
        expect(aba.retornarToken()).toBe('');
        aba.salvarWeb('novo', 'b'.repeat(43));
        expect(service.retornarToken()).toBe('');
        aba.excluirTokens();
        expect(service.possuiRefreshToken()).toBeFalse();
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    it('preserva somente a referência de saída até confirmação e não reativa a sessão', () => {
        const referencia = 'a'.repeat(43);
        service.salvarWeb('jwt', referencia);
        service.excluirTokens();
        const novaAba = new TokenService();
        expect(novaAba.saidaPendente).toBe(referencia);
        expect(novaAba.referenciaWeb).toBe('');
        expect(novaAba.possuiRefreshToken()).toBeFalse();
        expect(() => service.salvarWeb('tardio', referencia)).toThrowError('Sessão encerrada.');
        expect(novaAba.saidaPendente).toBe(referencia);
        novaAba.confirmarSaida(referencia);
        expect(() => service.salvarWeb('tardio', referencia)).toThrowError('Sessão encerrada.');
        expect(service.retornarToken()).toBe('');
        expect(service.saidaPendente).toBe('');
        expect(service.versaoWeb).not.toBe('');
    });

    it('ignora confirmação de saída anterior após outro login', () => {
        const nova = 'b'.repeat(43);
        service.salvarWeb('novo', nova);
        new TokenService().confirmarSaida('a'.repeat(43));
        expect(service.referenciaWeb).toBe(nova);
        expect(service.retornarToken()).toBe('novo');
    });

    it('deve salvar e retornar o access token', () => {
        service.salvarToken('access-token');

        expect(service.retornarToken()).toBe('access-token');
        expect(service.possuiToken()).toBeTrue();
    });

    it('deve salvar e retornar o refresh token', () => {
        service.salvarRefreshToken('refresh-token');

        expect(service.retornarRefreshToken()).toBe('refresh-token');
        expect(service.possuiRefreshToken()).toBeTrue();
    });

    it('deve excluir o access token', () => {
        service.salvarToken('access-token');

        service.excluirToken();

        expect(service.retornarToken()).toBe('');
        expect(service.possuiToken()).toBeFalse();
    });

    it('deve excluir o refresh token', () => {
        service.salvarRefreshToken('refresh-token');

        service.excluirRefreshToken();

        expect(service.retornarRefreshToken()).toBe('');
        expect(service.possuiRefreshToken()).toBeFalse();
    });

    it('deve excluir todos os tokens', () => {
        service.salvarToken('access-token');
        service.salvarRefreshToken('refresh-token');

        service.excluirTokens();

        expect(service.possuiToken()).toBeFalse();
        expect(service.possuiRefreshToken()).toBeFalse();
    });
});
