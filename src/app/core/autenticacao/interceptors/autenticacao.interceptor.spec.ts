import {
    HttpErrorResponse,
    HttpHandler,
    HttpRequest,
    HttpResponse
} from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { of, Subject, throwError } from 'rxjs';

import { TokenJwt } from '@/core/autenticacao/models/token-jwt.model';
import { AutenticacaoService } from '@/core/autenticacao/services/autenticacao.service';
import { MensagemAutenticacaoService } from '@/core/autenticacao/services/mensagem-autenticacao.service';
import { TokenService } from '@/core/autenticacao/services/token.service';
import { UsuarioAutenticadoService } from '@/core/autenticacao/services/usuario-autenticado.service';
import { ContextoOrganizacaoService } from '@/core/organizacao/services/contexto-organizacao.service';
import { environment } from 'environments/environment';

import { AutenticacaoInterceptor } from './autenticacao.interceptor';

describe('AutenticacaoInterceptor', () => {
    let interceptor: AutenticacaoInterceptor;
    let tokenServiceMock: jasmine.SpyObj<TokenService>;
    let autenticacaoServiceMock: jasmine.SpyObj<AutenticacaoService>;
    let usuarioAutenticadoServiceMock:
        jasmine.SpyObj<UsuarioAutenticadoService>;
    let mensagemAutenticacaoServiceMock:
        jasmine.SpyObj<MensagemAutenticacaoService>;
    let contextoOrganizacaoServiceMock:
        jasmine.SpyObj<ContextoOrganizacaoService>;
    let toastrMock: jasmine.SpyObj<ToastrService>;
    let routerMock: jasmine.SpyObj<Router>;
    let httpHandlerMock: jasmine.SpyObj<HttpHandler>;

    beforeEach(() => {
        tokenServiceMock = jasmine.createSpyObj<TokenService>(
            'TokenService',
            [
                'possuiToken',
                'retornarToken',
                'possuiRefreshToken'
            ]
        );

        autenticacaoServiceMock =
            jasmine.createSpyObj<AutenticacaoService>(
                'AutenticacaoService',
                ['renovarToken']
            );

        usuarioAutenticadoServiceMock =
            jasmine.createSpyObj<UsuarioAutenticadoService>(
                'UsuarioAutenticadoService',
                ['logout', 'retornarOrigem', 'retornarGeracaoSessao', 'sessaoAtual']
            );

        mensagemAutenticacaoServiceMock =
            jasmine.createSpyObj<MensagemAutenticacaoService>(
                'MensagemAutenticacaoService',
                [
                    'obterMensagemSessaoExpirada',
                    'obterMensagemAcessoNegado'
                ]
            );

        contextoOrganizacaoServiceMock =
            jasmine.createSpyObj<ContextoOrganizacaoService>(
                'ContextoOrganizacaoService',
                [
                    'retornarGeracaoContexto',
                    'contextoAtual',
                    'retornarIdOrganizacaoAtiva',
                    'limpar'
                ]
            );

        toastrMock = jasmine.createSpyObj<ToastrService>(
            'ToastrService',
            ['warning', 'error']
        );

        routerMock = jasmine.createSpyObj<Router>(
            'Router',
            ['navigate']
        );

        httpHandlerMock = jasmine.createSpyObj<HttpHandler>(
            'HttpHandler',
            ['handle']
        );

        usuarioAutenticadoServiceMock.retornarGeracaoSessao.and.returnValue(1);
        usuarioAutenticadoServiceMock.sessaoAtual.and.callFake(
            geracao => geracao === usuarioAutenticadoServiceMock.retornarGeracaoSessao()
        );
        contextoOrganizacaoServiceMock.retornarGeracaoContexto.and.returnValue(1);
        contextoOrganizacaoServiceMock.contextoAtual.and.callFake(
            geracao => geracao === contextoOrganizacaoServiceMock.retornarGeracaoContexto()
        );
        usuarioAutenticadoServiceMock.retornarOrigem.and.returnValue('TENANT');
        tokenServiceMock.possuiToken.and.returnValue(true);
        tokenServiceMock.retornarToken.and.returnValue(
            'access-token'
        );
        tokenServiceMock.possuiRefreshToken.and.returnValue(
            true
        );

        contextoOrganizacaoServiceMock
            .retornarIdOrganizacaoAtiva
            .and.returnValue(null);

        autenticacaoServiceMock.renovarToken.and.returnValue(
            of({
                token: 'novo-access-token',
                refreshToken: 'novo-refresh-token'
            })
        );

        mensagemAutenticacaoServiceMock
            .obterMensagemSessaoExpirada
            .and.returnValue(
                'Sua sessao expirou. Entre novamente.'
            );

        mensagemAutenticacaoServiceMock
            .obterMensagemAcessoNegado
            .and.returnValue(
                'Voce nao possui permissao para executar esta acao.'
            );

        httpHandlerMock.handle.and.returnValue(
            of(new HttpResponse({status: 200}))
        );

        TestBed.configureTestingModule({
            providers: [
                AutenticacaoInterceptor,
                {
                    provide: TokenService,
                    useValue: tokenServiceMock
                },
                {
                    provide: AutenticacaoService,
                    useValue: autenticacaoServiceMock
                },
                {
                    provide: UsuarioAutenticadoService,
                    useValue: usuarioAutenticadoServiceMock
                },
                {
                    provide: MensagemAutenticacaoService,
                    useValue: mensagemAutenticacaoServiceMock
                },
                {
                    provide: ContextoOrganizacaoService,
                    useValue: contextoOrganizacaoServiceMock
                },
                {
                    provide: ToastrService,
                    useValue: toastrMock
                },
                {
                    provide: Router,
                    useValue: routerMock
                }
            ]
        });

        interceptor = TestBed.inject(
            AutenticacaoInterceptor
        );
        Object.defineProperty(interceptor, 'pagina', {
            configurable: true,
            value: {URL: 'https://erp.invalid/', baseURI: 'https://erp.invalid/'}
        });
    });

    for (const rota of ['/login/refresh', '/login/logout', '/perfil']) {
        for (const caso of ['página HTTP', 'API HTTP', 'base externa', 'URL inválida']) {
            it('deve bloquear ' + rota + ' antes do envio com ' + caso, () => {
                const pagina = caso === 'página HTTP' ? 'http://erp.invalid/' : 'https://erp.invalid/';
                const baseURI = caso === 'base externa' ? 'https://externo.invalid/' : pagina;
                const api = caso === 'API HTTP' ? 'http://erp.invalid/api'
                    : caso === 'URL inválida' ? 'https://[invalido' : '/api';
                Object.defineProperty(interceptor, 'pagina', {value: {URL: pagina, baseURI}});
                Object.defineProperty(interceptor, 'api', {value: api});
                const falha = jasmine.createSpy('falha');
                const request = new HttpRequest('POST', api + rota, {dado: 'sintético'});

                interceptor.intercept(request, httpHandlerMock).subscribe({error: falha});

                expect(falha).toHaveBeenCalledTimes(1);
                expect(httpHandlerMock.handle).not.toHaveBeenCalled();
                expect(tokenServiceMock.retornarToken).not.toHaveBeenCalled();
                expect(autenticacaoServiceMock.renovarToken).not.toHaveBeenCalled();
                expect(usuarioAutenticadoServiceMock.logout).not.toHaveBeenCalled();
            });
        }
    }

    it('deve rejeitar caminho normalizado fora da API', () => {
        Object.defineProperty(interceptor, 'api', {value: '/api'});
        const falha = jasmine.createSpy('falha');
        interceptor.intercept(new HttpRequest('GET', '/api/../fora'), httpHandlerMock)
            .subscribe({error: falha});
        expect(falha).toHaveBeenCalledTimes(1);
        expect(httpHandlerMock.handle).not.toHaveBeenCalled();
    });

    for (const metodo of ['GET', 'HEAD']) {
        it('deve revalidar o destino de ' + metodo + ' após renovar', () => {
            const pagina = {URL: 'https://erp.invalid/', baseURI: 'https://erp.invalid/'};
            Object.defineProperty(interceptor, 'pagina', {value: pagina});
            Object.defineProperty(interceptor, 'api', {value: '/api'});
            const request = new HttpRequest(metodo, '/api/perfil', null);
            const refresh = new Subject<TokenJwt>();
            autenticacaoServiceMock.renovarToken.and.returnValue(refresh);
            httpHandlerMock.handle.and.returnValue(throwError(() => criarErroHttp(401, request.url)));
            const falha = jasmine.createSpy('falha');

            interceptor.intercept(request, httpHandlerMock).subscribe({error: falha});
            expect(autenticacaoServiceMock.renovarToken).toHaveBeenCalledTimes(1);
            pagina.baseURI = 'https://externo.invalid/';
            refresh.next({token: 'novo', refreshToken: 'rotacionado'});
            refresh.complete();

            expect(falha).toHaveBeenCalledTimes(1);
            expect(httpHandlerMock.handle).toHaveBeenCalledTimes(1);
            expect(usuarioAutenticadoServiceMock.logout).not.toHaveBeenCalled();
        });
    }

    it('deve ser criado', () => {
        expect(interceptor).toBeTruthy();
    });

    it('deve adicionar bearer em requisicao protegida da API', () => {
        interceptor
            .intercept(
                criarRequestProtegida('/perfil'),
                httpHandlerMock
            )
            .subscribe();

        const request = obterRequestDaChamada(0);

        expect(
            request.headers.get('Authorization')
        ).toBe('Bearer access-token');

        expect(
            request.headers.has('X-Organizacao-Id')
        ).toBeFalse();

        expect(
            tokenServiceMock.possuiToken
        ).toHaveBeenCalled();

        expect(
            tokenServiceMock.retornarToken
        ).toHaveBeenCalled();
    });

    it('deve adicionar contexto de organizacao em rota operacional', () => {
        contextoOrganizacaoServiceMock
            .retornarIdOrganizacaoAtiva
            .and.returnValue('10');

        interceptor
            .intercept(
                criarRequestProtegida('/perfil'),
                httpHandlerMock
            )
            .subscribe();

        const request = obterRequestDaChamada(0);

        expect(
            request.headers.get('Authorization')
        ).toBe('Bearer access-token');

        expect(
            request.headers.get('X-Organizacao-Id')
        ).toBe('10');
    });

    it('deve omitir contexto residual ao consultar permissoes na plataforma', () => {
        usuarioAutenticadoServiceMock.retornarOrigem.and.returnValue('PLATAFORMA');
        contextoOrganizacaoServiceMock.retornarIdOrganizacaoAtiva.and.returnValue('10');

        interceptor.intercept(criarRequestProtegida('/login/permissoes'), httpHandlerMock).subscribe();

        const request = obterRequestDaChamada(0);
        expect(request.headers.get('Authorization')).toBe('Bearer access-token');
        expect(request.headers.has('X-Organizacao-Id')).toBeFalse();
        expect(contextoOrganizacaoServiceMock.retornarIdOrganizacaoAtiva).not.toHaveBeenCalled();
    });

    it('deve adicionar bearer ao consultar permissoes do usuario', () => {
        const request = new HttpRequest(
            'GET',
            `${environment.api}/login/permissoes`
        );

        interceptor
            .intercept(
                request,
                httpHandlerMock
            )
            .subscribe();

        const requestEnviada =
            obterRequestDaChamada(0);

        expect(
            requestEnviada.headers.get(
                'Authorization'
            )
        ).toBe(
            'Bearer access-token'
        );

        expect(
            requestEnviada.headers.has(
                'X-Organizacao-Id'
            )
        ).toBeFalse();

        expect(
            tokenServiceMock.possuiToken
        ).toHaveBeenCalled();

        expect(
            tokenServiceMock.retornarToken
        ).toHaveBeenCalled();

        expect(
            autenticacaoServiceMock.renovarToken
        ).not.toHaveBeenCalled();
    });

    it('deve adicionar contexto ao consultar permissoes do usuario', () => {
        contextoOrganizacaoServiceMock
            .retornarIdOrganizacaoAtiva
            .and.returnValue('10');

        const request = new HttpRequest(
            'GET',
            `${environment.api}/login/permissoes`
        );

        interceptor
            .intercept(
                request,
                httpHandlerMock
            )
            .subscribe();

        const requestEnviada =
            obterRequestDaChamada(0);

        expect(
            requestEnviada.headers.get(
                'Authorization'
            )
        ).toBe(
            'Bearer access-token'
        );

        expect(
            requestEnviada.headers.get(
                'X-Organizacao-Id'
            )
        ).toBe('10');
    });

    it('nao deve adicionar bearer quando nao houver token', () => {
        tokenServiceMock.possuiToken.and.returnValue(false);

        contextoOrganizacaoServiceMock
            .retornarIdOrganizacaoAtiva
            .and.returnValue('10');

        interceptor
            .intercept(
                criarRequestProtegida('/perfil'),
                httpHandlerMock
            )
            .subscribe();

        const request = obterRequestDaChamada(0);

        expect(
            request.headers.has('Authorization')
        ).toBeFalse();

        expect(
            request.headers.has('X-Organizacao-Id')
        ).toBeFalse();

        expect(
            tokenServiceMock.retornarToken
        ).not.toHaveBeenCalled();
    });

    [
        '/login',
        '/login/refresh',
        '/login/logout',
        '/login/sso',
        '/login/web',
        '/login/web/sso',
        '/login/web/refresh',
        '/login/web/logout',
        '/plataforma/organizacao/convite/consulta',
        '/plataforma/organizacao/convite/aceite/novo-usuario'
    ].forEach((rota) => {
        it(`nao deve adicionar bearer em ${rota}`, () => {
            const request = new HttpRequest(
                'POST',
                `${environment.api}${rota}`,
                null
            );

            interceptor
                .intercept(request, httpHandlerMock)
                .subscribe();

            expect(
                obterRequestDaChamada(0)
                    .headers.has('Authorization')
            ).toBeFalse();

            expect(
                obterRequestDaChamada(0)
                    .headers.has('X-Organizacao-Id')
            ).toBeFalse();

            expect(
                autenticacaoServiceMock.renovarToken
            ).not.toHaveBeenCalled();
        });
    });

    it('deve manter aceite de convite para usuario existente como rota protegida', () => {
        const request = new HttpRequest(
            'POST',
            `${environment.api}/plataforma/organizacao/convite/aceite/usuario-existente`,
            {
                token: 'token-convite'
            }
        );

        interceptor
            .intercept(
                request,
                httpHandlerMock
            )
            .subscribe();

        const requestEnviada =
            obterRequestDaChamada(0);

        expect(
            requestEnviada.headers.get(
                'Authorization'
            )
        ).toBe(
            'Bearer access-token'
        );

        expect(
            requestEnviada.headers.has(
                'X-Organizacao-Id'
            )
        ).toBeFalse();

        expect(
            tokenServiceMock.possuiToken
        ).toHaveBeenCalled();

        expect(
            tokenServiceMock.retornarToken
        ).toHaveBeenCalled();

        expect(
            autenticacaoServiceMock.renovarToken
        ).not.toHaveBeenCalled();
    });

    it('nao deve adicionar contexto ao listar organizacoes disponiveis', () => {
        contextoOrganizacaoServiceMock
            .retornarIdOrganizacaoAtiva
            .and.returnValue('10');

        const request = new HttpRequest(
            'GET',
            `${environment.api}/organizacao/disponiveis`
        );

        interceptor
            .intercept(request, httpHandlerMock)
            .subscribe();

        const requestEnviada =
            obterRequestDaChamada(0);

        expect(
            requestEnviada.headers.get('Authorization')
        ).toBe('Bearer access-token');

        expect(
            requestEnviada.headers.has('X-Organizacao-Id')
        ).toBeFalse();
    });

    it('nao deve adicionar contexto em endpoint da plataforma', () => {
        contextoOrganizacaoServiceMock
            .retornarIdOrganizacaoAtiva
            .and.returnValue('10');

        const request = new HttpRequest(
            'GET',
            `${environment.api}/plataforma/organizacao`
        );

        interceptor
            .intercept(request, httpHandlerMock)
            .subscribe();

        const requestEnviada =
            obterRequestDaChamada(0);

        expect(
            requestEnviada.headers.get('Authorization')
        ).toBe('Bearer access-token');

        expect(
            requestEnviada.headers.has('X-Organizacao-Id')
        ).toBeFalse();
    });

    it('nao deve adicionar bearer em endereco externo', () => {
        const request = new HttpRequest(
            'GET',
            'https://api.externa.com/dados'
        );

        interceptor
            .intercept(request, httpHandlerMock)
            .subscribe();

        expect(
            obterRequestDaChamada(0)
                .headers.has('Authorization')
        ).toBeFalse();

        expect(
            obterRequestDaChamada(0)
                .headers.has('X-Organizacao-Id')
        ).toBeFalse();

        expect(
            autenticacaoServiceMock.renovarToken
        ).not.toHaveBeenCalled();
    });

    it('nao deve adicionar bearer em dominio externo parecido com a API', () => {
        const request = new HttpRequest(
            'GET',
            `${environment.api}.evil.com/dados`
        );

        interceptor
            .intercept(
                request,
                httpHandlerMock
            )
            .subscribe();

        const requestEnviada =
            obterRequestDaChamada(0);

        expect(
            requestEnviada.headers.has(
                'Authorization'
            )
        ).toBeFalse();

        expect(
            requestEnviada.headers.has(
                'X-Organizacao-Id'
            )
        ).toBeFalse();

        expect(
            tokenServiceMock.possuiToken
        ).not.toHaveBeenCalled();

        expect(
            tokenServiceMock.retornarToken
        ).not.toHaveBeenCalled();

        expect(
            autenticacaoServiceMock
                .renovarToken
        ).not.toHaveBeenCalled();
    });

    it('deve propagar a falha de rede sem repetir uma gravacao de resultado incerto', () => {
        const request = new HttpRequest('POST', environment.api + '/perfil', {nome: 'Perfil sintético'});
        const erro = criarErroHttp(0, request.url);
        httpHandlerMock.handle.and.returnValue(throwError(() => erro));
        const receberErro = jasmine.createSpy('receberErro');

        interceptor.intercept(request, httpHandlerMock).subscribe({
            next: () => fail('Gravação sem resposta não pode indicar sucesso'),
            error: receberErro
        });

        expect(receberErro).toHaveBeenCalledOnceWith(erro);
        expect(toastrMock.warning).toHaveBeenCalledOnceWith(jasmine.stringContaining('sem confirmação'));
        expect(httpHandlerMock.handle).toHaveBeenCalledTimes(1);
        expect(autenticacaoServiceMock.renovarToken).not.toHaveBeenCalled();
    });

    it('deve renovar o token e repetir a requisicao apos 401', () => {
        const erro401 = criarErroHttp(
            401,
            `${environment.api}/perfil`
        );

        httpHandlerMock.handle.and.returnValues(
            throwError(() => erro401),
            of(new HttpResponse({status: 200}))
        );

        interceptor
            .intercept(
                criarRequestProtegida('/perfil'),
                httpHandlerMock
            )
            .subscribe((response) => {
                expect(response).toBeInstanceOf(
                    HttpResponse
                );
            });

        expect(
            autenticacaoServiceMock.renovarToken
        ).toHaveBeenCalledTimes(1);

        expect(
            httpHandlerMock.handle
        ).toHaveBeenCalledTimes(2);

        expect(
            obterRequestDaChamada(1)
                .headers.get('Authorization')
        ).toBe('Bearer novo-access-token');

        expect(
            obterRequestDaChamada(1)
                .headers.has('X-Organizacao-Id')
        ).toBeFalse();

        expect(
            usuarioAutenticadoServiceMock.logout
        ).not.toHaveBeenCalled();

        expect(
            contextoOrganizacaoServiceMock.limpar
        ).not.toHaveBeenCalled();

        expect(
            toastrMock.warning
        ).not.toHaveBeenCalled();

        expect(
            toastrMock.error
        ).not.toHaveBeenCalled();

        expect(
            routerMock.navigate
        ).not.toHaveBeenCalled();
    });

    for (const status of [400, 403, 500]) {
        it('deve preservar sessao quando a repeticao retorna HTTP ' + status, () => {
            const url = environment.api + '/perfil';
            const erroInicial = criarErroHttp(401, url);
            const erroRepeticao = criarErroHttp(status, url);
            const receberErro = jasmine.createSpy('receberErro');
            httpHandlerMock.handle.and.returnValues(
                throwError(() => erroInicial),
                throwError(() => erroRepeticao)
            );

            interceptor.intercept(criarRequestProtegida('/perfil'), httpHandlerMock)
                .subscribe({error: receberErro});

            expect(receberErro).toHaveBeenCalledOnceWith(erroRepeticao);
            expect(autenticacaoServiceMock.renovarToken).toHaveBeenCalledTimes(1);
            expect(httpHandlerMock.handle).toHaveBeenCalledTimes(2);
            expect(usuarioAutenticadoServiceMock.logout).not.toHaveBeenCalled();
            expect(contextoOrganizacaoServiceMock.limpar).not.toHaveBeenCalled();
            expect(routerMock.navigate).not.toHaveBeenCalled();
            expect(toastrMock.error.calls.count()).toBe(status === 403 ? 1 : 0);
        });
    }

    it('deve encerrar a sessao sem novo refresh quando a repeticao retorna HTTP 401', () => {
        const url = environment.api + '/perfil';
        const erroInicial = criarErroHttp(401, url);
        const erroRepeticao = criarErroHttp(401, url);
        const receberErro = jasmine.createSpy('receberErro');
        httpHandlerMock.handle.and.returnValues(
            throwError(() => erroInicial),
            throwError(() => {
                tokenServiceMock.retornarToken.and.returnValue('novo-access-token');
                return erroRepeticao;
            })
        );

        interceptor.intercept(criarRequestProtegida('/perfil'), httpHandlerMock)
            .subscribe({error: receberErro});

        expect(receberErro).toHaveBeenCalledOnceWith(erroRepeticao);
        expect(autenticacaoServiceMock.renovarToken).toHaveBeenCalledTimes(1);
        expect(httpHandlerMock.handle).toHaveBeenCalledTimes(2);
        expect(usuarioAutenticadoServiceMock.logout).toHaveBeenCalledTimes(1);
        expect(contextoOrganizacaoServiceMock.limpar).toHaveBeenCalledTimes(1);
        expect(routerMock.navigate).toHaveBeenCalledTimes(1);
    });

    it('deve manter contexto ao repetir requisicao apos refresh', () => {
        contextoOrganizacaoServiceMock
            .retornarIdOrganizacaoAtiva
            .and.returnValue('10');

        const erro401 = criarErroHttp(
            401,
            `${environment.api}/perfil`
        );

        httpHandlerMock.handle.and.returnValues(
            throwError(() => erro401),
            of(new HttpResponse({status: 200}))
        );

        interceptor
            .intercept(
                criarRequestProtegida('/perfil'),
                httpHandlerMock
            )
            .subscribe();

        const requestRepetida =
            obterRequestDaChamada(1);

        expect(
            requestRepetida.headers.get('Authorization')
        ).toBe('Bearer novo-access-token');

        expect(
            requestRepetida.headers.get('X-Organizacao-Id')
        ).toBe('10');

        expect(
            contextoOrganizacaoServiceMock.limpar
        ).not.toHaveBeenCalled();
    });

    it('deve encerrar a sessao quando o refresh for invalido', () => {
        const erroAccessToken = criarErroHttp(
            401,
            `${environment.api}/perfil`
        );

        const erroRefreshToken =
            criarErroRefreshInvalido();

        httpHandlerMock.handle.and.returnValue(
            throwError(() => erroAccessToken)
        );

        autenticacaoServiceMock.renovarToken.and.returnValue(
            throwError(() => erroRefreshToken)
        );

        interceptor
            .intercept(
                criarRequestProtegida('/perfil'),
                httpHandlerMock
            )
            .subscribe({
                next: () => {
                    fail('A requisicao deveria falhar');
                },
                error: (erro) => {
                    expect(erro).toBe(
                        erroRefreshToken
                    );
                }
            });

        expectEncerramentoUnico();
        expect(toastrMock.error).not.toHaveBeenCalled();
    });

    it('deve encerrar a sessao quando nao houver refresh token', () => {
        const erro401 = criarErroHttp(
            401,
            `${environment.api}/perfil`
        );

        tokenServiceMock.possuiRefreshToken.and.returnValue(
            false
        );

        httpHandlerMock.handle.and.returnValue(
            throwError(() => erro401)
        );

        interceptor
            .intercept(
                criarRequestProtegida('/perfil'),
                httpHandlerMock
            )
            .subscribe({
                next: () => {
                    fail('A requisicao deveria falhar');
                },
                error: (erro) => {
                    expect(erro).toBe(erro401);
                }
            });

        expect(
            autenticacaoServiceMock.renovarToken
        ).not.toHaveBeenCalled();

        expectEncerramentoUnico();
        expect(toastrMock.error).not.toHaveBeenCalled();
    });

    it('nao deve renovar token nem encerrar sessao apos 403', () => {
        const erro403 = new HttpErrorResponse({
            status: 403,
            statusText: 'Forbidden',
            url: `${environment.api}/perfil`,
            error: {
                status: 403,
                erro: 'ACESSO_NEGADO',
                mensagem: 'Acesso negado'
            }
        });

        httpHandlerMock.handle.and.returnValue(
            throwError(() => erro403)
        );

        interceptor
            .intercept(
                criarRequestProtegida('/perfil'),
                httpHandlerMock
            )
            .subscribe({
                next: () => {
                    fail('A requisicao deveria falhar');
                },
                error: (erro) => {
                    expect(erro).toBe(erro403);
                }
            });

        expect(
            autenticacaoServiceMock.renovarToken
        ).not.toHaveBeenCalled();

        expect(
            usuarioAutenticadoServiceMock.logout
        ).not.toHaveBeenCalled();

        expect(
            contextoOrganizacaoServiceMock.limpar
        ).not.toHaveBeenCalled();

        expect(
            mensagemAutenticacaoServiceMock
                .obterMensagemAcessoNegado
        ).toHaveBeenCalledTimes(1);

        expect(
            toastrMock.error
        ).toHaveBeenCalledOnceWith(
            'Voce nao possui permissao para executar esta acao.'
        );

        expect(
            toastrMock.warning
        ).not.toHaveBeenCalled();

        expect(
            routerMock.navigate
        ).not.toHaveBeenCalled();
    });

    it('deve compartilhar um unico refresh entre requisicoes simultaneas', () => {
        const erro401 = criarErroHttp(
            401,
            `${environment.api}/recurso`
        );

        const refreshSubject =
            new Subject<TokenJwt>();

        autenticacaoServiceMock.renovarToken.and.returnValue(
            refreshSubject.asObservable()
        );

        let quantidadeChamadas = 0;

        httpHandlerMock.handle.and.callFake(() => {
            quantidadeChamadas++;

            if (quantidadeChamadas <= 2) {
                return throwError(() => erro401);
            }

            return of(new HttpResponse({status: 200}));
        });

        interceptor
            .intercept(
                criarRequestProtegida('/perfil'),
                httpHandlerMock
            )
            .subscribe();

        interceptor
            .intercept(
                criarRequestProtegida('/permissao'),
                httpHandlerMock
            )
            .subscribe();

        expect(
            autenticacaoServiceMock.renovarToken
        ).toHaveBeenCalledTimes(1);

        refreshSubject.next({
            token: 'token-compartilhado',
            refreshToken: 'refresh-compartilhado'
        });

        refreshSubject.complete();

        expect(
            httpHandlerMock.handle
        ).toHaveBeenCalledTimes(4);

        expect(
            obterRequestDaChamada(2)
                .headers.get('Authorization')
        ).toBe('Bearer token-compartilhado');

        expect(
            obterRequestDaChamada(3)
                .headers.get('Authorization')
        ).toBe('Bearer token-compartilhado');

        expect(
            usuarioAutenticadoServiceMock.logout
        ).not.toHaveBeenCalled();

        expect(
            contextoOrganizacaoServiceMock.limpar
        ).not.toHaveBeenCalled();

        expect(
            toastrMock.warning
        ).not.toHaveBeenCalled();

        expect(
            toastrMock.error
        ).not.toHaveBeenCalled();

        expect(
            routerMock.navigate
        ).not.toHaveBeenCalled();
    });

    it('deve encerrar a sessao uma unica vez quando o refresh compartilhado falhar', () => {
        const erro401 = criarErroHttp(
            401,
            `${environment.api}/recurso`
        );

        const erroRefresh =
            criarErroRefreshInvalido();

        const refreshSubject =
            new Subject<TokenJwt>();

        autenticacaoServiceMock.renovarToken.and.returnValue(
            refreshSubject.asObservable()
        );

        httpHandlerMock.handle.and.returnValue(
            throwError(() => erro401)
        );

        interceptor
            .intercept(
                criarRequestProtegida('/perfil'),
                httpHandlerMock
            )
            .subscribe({
                error: (erro) => {
                    expect(erro).toBe(erroRefresh);
                }
            });

        interceptor
            .intercept(
                criarRequestProtegida('/permissao'),
                httpHandlerMock
            )
            .subscribe({
                error: (erro) => {
                    expect(erro).toBe(erroRefresh);
                }
            });

        expect(
            autenticacaoServiceMock.renovarToken
        ).toHaveBeenCalledTimes(1);

        refreshSubject.error(erroRefresh);

        expectEncerramentoUnico();
    });

    for (const destino of ['20', '10']) {
        it('deve descartar a renovação após troca de 10 para 20 com destino ' + destino, () => {
            const refresh = new Subject<TokenJwt>();
            const request = criarRequestProtegida('/perfil');
            contextoOrganizacaoServiceMock.retornarIdOrganizacaoAtiva.and.returnValue('10');
            autenticacaoServiceMock.renovarToken.and.returnValue(refresh);
            httpHandlerMock.handle.and.returnValue(throwError(() => criarErroHttp(401, request.url)));
            const fim = jasmine.createSpy('fim');

            interceptor.intercept(request, httpHandlerMock).subscribe({
                next: () => fail('Resposta fora de contexto'), complete: fim
            });
            contextoOrganizacaoServiceMock.retornarIdOrganizacaoAtiva.and.returnValue('20');
            contextoOrganizacaoServiceMock.retornarGeracaoContexto.and.returnValue(2);
            if (destino === '10') {
                contextoOrganizacaoServiceMock.retornarIdOrganizacaoAtiva.and.returnValue('10');
                contextoOrganizacaoServiceMock.retornarGeracaoContexto.and.returnValue(3);
            }
            refresh.next({token: 'novo', refreshToken: 'rotacionado'});
            refresh.complete();

            expect(autenticacaoServiceMock.renovarToken).toHaveBeenCalledTimes(1);
            expect(httpHandlerMock.handle).toHaveBeenCalledTimes(1);
            expect(fim).toHaveBeenCalledTimes(1);
        });
    }

    for (const troca of ['logout e novo login', 'troca de organização']) {
        const trocaOrganizacao = troca === 'troca de organização';
        for (const status of [200, 401]) {
            it('deve descartar GET inicial tardio com HTTP ' + status + ' após ' + troca, () => {
                const pendente = new Subject<HttpResponse<unknown>>();
                const request = criarRequestProtegida('/perfil');
                const retorno = jasmine.createSpy('retorno');
                const fim = jasmine.createSpy('fim');
                contextoOrganizacaoServiceMock.retornarIdOrganizacaoAtiva.and.returnValue('10');
                httpHandlerMock.handle.and.returnValue(pendente);

                interceptor.intercept(request, httpHandlerMock).subscribe({
                    next: retorno, error: retorno, complete: fim
                });
                expect(fim).not.toHaveBeenCalled();
                const anterior = obterRequestDaChamada(0).headers;
                expect(anterior.get('Authorization')).toBe('Bearer access-token');
                expect(anterior.get('X-Organizacao-Id')).toBe('10');

                if (trocaOrganizacao) {
                    contextoOrganizacaoServiceMock.retornarGeracaoContexto.and.returnValue(2);
                    contextoOrganizacaoServiceMock.retornarIdOrganizacaoAtiva.and.returnValue('20');
                } else {
                    usuarioAutenticadoServiceMock.retornarGeracaoSessao.and.returnValue(2);
                    tokenServiceMock.retornarToken.and.returnValue('');
                    usuarioAutenticadoServiceMock.retornarGeracaoSessao.and.returnValue(3);
                    tokenServiceMock.retornarToken.and.returnValue('token-nova-sessao');
                }

                if (status === 401) {
                    pendente.error(criarErroHttp(status, request.url));
                } else {
                    pendente.next(new HttpResponse({status, body: {id: 'perfil-anterior'}}));
                    pendente.complete();
                }

                expect(fim).toHaveBeenCalledTimes(1);
                expect(retorno).not.toHaveBeenCalled();
                expect(httpHandlerMock.handle).toHaveBeenCalledTimes(1);
                expect(autenticacaoServiceMock.renovarToken).not.toHaveBeenCalled();
                expect(usuarioAutenticadoServiceMock.logout).not.toHaveBeenCalled();
                expect(contextoOrganizacaoServiceMock.limpar).not.toHaveBeenCalled();
                expect(routerMock.navigate).not.toHaveBeenCalled();
                expect(toastrMock.warning).not.toHaveBeenCalled();
                expect(toastrMock.error).not.toHaveBeenCalled();

                const atual = new HttpResponse({status: 200, body: {id: 'perfil-atual'}});
                const receber = jasmine.createSpy('receber');
                httpHandlerMock.handle.and.returnValue(of(atual));
                interceptor.intercept(criarRequestProtegida('/perfil'), httpHandlerMock).subscribe(receber);

                expect(httpHandlerMock.handle).toHaveBeenCalledTimes(2);
                const novosHeaders = obterRequestDaChamada(1).headers;
                expect(novosHeaders.get('X-Organizacao-Id')).toBe(trocaOrganizacao ? '20' : '10');
                expect(novosHeaders.get('Authorization')).toBe(
                    trocaOrganizacao ? 'Bearer access-token' : 'Bearer token-nova-sessao'
                );
                expect(receber).toHaveBeenCalledOnceWith(atual);
            });
        }
    }

    for (const falha of [false, true]) {
        it('deve descartar retorno tardio da repetição, falha=' + falha, () => {
            const resposta = new Subject<HttpResponse<unknown>>();
            const request = criarRequestProtegida('/perfil');
            httpHandlerMock.handle.and.returnValues(
                throwError(() => criarErroHttp(401, request.url)), resposta
            );
            const retorno = jasmine.createSpy('retorno');
            interceptor.intercept(request, httpHandlerMock).subscribe({next: retorno, error: retorno});
            expect(httpHandlerMock.handle).toHaveBeenCalledTimes(2);
            usuarioAutenticadoServiceMock.retornarGeracaoSessao.and.returnValue(2);
            if (falha) {
                resposta.error(criarErroHttp(401, request.url));
            } else {
                resposta.next(new HttpResponse({status: 200}));
                resposta.complete();
            }
            expect(retorno).not.toHaveBeenCalled();
            expect(usuarioAutenticadoServiceMock.logout).not.toHaveBeenCalled();
        });
    }

    for (const troca of ['sessão', 'organização']) {
        for (const status of [200, 401]) {
            it('deve descartar POST tardio com HTTP ' + status + ' após troca de ' + troca, () => {
                const resposta = new Subject<HttpResponse<unknown>>();
                const request = new HttpRequest('POST', environment.api + '/perfil', null);
                contextoOrganizacaoServiceMock.retornarIdOrganizacaoAtiva.and.returnValue('10');
                httpHandlerMock.handle.and.returnValue(resposta);
                const retorno = jasmine.createSpy('retorno');
                const fim = jasmine.createSpy('fim');

                interceptor.intercept(request, httpHandlerMock).subscribe({
                    next: retorno, error: retorno, complete: fim
                });
                expect(obterRequestDaChamada(0).headers.get('X-Organizacao-Id')).toBe('10');
                expect(fim).not.toHaveBeenCalled();

                if (troca === 'sessão') {
                    usuarioAutenticadoServiceMock.retornarGeracaoSessao.and.returnValue(2);
                } else {
                    contextoOrganizacaoServiceMock.retornarIdOrganizacaoAtiva.and.returnValue('20');
                    contextoOrganizacaoServiceMock.retornarGeracaoContexto.and.returnValue(2);
                }
                if (status === 401) {
                    resposta.error(criarErroHttp(status, request.url));
                } else {
                    resposta.next(new HttpResponse({status}));
                    resposta.complete();
                }

                expect(fim).toHaveBeenCalledTimes(1);
                expect(retorno).not.toHaveBeenCalled();
                expect(httpHandlerMock.handle).toHaveBeenCalledTimes(1);
                expect(autenticacaoServiceMock.renovarToken).not.toHaveBeenCalled();
                expect(usuarioAutenticadoServiceMock.logout).not.toHaveBeenCalled();
                expect(toastrMock.warning).not.toHaveBeenCalled();
                expect(toastrMock.error).not.toHaveBeenCalled();
            });
        }
    }

    for (const metodo of ['POST', 'PUT', 'PATCH', 'DELETE']) {
        it('deve renovar sem repetir ' + metodo + ' após 401', () => {
            const request = new HttpRequest(metodo, environment.api + '/perfil', null);
            const erro = criarErroHttp(401, request.url);
            httpHandlerMock.handle.and.returnValue(throwError(() => erro));
            const receber = jasmine.createSpy('receber');
            interceptor.intercept(request, httpHandlerMock).subscribe({
                next: () => fail('Confirmação indevida'), error: receber
            });
            expect(receber).toHaveBeenCalledOnceWith(erro);
            expect(toastrMock.warning).toHaveBeenCalledOnceWith(jasmine.stringContaining('sem confirmação'));
            expect(httpHandlerMock.handle).toHaveBeenCalledTimes(1);
            expect(autenticacaoServiceMock.renovarToken).toHaveBeenCalledTimes(1);
        });
    }

    it('deve repetir HEAD uma única vez com a organização inicial', () => {
        const request = new HttpRequest('HEAD', environment.api + '/perfil');
        contextoOrganizacaoServiceMock.retornarIdOrganizacaoAtiva.and.returnValue('10');
        httpHandlerMock.handle.and.returnValues(
            throwError(() => criarErroHttp(401, request.url)), of(new HttpResponse({status: 200}))
        );
        interceptor.intercept(request, httpHandlerMock).subscribe();
        expect(httpHandlerMock.handle).toHaveBeenCalledTimes(2);
        expect(obterRequestDaChamada(1).method).toBe('HEAD');
        expect(obterRequestDaChamada(1).headers.get('X-Organizacao-Id')).toBe('10');
    });

    it('deve manter o refresh novo após falha do anterior em outra sessão', () => {
        const anterior = new Subject<TokenJwt>();
        const atual = new Subject<TokenJwt>();
        const request = criarRequestProtegida('/perfil');
        autenticacaoServiceMock.renovarToken.and.returnValues(anterior, atual);
        httpHandlerMock.handle.and.returnValue(throwError(() => criarErroHttp(401, request.url)));
        const retorno = jasmine.createSpy('retorno');
        interceptor.intercept(request, httpHandlerMock).subscribe({next: retorno, error: retorno});
        usuarioAutenticadoServiceMock.retornarGeracaoSessao.and.returnValue(2);
        interceptor.intercept(request, httpHandlerMock).subscribe();
        anterior.error(criarErroRefreshInvalido());
        interceptor.intercept(request, httpHandlerMock).subscribe();
        expect(autenticacaoServiceMock.renovarToken).toHaveBeenCalledTimes(2);
        expect(retorno).not.toHaveBeenCalled();
        expect(usuarioAutenticadoServiceMock.logout).not.toHaveBeenCalled();
        atual.complete();
    });

    it('deve bloquear envio quando outra aba substitui a sessão', () => {
        usuarioAutenticadoServiceMock.sessaoAtual.and.returnValue(false);
        interceptor.intercept(criarRequestProtegida('/perfil'), httpHandlerMock).subscribe();
        expect(httpHandlerMock.handle).not.toHaveBeenCalled();
        expect(toastrMock.warning).toHaveBeenCalledTimes(1);
    });

    it('deve versionar somente a API e manter o cabeçalho decimal exato', () => {
        contextoOrganizacaoServiceMock.retornarIdOrganizacaoAtiva.and.returnValue('9007199254740993');
        interceptor.intercept(criarRequestProtegida('/usuario'), httpHandlerMock).subscribe();
        interceptor.intercept(criarRequestProtegida('/login'), httpHandlerMock).subscribe();
        interceptor.intercept(new HttpRequest('GET', 'https://externo.invalid/'), httpHandlerMock).subscribe();
        expect(obterRequestDaChamada(0).headers.get('X-Organizacao-Id')).toBe('9007199254740993');
        expect(obterRequestDaChamada(0).headers.get('X-ERP-Contrato')).toBe('2');
        expect(obterRequestDaChamada(1).headers.get('X-ERP-Contrato')).toBe('2');
        expect(obterRequestDaChamada(2).headers.has('X-ERP-Contrato')).toBeFalse();
    });

    function criarRequestProtegida(
        rota: string
    ): HttpRequest<unknown> {
        return new HttpRequest(
            'GET',
            `${environment.api}${rota}`
        );
    }

    function criarErroHttp(
        status: number,
        url: string
    ): HttpErrorResponse {
        return new HttpErrorResponse({
            status,
            statusText:
                status === 401
                    ? 'Unauthorized'
                    : 'Erro',
            url
        });
    }

    function criarErroRefreshInvalido():
        HttpErrorResponse {
        return new HttpErrorResponse({
            status: 401,
            statusText: 'Unauthorized',
            url: `${environment.api}/login/refresh`,
            error: {
                status: 401,
                erro: 'REFRESH_TOKEN_INVALIDO',
                mensagem: 'Refresh token invalido'
            }
        });
    }

    function obterRequestDaChamada(
        indice: number
    ): HttpRequest<unknown> {
        return httpHandlerMock.handle.calls
            .argsFor(indice)[0] as HttpRequest<unknown>;
    }

    function expectEncerramentoUnico(): void {
        expect(
            usuarioAutenticadoServiceMock.logout
        ).toHaveBeenCalledTimes(1);

        expect(
            contextoOrganizacaoServiceMock.limpar
        ).toHaveBeenCalledTimes(1);

        expect(
            mensagemAutenticacaoServiceMock
                .obterMensagemSessaoExpirada
        ).toHaveBeenCalledTimes(1);

        expect(
            toastrMock.warning
        ).toHaveBeenCalledOnceWith(
            'Sua sessao expirou. Entre novamente.'
        );

        expect(
            routerMock.navigate
        ).toHaveBeenCalledOnceWith(['/login']);
    }
});