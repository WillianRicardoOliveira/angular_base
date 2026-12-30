import type {Router} from '@angular/router';
import {capturarConvite, destinoLogin, obterConvite, voltarDoLogin} from './retorno-convite';

describe('Retorno de convite', () => {
    const rota = '/convites/organizacao/aceitar';
    const token = 'a'.repeat(43);
    const router = {currentNavigation: () => null} as unknown as Router;

    function janela(sufixo: string, protocolo = 'https:') {
        const replaceState = jasmine.createSpy('replaceState');
        const location = new URL(protocolo + '//erp.invalid' + rota + sufixo);
        const alvo = {location, history: {state: null, replaceState}} as unknown as Window;
        return {alvo, replaceState};
    }

    for (const prefixo of ['#', '?']) {
        it('remove e consome uma vez o convite ' + prefixo, () => {
            const {alvo, replaceState} = janela(prefixo + 'token=' + token);
            capturarConvite(alvo);
            expect(replaceState).toHaveBeenCalledOnceWith(null, '', rota);
            expect(obterConvite(router)).toBe(token);
            expect(obterConvite(router)).toBe('');
        });
    }

    it('recusa token ambiguo, malformado, HTTP ou falha na limpeza', () => {
        for (const sufixo of ['#token=x', '#token=' + token + '&token=' + token,
            '?token=' + token + '#token=' + token, '#token=' + token + '&extra=1']) {
            capturarConvite(janela(sufixo).alvo);
            expect(obterConvite(router)).toBe('');
        }
        capturarConvite(janela('?token=' + token, 'http:').alvo);
        expect(obterConvite(router)).toBe('');
        const {alvo, replaceState} = janela('#token=' + token);
        replaceState.and.throwError('recusado');
        capturarConvite(alvo);
        expect(obterConvite(router)).toBe('');
    });

    it('nao transfere token para outro destino ou para a URL de retorno', () => {
        const navigateByUrl = jasmine.createSpy('navigateByUrl');
        voltarDoLogin({navigateByUrl} as unknown as Router, '/outra', token);
        expect(navigateByUrl).toHaveBeenCalledOnceWith('/outra');
        expect(destinoLogin(rota + '?token=' + token)).toBe(rota);
        expect(destinoLogin('//externo.invalid')).toBe('/');
    });
});
