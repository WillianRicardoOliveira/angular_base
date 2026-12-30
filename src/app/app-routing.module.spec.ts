import {TestBed} from '@angular/core/testing';
import {ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot, UrlTree} from '@angular/router';
import {firstValueFrom, isObservable, of} from 'rxjs';

import {UsuarioAutenticadoService} from '@/core/autenticacao/services/usuario-autenticado.service';
import {ChavePermissao} from '@/core/autorizacao/models/chave-permissao';
import {AutorizacaoService} from '@/core/autorizacao/services/autorizacao.service';
import {ContextoOrganizacaoService} from '@/core/organizacao/services/contexto-organizacao.service';
import {ConfiguracaoInicialService} from '@/domain/configuracao/configuracao-inicial/services/configuracao-inicial.service';
import {AppRoutingModule} from './app-routing.module';

describe('Rota raiz', () => {
    const origem = jasmine.createSpy('retornarOrigem');
    const possuiPermissao = jasmine.createSpy('possuiPermissao');
    const consultar = jasmine.createSpy('consultar');
    const confirmarOrganizacaoPronta = jasmine.createSpy('confirmarOrganizacaoPronta');

    beforeEach(() => {
        origem.calls.reset();
        possuiPermissao.calls.reset();
        consultar.calls.reset();
        confirmarOrganizacaoPronta.calls.reset();

        TestBed.configureTestingModule({
            imports: [AppRoutingModule],
            providers: [
                {provide: UsuarioAutenticadoService, useValue: {retornarOrigem: origem}},
                {provide: AutorizacaoService, useValue: {possuiPermissao}},
                {provide: ConfiguracaoInicialService, useValue: {consultar}},
                {provide: ContextoOrganizacaoService, useValue: {confirmarOrganizacaoPronta, estaTrocandoOrganizacao: () => false}}
            ]
        });
    });

    it('direciona o operador autorizado da plataforma a lista de clientes', async () => {
        origem.and.returnValue('PLATAFORMA');
        possuiPermissao.and.returnValue(true);

        const resultado = await executarGuardRaiz();

        expect(resultado instanceof UrlTree).toBeTrue();
        expect(TestBed.inject(Router).serializeUrl(resultado as UrlTree)).toBe('/plataforma/organizacoes');
        expect(possuiPermissao).toHaveBeenCalledOnceWith(ChavePermissao.PlataformaTenantListar);
        expect(consultar).not.toHaveBeenCalled();
    });

    it('bloqueia a raiz para o operador da plataforma sem permissao de listagem', async () => {
        origem.and.returnValue('PLATAFORMA');
        possuiPermissao.and.returnValue(false);

        expect(await executarGuardRaiz()).toBeFalse();
        expect(consultar).not.toHaveBeenCalled();
    });

    it('mantem a configuracao inicial do tenant', async () => {
        origem.and.returnValue('TENANT');
        consultar.and.returnValue(of({proximaEtapa: null}));

        expect(await executarGuardRaiz()).toBeTrue();
        expect(consultar).toHaveBeenCalledTimes(1);
        expect(confirmarOrganizacaoPronta).toHaveBeenCalledTimes(1);
        expect(possuiPermissao).not.toHaveBeenCalled();
    });

    async function executarGuardRaiz() {
        const router = TestBed.inject(Router);
        const guard = router.config
            .find(rota => rota.path === '' && rota.children)
            ?.children?.find(rota => rota.path === '' && rota.pathMatch === 'full')
            ?.canActivate?.[0] as CanActivateFn | undefined;
        if (!guard) {
            throw new Error('Guard da rota raiz nao configurado.');
        }

        const resultado = TestBed.runInInjectionContext(() =>
            guard({} as ActivatedRouteSnapshot, {url: '/'} as RouterStateSnapshot));
        return isObservable(resultado) ? firstValueFrom(resultado) : resultado;
    }
});
