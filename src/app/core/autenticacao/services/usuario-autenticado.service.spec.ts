import {TestBed} from '@angular/core/testing';
import {take} from 'rxjs';

import {TokenJwt} from '@/core/autenticacao/models/token-jwt.model';
import {TokenPayload} from '@/core/autenticacao/models/token-payload.model';
import {TokenService} from '@/core/autenticacao/services/token.service';
import {AutorizacaoService} from '@/core/autorizacao/services/autorizacao.service';

import {
    UsuarioAutenticadoService
} from './usuario-autenticado.service';

describe('UsuarioAutenticadoService', () => {
    let tokenServiceMock:
        jasmine.SpyObj<TokenService>;

    let autorizacaoServiceMock:
        jasmine.SpyObj<AutorizacaoService>;

    beforeEach(() => {
        tokenServiceMock =
            jasmine.createSpyObj<TokenService>(
                'TokenService',
                [
                    'possuiToken',
                    'retornarToken',
                    'retornarRefreshToken',
                    'salvarWeb',
                    'salvarToken',
                    'salvarRefreshToken',
                    'excluirTokens'
                ]
            );

        autorizacaoServiceMock =
            jasmine.createSpyObj<AutorizacaoService>(
                'AutorizacaoService',
                ['limpar']
            );

        tokenServiceMock
            .possuiToken
            .and.returnValue(false);

        tokenServiceMock
            .retornarToken
            .and.returnValue('');

        TestBed.configureTestingModule({
            providers: [
                UsuarioAutenticadoService,
                {
                    provide: TokenService,
                    useValue: tokenServiceMock
                },
                {
                    provide: AutorizacaoService,
                    useValue: autorizacaoServiceMock
                }
            ]
        });
    });

    it('deve ser criado', () => {
        const service = criarService();

        expect(service).toBeTruthy();
    });

    it('deve decodificar o token existente ao iniciar', () => {
        const payload = criarPayload();
        const token = criarToken(payload);

        tokenServiceMock
            .possuiToken
            .and.returnValue(true);

        tokenServiceMock
            .retornarToken
            .and.returnValue(token);

        const service = criarService();

        service
            .retornarUser()
            .pipe(take(1))
            .subscribe((usuario) => {
                expect(usuario).toEqual(payload);
            });

        expect(
            autorizacaoServiceMock.limpar
        ).not.toHaveBeenCalled();
    });

    it('preserva a identidade na renovação web e rejeita referência divergente', () => {
        const service = criarService();
        const token = criarToken(criarPayload());
        const referencia = 'a'.repeat(43);
        service.salvarTokens({token, referencia});
        Object.defineProperty(tokenServiceMock, 'referenciaWeb', {value: referencia});
        service.salvarTokens({token, referencia}, true);
        expect(() => service.salvarTokens({token, referencia: 'b'.repeat(43)}, true)).toThrow();
        expect(tokenServiceMock.salvarWeb).toHaveBeenCalledTimes(2);
        expect(tokenServiceMock.salvarRefreshToken).not.toHaveBeenCalled();
    });

    it('deve salvar e decodificar os tokens recebidos', () => {
        const payload = criarPayload();
        const accessToken = criarToken(payload);

        const tokens: TokenJwt = {
            token: accessToken,
            refreshToken: 'refresh-token'
        };

        tokenServiceMock
            .retornarToken
            .and.returnValue(accessToken);

        const service = criarService();

        service.salvarTokens(tokens);

        expect(
            tokenServiceMock.salvarToken
        ).toHaveBeenCalledOnceWith(
            accessToken
        );

        expect(
            tokenServiceMock.salvarRefreshToken
        ).toHaveBeenCalledOnceWith(
            'refresh-token'
        );

        service
            .retornarUser()
            .pipe(take(1))
            .subscribe((usuario) => {
                expect(usuario).toEqual(payload);
            });
    });

    it('deve limpar a sessão e as permissões quando o token for inválido', () => {
        tokenServiceMock
            .possuiToken
            .and.returnValue(true);

        tokenServiceMock
            .retornarToken
            .and.returnValue(
                'token-invalido'
            );

        const service = criarService();

        expect(
            tokenServiceMock.excluirTokens
        ).toHaveBeenCalledTimes(1);

        expect(
            autorizacaoServiceMock.limpar
        ).toHaveBeenCalledTimes(1);

        service
            .retornarUser()
            .pipe(take(1))
            .subscribe((usuario) => {
                expect(usuario).toBeNull();
            });
    });

    for (const [descricao, origem] of [['ausente', undefined], ['invalida', 'OUTRA']] as const) {
        it('deve limpar a sessao quando a origem estiver ' + descricao, () => {
            const token = criarToken({...criarPayload(), origem});
            tokenServiceMock.possuiToken.and.returnValue(true);
            tokenServiceMock.retornarToken.and.returnValue(token);

            const service = criarService();

            expect(tokenServiceMock.excluirTokens).toHaveBeenCalledTimes(1);
            expect(autorizacaoServiceMock.limpar).toHaveBeenCalledTimes(1);
            expect(service.retornarOrigem()).toBeNull();
            service.retornarUser().pipe(take(1)).subscribe(usuario => expect(usuario).toBeNull());
        });
    }

    it('deve limpar tokens, permissões e usuário no logout', () => {
        const service = criarService();

        service.logout();

        expect(
            tokenServiceMock.excluirTokens
        ).toHaveBeenCalledTimes(1);

        expect(
            autorizacaoServiceMock.limpar
        ).toHaveBeenCalledTimes(1);

        service
            .retornarUser()
            .pipe(take(1))
            .subscribe((usuario) => {
                expect(usuario).toBeNull();
            });
    });

    it('deve informar se existe token', () => {
        tokenServiceMock
            .possuiToken
            .and.returnValue(true);

        const service = criarService();

        expect(
            service.estaLogado()
        ).toBeTrue();

        expect(
            tokenServiceMock.possuiToken
        ).toHaveBeenCalled();
    });

    for (const [campo, alteracao] of [
        ['tenant', {tenantId: '11'}],
        ['usuário', {id: '2'}],
        ['origem', {origem: 'PLATAFORMA', tenantId: undefined}],
        ['identificador impreciso', {tenantId: Number.MAX_SAFE_INTEGER + 1}]
    ] as const) {
        it('deve rejeitar renovação com alteração de ' + campo + ' antes de salvar', () => {
            tokenServiceMock.possuiToken.and.returnValue(true);
            tokenServiceMock.retornarToken.and.returnValue(criarToken(criarPayload()));
            const service = criarService();
            expect(service.retornarOrigem()).toBe('TENANT');

            expect(() => service.salvarTokens({
                token: criarToken({...criarPayload(), ...alteracao}),
                refreshToken: 'novo'
            }, true)).toThrowError();
            expect(tokenServiceMock.salvarToken).not.toHaveBeenCalled();
            expect(tokenServiceMock.salvarRefreshToken).not.toHaveBeenCalled();
        });
    }

    it('deve manter a geração ao rotacionar o jti da plataforma sem tenant', () => {
        const service = criarService();
        const plataforma = {...criarPayload(), origem: 'PLATAFORMA', tenantId: undefined};
        service.salvarTokens({token: criarToken(plataforma), refreshToken: 'primeiro'});
        const sessao = service.retornarGeracaoSessao();
        service.salvarTokens({
            token: criarToken({...plataforma, jti: 'outro'}),
            refreshToken: 'segundo'
        }, true);
        expect(service.retornarGeracaoSessao()).toBe(sessao);
        expect(service.retornarOrigem()).toBe('PLATAFORMA');
        expect(tokenServiceMock.salvarRefreshToken).toHaveBeenCalledWith('segundo');
    });

    it('deve normalizar a sessão numérica anterior e aceitar a renovação textual', () => {
        const legado = {...criarPayload(), versaoIds: undefined, id: 1, tenantId: 10};
        tokenServiceMock.possuiToken.and.returnValue(true);
        tokenServiceMock.retornarToken.and.returnValue(criarToken(legado));
        const service = criarService();
        service.retornarUser().pipe(take(1)).subscribe(usuario => {
            expect(usuario.id).toBe('1');
            expect(usuario.tenantId).toBe('10');
            expect(usuario.versaoIds).toBeUndefined();
        });
        service.salvarTokens({token: criarToken(criarPayload()), refreshToken: 'novo'}, true);
        service.retornarUser().pipe(take(1)).subscribe(usuario => expect(usuario).toEqual(criarPayload()));
        expect(tokenServiceMock.salvarRefreshToken).toHaveBeenCalledOnceWith('novo');
    });

    for (const id of ['01', '9223372036854775808', '1e3', '0', '-1']) {
        it('deve rejeitar identificador textual inválido ' + id, () => {
            const service = criarService();
            expect(() => service.salvarTokens({
                token: criarToken({...criarPayload(), id}), refreshToken: 'novo'
            })).toThrowError();
            expect(tokenServiceMock.salvarToken).not.toHaveBeenCalled();
        });
    }

    function criarService():
        UsuarioAutenticadoService {
        return TestBed.inject(
            UsuarioAutenticadoService
        );
    }

    function criarPayload(): TokenPayload {
        return {
            versaoIds: '2',
            id: '1',
            sub: 'usuario@teste.com',
            jti: 'jti-token',
            origem: 'TENANT',
            tenantId: '10',
            iss: 'erp-api-test',
            exp: 4102444800
        };
    }

    function criarToken(
        payload: object
    ): string {
        const cabecalho =
            codificarBase64Url({
                alg: 'HS256',
                typ: 'JWT'
            });

        const conteudo =
            codificarBase64Url(payload);

        return (
            `${cabecalho}.` +
            `${conteudo}.` +
            'assinatura'
        );
    }

    function codificarBase64Url(
        valor: unknown
    ): string {
        return btoa(
            JSON.stringify(valor)
        )
            .replace(/\+/g, '-')
            .replace(/\//g, '_')
            .replace(/=+$/, '');
    }
});