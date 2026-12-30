import {provideHttpClient} from '@angular/common/http';
import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';

import {TokenJwt} from '@/core/autenticacao/models/token-jwt.model';
import {TokenService} from '@/core/autenticacao/services/token.service';
import {UsuarioAutenticadoService} from '@/core/autenticacao/services/usuario-autenticado.service';
import {ContextoOrganizacaoService} from '@/core/organizacao/services/contexto-organizacao.service';
import {environment} from 'environments/environment';

import {AutenticacaoService} from './autenticacao.service';

describe('AutenticacaoService', () => {
    let service: AutenticacaoService;
    let httpTestingController: HttpTestingController;

    let usuarioAutenticadoServiceMock:
        jasmine.SpyObj<UsuarioAutenticadoService>;

    let tokenServiceMock:
        jasmine.SpyObj<TokenService>;

    let contextoOrganizacaoServiceMock:
        jasmine.SpyObj<ContextoOrganizacaoService>;

    beforeEach(() => {
        usuarioAutenticadoServiceMock =
            jasmine.createSpyObj<UsuarioAutenticadoService>(
                'UsuarioAutenticadoService',
                [
                    'salvarTokens',
                    'sessaoAtual',
                    'retornarGeracaoSessao',
                    'logout'
                ]
            );

        tokenServiceMock =
            jasmine.createSpyObj<TokenService>(
                'TokenService',
                ['retornarRefreshToken', 'retornarToken', 'confirmarSaida']
            );

        contextoOrganizacaoServiceMock =
            jasmine.createSpyObj<ContextoOrganizacaoService>(
                'ContextoOrganizacaoService',
                ['limpar', 'foiCarregado']
            );

        usuarioAutenticadoServiceMock.retornarGeracaoSessao.and.returnValue(1);
        usuarioAutenticadoServiceMock.sessaoAtual.and.callFake(
            geracao => geracao === usuarioAutenticadoServiceMock.retornarGeracaoSessao()
        );
        tokenServiceMock.retornarRefreshToken.and.returnValue(
            'refresh-token-atual'
        );

        TestBed.configureTestingModule({
            providers: [
                AutenticacaoService,
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: UsuarioAutenticadoService,
                    useValue: usuarioAutenticadoServiceMock
                },
                {
                    provide: TokenService,
                    useValue: tokenServiceMock
                },
                {
                    provide: ContextoOrganizacaoService,
                    useValue: contextoOrganizacaoServiceMock
                }
            ]
        });

        service = TestBed.inject(AutenticacaoService);
        httpTestingController = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpTestingController.verify();
    });

    it('deve ser criado', () => {
        expect(service).toBeTruthy();
    });

    const apiWeb = 'https://erp.invalid';
    const referencia = 'a'.repeat(43);

    function marcarSaida(): void {
        Object.defineProperty(tokenServiceMock, 'referenciaWeb', {value: '', configurable: true});
        Object.defineProperty(tokenServiceMock, 'saidaPendente', {value: referencia, configurable: true});
        Object.defineProperty(tokenServiceMock, 'versaoWeb', {value: 'fim:' + referencia, configurable: true});
    }

    function prepararWeb(ref = ''): void {
        Object.defineProperty(service, 'paginaSegura', {value: true, configurable: true});
        Object.defineProperty(service, 'api', {value: apiWeb, configurable: true});
        Object.defineProperty(tokenServiceMock, 'referenciaWeb', {value: ref, configurable: true});
        tokenServiceMock.retornarRefreshToken.and.returnValue('');
        spyOn(navigator.locks, 'request').and.callFake(((nome: string, executar: () => Promise<void>) => {
            expect(nome).toBe('erp-sessao-web');
            return executar();
        }) as unknown as typeof navigator.locks.request);
    }

    it('deve autenticar e salvar os tokens recebidos', () => {
        prepararWeb();
        const tokens: TokenJwt = {
            token: 'access-token',
            referencia
        };

        service
            .login('usuario@empresa.com', 'senha')
            .subscribe((response) => {
                expect(response).toEqual(tokens);
            });

        const request = httpTestingController.expectOne(
            `${apiWeb}/login/web`
        );

        expect(request.request.method).toBe('POST');
        expect(request.request.body).toEqual({
            email: 'usuario@empresa.com',
            senha: 'senha'
        });

        request.flush(tokens);

        expect(
            usuarioAutenticadoServiceMock.salvarTokens
        ).toHaveBeenCalledOnceWith(tokens);

        expect(
            contextoOrganizacaoServiceMock.limpar
        ).not.toHaveBeenCalled();
    });

    it('deve autenticar por SSO e salvar os tokens recebidos', () => {
        prepararWeb();
        const tokens: TokenJwt = {
            token: 'access-token-sso',
            referencia
        };

        service
            .loginSso('token-do-provedor-sso')
            .subscribe((response) => {
                expect(response).toEqual(tokens);
            });

        const request = httpTestingController.expectOne(
            `${apiWeb}/login/web/sso`
        );

        expect(request.request.method).toBe('POST');
        expect(request.request.body).toEqual({
            token: 'token-do-provedor-sso'
        });

        request.flush(tokens);

        expect(
            usuarioAutenticadoServiceMock.salvarTokens
        ).toHaveBeenCalledOnceWith(tokens);

        expect(
            contextoOrganizacaoServiceMock.limpar
        ).not.toHaveBeenCalled();
    });

    it('não substitui uma referência ativa por um novo login', () => {
        prepararWeb(referencia);
        const erro = jasmine.createSpy();
        service.login('teste@example.invalid', 'sintetico').subscribe({error: erro});
        expect(erro).toHaveBeenCalled();
        httpTestingController.expectNone(apiWeb + '/login/web');
    });

    for (const paginaSegura of [true, false]) {
        it('bloqueia HTTP na página ou na API antes de transmitir a senha, página segura=' + paginaSegura, () => {
            Object.defineProperty(service, 'paginaSegura', {value: paginaSegura});
            Object.defineProperty(service, 'api', {value: paginaSegura ? 'http://erp.invalid' : apiWeb});
            const erro = jasmine.createSpy();
            service.login('teste@example.invalid', 'sintetico').subscribe({error: erro});
            expect(erro).toHaveBeenCalled();
            httpTestingController.expectNone(() => true);
        });
    }

    it('recusa a operação quando o navegador não oferece Web Locks', () => {
        Object.defineProperty(service, 'paginaSegura', {value: true, configurable: true});
        Object.defineProperty(service, 'api', {value: apiWeb});
        spyOnProperty(navigator, 'locks', 'get').and.returnValue(undefined as unknown as LockManager);
        const erro = jasmine.createSpy();
        service.login('teste@example.invalid', 'sintetico').subscribe({error: erro});
        expect(erro).toHaveBeenCalled();
        httpTestingController.expectNone(apiWeb + '/login/web');
    });

    it('revalida a versão após aguardar outra aba mesmo se voltou ao estado vazio', async () => {
        Object.defineProperty(service, 'paginaSegura', {value: true, configurable: true});
        Object.defineProperty(service, 'api', {value: apiWeb});
        let liberar!: () => Promise<void>;
        spyOn(navigator.locks, 'request').and.callFake(((nome: string, acao: () => Promise<void>) => {
            liberar = acao;
            return Promise.resolve();
        }) as unknown as typeof navigator.locks.request);
        const next = jasmine.createSpy('next');
        const complete = jasmine.createSpy('complete');
        const assinatura = service.login('teste@example.invalid', 'sintetico')
            .subscribe({next, error: fail, complete});
        Object.defineProperty(tokenServiceMock, 'versaoWeb', {value: 'fim:outra'});
        try {
            const conclusao = liberar();
            httpTestingController.expectNone(apiWeb + '/login/web');
            await conclusao;
            expect(next).not.toHaveBeenCalled();
            expect(complete).toHaveBeenCalledTimes(1);
        } finally {
            assinatura.unsubscribe();
        }
    });

    it('restaura sem divulgar cookies', () => {
        prepararWeb(referencia);
        service.restaurar().subscribe();
        const pedido = httpTestingController.expectOne(apiWeb + '/login/web/refresh');
        expect(pedido.request.withCredentials).toBeTrue();
        expect(pedido.request.headers.get('X-ERP-Web')).toBe('1');
        expect(pedido.request.body).toEqual({referencia});
        pedido.flush({token: 'jwt', referencia});
        expect(usuarioAutenticadoServiceMock.salvarTokens).toHaveBeenCalledOnceWith({token: 'jwt', referencia}, false);
    });

    for (const obsoleta of [false, true]) {
        const cenario = obsoleta
            ? 'preserva a nova sessão após 401 tardio na restauração'
            : 'encerra a sessão vigente e limpa a organização após 401 na restauração';

        it(cenario, () => {
            prepararWeb(referencia);
            const next = jasmine.createSpy('next');
            const complete = jasmine.createSpy('complete');
            service.restaurar().subscribe({next, error: fail, complete});

            const pedido = httpTestingController.expectOne(apiWeb + '/login/web/refresh');
            if (obsoleta) {
                usuarioAutenticadoServiceMock.retornarGeracaoSessao.and.returnValue(2);
            }
            pedido.flush(null, {status: 401, statusText: 'Unauthorized'});

            if (obsoleta) {
                expect(next).not.toHaveBeenCalled();
                expect(usuarioAutenticadoServiceMock.logout).not.toHaveBeenCalled();
                expect(contextoOrganizacaoServiceMock.limpar).not.toHaveBeenCalled();
            } else {
                expect(next).toHaveBeenCalledOnceWith(undefined);
                expect(usuarioAutenticadoServiceMock.logout).toHaveBeenCalledTimes(1);
                expect(contextoOrganizacaoServiceMock.limpar).toHaveBeenCalledTimes(1);
            }
            expect(complete).toHaveBeenCalledTimes(1);
            expect(usuarioAutenticadoServiceMock.salvarTokens).not.toHaveBeenCalled();
            expect(tokenServiceMock.confirmarSaida).not.toHaveBeenCalled();
        });
    }

    it('descarta renovação tardia de outra sessão', () => {
        prepararWeb(referencia);
        service.renovarToken().subscribe({next: () => fail('resposta obsoleta')});
        const pedido = httpTestingController.expectOne(apiWeb + '/login/web/refresh');
        Object.defineProperty(tokenServiceMock, 'referenciaWeb', {value: 'b'.repeat(43)});
        pedido.flush({token: 'antigo', referencia});
        expect(usuarioAutenticadoServiceMock.salvarTokens).not.toHaveBeenCalled();
    });

    it('rejeita troca de referência sem fallback ao legado', () => {
        prepararWeb(referencia);
        const erro = jasmine.createSpy();
        service.renovarToken().subscribe({error: erro});
        httpTestingController.expectOne(apiWeb + '/login/web/refresh')
            .flush({token: 'outro', referencia: 'b'.repeat(43)});
        expect(erro).toHaveBeenCalled();
        expect(usuarioAutenticadoServiceMock.salvarTokens).not.toHaveBeenCalled();
    });

    it('envia apenas a referência capturada e ignora logout tardio', () => {
        prepararWeb(referencia);
        service.logout().subscribe({next: () => fail('logout obsoleto')});
        expect(usuarioAutenticadoServiceMock.logout).toHaveBeenCalled();
        const pedido = httpTestingController.expectOne(apiWeb + '/login/web/logout');
        expect(pedido.request.body).toEqual({referencia});
        expect(pedido.request.withCredentials).toBeTrue();
        usuarioAutenticadoServiceMock.retornarGeracaoSessao.and.returnValue(2);
        pedido.flush(null, {status: 204, statusText: 'No Content'});
        expect(tokenServiceMock.confirmarSaida).not.toHaveBeenCalled();
    });

    it('retoma logout após perda de resposta sem restaurar a sessão', () => {
        prepararWeb();
        marcarSaida();
        service.restaurar().subscribe();
        const pedido = httpTestingController.expectOne(apiWeb + '/login/web/logout');
        expect(pedido.request.body).toEqual({referencia});
        pedido.flush(null, {status: 204, statusText: 'No Content'});
        expect(tokenServiceMock.confirmarSaida).toHaveBeenCalledOnceWith(referencia);
        expect(usuarioAutenticadoServiceMock.salvarTokens).not.toHaveBeenCalled();
    });

    it('preserva saída inconclusiva e impede novo login quando o servidor falha', () => {
        prepararWeb();
        marcarSaida();
        const erro = jasmine.createSpy();
        service.login('teste@example.invalid', 'sintetico').subscribe({error: erro});
        httpTestingController.expectOne(apiWeb + '/login/web/logout')
            .flush(null, {status: 503, statusText: 'Indisponível'});
        expect(erro).toHaveBeenCalled();
        expect(tokenServiceMock.confirmarSaida).not.toHaveBeenCalled();
        httpTestingController.expectNone(apiWeb + '/login/web');
    });

    it('permite autenticação explícita sem declarar logout confirmado se a prova expirou', () => {
        prepararWeb();
        marcarSaida();
        service.login('teste@example.invalid', 'sintetico').subscribe();
        httpTestingController.expectOne(apiWeb + '/login/web/logout')
            .flush({erro: 'REFRESH_TOKEN_INVALIDO'}, {status: 401, statusText: 'Unauthorized'});
        expect(tokenServiceMock.confirmarSaida).not.toHaveBeenCalled();
        const nova = {token: 'jwt', referencia: 'b'.repeat(43)};
        httpTestingController.expectOne(apiWeb + '/login/web').flush(nova);
        expect(usuarioAutenticadoServiceMock.salvarTokens).toHaveBeenCalledOnceWith(nova);
    });

    it('permite nova tentativa de restauração após falha transitória', () => {
        prepararWeb(referencia);
        service.restaurar().subscribe();
        httpTestingController.expectOne(apiWeb + '/login/web/refresh')
            .flush(null, {status: 503, statusText: 'Indisponível'});
        expect(usuarioAutenticadoServiceMock.logout).not.toHaveBeenCalled();
        service.restaurar().subscribe();
        httpTestingController.expectOne(apiWeb + '/login/web/refresh').flush({token: 'jwt', referencia});
        expect(usuarioAutenticadoServiceMock.salvarTokens).toHaveBeenCalledOnceWith({token: 'jwt', referencia}, false);
    });

    it('encerra a sessão de restauração interrompida antes de um login explícito', () => {
        prepararWeb(referencia);
        usuarioAutenticadoServiceMock.logout.and.callFake(marcarSaida);
        service.restaurar().subscribe();
        httpTestingController.expectOne(apiWeb + '/login/web/refresh')
            .flush(null, {status: 503, statusText: 'Indisponível'});
        service.login('teste@example.invalid', 'sintetico').subscribe();
        httpTestingController.expectNone(apiWeb + '/login/web');
        httpTestingController.expectOne(apiWeb + '/login/web/logout')
            .flush(null, {status: 204, statusText: 'No Content'});
        expect(tokenServiceMock.confirmarSaida).toHaveBeenCalledOnceWith(referencia);
        const nova = {token: 'jwt', referencia: 'b'.repeat(43)};
        httpTestingController.expectOne(apiWeb + '/login/web').flush(nova);
        expect(usuarioAutenticadoServiceMock.salvarTokens).toHaveBeenCalledOnceWith(nova);
    });

    it('deve renovar e rotacionar os tokens', () => {
        const novosTokens: TokenJwt = {
            token: 'novo-access-token',
            refreshToken: 'novo-refresh-token'
        };

        service.renovarToken().subscribe((response) => {
            expect(response).toEqual(novosTokens);
        });

        const request = httpTestingController.expectOne(
            `${environment.api}/login/refresh`
        );

        expect(request.request.method).toBe('POST');
        expect(request.request.body).toEqual({
            refreshToken: 'refresh-token-atual'
        });

        request.flush(novosTokens);

        expect(
            tokenServiceMock.retornarRefreshToken
        ).toHaveBeenCalled();

        expect(
            usuarioAutenticadoServiceMock.salvarTokens
        ).toHaveBeenCalledOnceWith(novosTokens, true);

        expect(
            contextoOrganizacaoServiceMock.limpar
        ).not.toHaveBeenCalled();
    });

    for (const falha of [false, true]) {
        it('deve descartar renovação obsoleta, falha=' + falha, () => {
            const retorno = jasmine.createSpy('retorno');
            service.renovarToken().subscribe({next: retorno, error: retorno});
            const pedido = httpTestingController.expectOne(environment.api + '/login/refresh');
            tokenServiceMock.retornarRefreshToken.and.returnValue('outra-aba');
            if (falha) {
                pedido.flush(null, {status: 401, statusText: 'Unauthorized'});
            } else {
                pedido.flush({token: 'anterior', refreshToken: 'anterior'});
            }
            expect(retorno).not.toHaveBeenCalled();
            expect(usuarioAutenticadoServiceMock.salvarTokens).not.toHaveBeenCalled();
            expect(usuarioAutenticadoServiceMock.logout).not.toHaveBeenCalled();
        });

        it('deve descartar logout após novo login, falha=' + falha, () => {
            const retorno = jasmine.createSpy('retorno');
            service.logout().subscribe({next: retorno, error: retorno});
            const pedido = httpTestingController.expectOne(environment.api + '/login/logout');
            expect(usuarioAutenticadoServiceMock.logout).toHaveBeenCalledTimes(1);
            usuarioAutenticadoServiceMock.retornarGeracaoSessao.and.returnValue(2);
            if (falha) {
                pedido.flush(null, {status: 401, statusText: 'Unauthorized'});
            } else {
                pedido.flush(null);
            }
            expect(retorno).not.toHaveBeenCalled();
            expect(usuarioAutenticadoServiceMock.logout).toHaveBeenCalledTimes(1);
            expect(contextoOrganizacaoServiceMock.limpar).toHaveBeenCalledTimes(1);
        });
    }

    it('deve executar logout e limpar a sessao local', () => {
        service.logout().subscribe((response) => {
            expect(response).toBeNull();
        });

        const request = httpTestingController.expectOne(
            `${environment.api}/login/logout`
        );

        expect(request.request.method).toBe('POST');
        expect(request.request.body).toEqual({
            refreshToken: 'refresh-token-atual'
        });

        request.flush(null);

        expect(
            tokenServiceMock.retornarRefreshToken
        ).toHaveBeenCalled();

        expect(
            usuarioAutenticadoServiceMock.logout
        ).toHaveBeenCalledTimes(1);

        expect(
            contextoOrganizacaoServiceMock.limpar
        ).toHaveBeenCalledTimes(1);
    });

    it('deve limpar a sessao local mesmo quando o logout falhar', () => {
        service.logout().subscribe({
            next: () => {
                fail('A requisicao deveria falhar');
            },
            error: (erro) => {
                expect(erro.status).toBe(401);
            }
        });

        const request = httpTestingController.expectOne(
            `${environment.api}/login/logout`
        );

        expect(request.request.method).toBe('POST');
        expect(request.request.body).toEqual({
            refreshToken: 'refresh-token-atual'
        });

        request.flush(
            {
                status: 401,
                erro: 'REFRESH_TOKEN_INVALIDO',
                mensagem: 'Refresh token invalido'
            },
            {
                status: 401,
                statusText: 'Unauthorized'
            }
        );

        expect(
            usuarioAutenticadoServiceMock.logout
        ).toHaveBeenCalledTimes(1);

        expect(
            contextoOrganizacaoServiceMock.limpar
        ).toHaveBeenCalledTimes(1);
    });
});
