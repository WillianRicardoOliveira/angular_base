import {HttpClient} from '@angular/common/http';
import {Injectable} from '@angular/core';
import {
    catchError,
    concatMap,
    finalize,
    map,
    of,
    shareReplay,
    timeout,
    defer,
    EMPTY,
    filter,
    throwError,
    Observable,
    tap
} from 'rxjs';

import {Login} from '@/core/autenticacao/models/login.model';
import {RefreshToken} from '@/core/autenticacao/models/refresh-token.model';
import {SsoLogin} from '@/core/autenticacao/models/sso-login.model';
import {TokenJwt} from '@/core/autenticacao/models/token-jwt.model';
import {TokenService} from '@/core/autenticacao/services/token.service';
import {UsuarioAutenticadoService} from '@/core/autenticacao/services/usuario-autenticado.service';
import {ContextoOrganizacaoService} from '@/core/organizacao/services/contexto-organizacao.service';
import {environment} from 'environments/environment';

@Injectable({
    providedIn: 'root'
})
export class AutenticacaoService {
    private readonly api = environment.api;
    private restauracaoInterrompida = '';

    constructor(
        private http: HttpClient,
        private usuarioAutenticadoService:
            UsuarioAutenticadoService,
        private tokenService: TokenService,
        private contextoOrganizacaoService:
            ContextoOrganizacaoService
    ) {}

    login(
        email: string,
        senha: string
    ): Observable<TokenJwt> {
        const dados: Login = {
            email,
            senha
        };

        return this.autenticar('/login/web', dados);
    }

    loginSso(token: string): Observable<TokenJwt> {
        return this.autenticar('/login/web/sso', {token});
    }

    private autenticar(rota: string, dados: Login | SsoLogin): Observable<TokenJwt> {
        const usuario = this.usuarioAutenticadoService;
        const sessao = usuario.retornarGeracaoSessao();
        const versao = this.tokenService.versaoWeb;
        const acesso = this.tokenService.retornarToken();
        const referencia = this.tokenService.referenciaWeb;
        if (referencia && (referencia !== this.restauracaoInterrompida || acesso)) {
            return throwError(() => new Error('Recarregue a sessão existente ou encerre-a antes de entrar.'));
        }
        const refresh = this.tokenService.retornarRefreshToken();
        const atual = () => sessao === usuario.retornarGeracaoSessao() &&
            versao === this.tokenService.versaoWeb &&
            referencia === this.tokenService.referenciaWeb &&
            acesso === this.tokenService.retornarToken() &&
            refresh === this.tokenService.retornarRefreshToken();

        return this.exclusiva(() => {
            if (!atual()) return EMPTY;
            // Um novo login explícito abandona somente a restauração que falhou nesta aba.
            if (referencia) {
                if (!usuario.sessaoAtual(sessao)) return EMPTY;
                this.limparSessaoLocal();
            }
            const pendente = this.tokenService.saidaPendente;
            if (!pendente) return this.enviarLogin(rota, dados);
            const geracao = usuario.retornarGeracaoSessao();
            const vigente = () => usuario.sessaoAtual(geracao) &&
                this.tokenService.saidaPendente === pendente;
            return this.revogarWeb(pendente).pipe(
                filter(vigente),
                tap(() => this.tokenService.confirmarSaida(pendente)),
                // Prova ausente ou expirada não confirma a revogação. Permite só novo login.
                catchError(erro => {
                    if (!vigente()) return EMPTY;
                    return erro?.status === 401 && erro.error?.erro === 'REFRESH_TOKEN_INVALIDO'
                        ? of(undefined) : throwError(() => erro);
                }),
                concatMap(() => this.enviarLogin(rota, dados))
            );
        });
    }

    private enviarLogin(rota: string, dados: Login | SsoLogin): Observable<TokenJwt> {
        const usuario = this.usuarioAutenticadoService;
        const sessao = usuario.retornarGeracaoSessao();
        const versao = this.tokenService.versaoWeb;
        const atual = () => !this.tokenService.referenciaWeb &&
            versao === this.tokenService.versaoWeb && usuario.sessaoAtual(sessao);
        if (!atual()) return EMPTY;
        return this.http.post<TokenJwt>(this.api + rota, dados, this.web).pipe(
            map(tokens => this.validarResposta(tokens)),
            catchError(erro => atual() ? throwError(() => erro) : EMPTY),
            filter(atual),
            tap(tokens => {
                if (this.contextoOrganizacaoService.foiCarregado()) {
                    this.contextoOrganizacaoService.limpar();
                }
                usuario.salvarTokens(tokens);
            })
        );
    }

    renovarToken(): Observable<TokenJwt> {
        const usuario = this.usuarioAutenticadoService;
        const sessao = usuario.retornarGeracaoSessao();
        const referencia = this.tokenService.referenciaWeb;
        if (referencia) {
            return this.renovarWeb(referencia, false);
        }
        const dados: RefreshToken = {
            refreshToken:
                this.tokenService
                    .retornarRefreshToken()
        };

        const atual = () => usuario.sessaoAtual(sessao) &&
            dados.refreshToken === this.tokenService.retornarRefreshToken();

        return defer(() => atual() && dados.refreshToken
            ? this.http.post<TokenJwt>(`${this.api}/login/refresh`, dados).pipe(
                catchError(erro => atual() ? throwError(() => erro) : EMPTY),
                filter(atual),
                tap(tokens => usuario.salvarTokens(tokens, true))
            )
            : EMPTY);
    }

    private readonly web = {withCredentials: true, headers: {'X-ERP-Web': '1'}};

    private validarResposta(tokens: TokenJwt, referencia?: string): TokenJwt {
        if (!tokens?.token || !tokens.referencia || tokens.refreshToken !== undefined ||
            !/^[a-zA-Z0-9_-]{43}$/.test(tokens.referencia) ||
            (referencia !== undefined && referencia !== tokens.referencia)) {
            throw new Error('Resposta de sessão incompatível.');
        }
        return tokens;
    }

    private get paginaSegura(): boolean {
        return location.protocol === 'https:';
    }

    private exclusiva<T>(operacao: () => Observable<T>): Observable<T> {
        return new Observable<T>(destino => {
            if (!this.paginaSegura || new URL(this.api, location.href).protocol !== 'https:') {
                destino.error(new Error('A sessão web exige HTTPS.'));
                return;
            }
            if (!navigator.locks) {
                destino.error(new Error('Navegador sem suporte à coordenação segura da sessão.'));
                return;
            }
            void navigator.locks.request('erp-sessao-web', () => new Promise<void>(liberar => {
                if (destino.closed) {
                    liberar();
                    return;
                }
                defer(operacao).pipe(finalize(() => liberar())).subscribe(destino);
            })).catch(erro => destino.error(erro));
        }).pipe(timeout(30000));
    }

    restaurar(): Observable<void> {
        const pendente = this.tokenService.saidaPendente;
        if (pendente) {
            return this.exclusiva(() => this.tokenService.saidaPendente === pendente
                ? this.revogarWeb(pendente).pipe(tap(() => this.tokenService.confirmarSaida(pendente)))
                : EMPTY).pipe(catchError(() => of(undefined)));
        }
        const referencia = this.tokenService.referenciaWeb;
        if (!referencia) return of(undefined);
        return this.renovarWeb(referencia, true).pipe(
            tap(() => this.restauracaoInterrompida = ''),
            map(() => undefined),
            catchError(erro => {
                if (referencia === this.tokenService.referenciaWeb) {
                    if (erro?.status === 401) this.limparSessaoLocal();
                    else this.restauracaoInterrompida = referencia;
                }
                return of(undefined);
            })
        );
    }

    private renovarWeb(referencia: string, restaurar: boolean): Observable<TokenJwt> {
        const usuario = this.usuarioAutenticadoService;
        const geracao = usuario.retornarGeracaoSessao();
        const atual = () => usuario.sessaoAtual(geracao) && referencia === this.tokenService.referenciaWeb;
        return this.exclusiva(() => atual()
            ? this.http.post<TokenJwt>(this.api + '/login/web/refresh', {referencia}, this.web).pipe(
                catchError(erro => atual() ? throwError(() => erro) : EMPTY),
                filter(atual),
                map(tokens => this.validarResposta(tokens, referencia)),
                tap(tokens => usuario.salvarTokens(tokens, !restaurar)))
            : EMPTY);
    }

    limparSessaoLocal(): void {
        this.restauracaoInterrompida = '';
        this.usuarioAutenticadoService.logout();
        this.contextoOrganizacaoService.limpar();
    }

    private revogarWeb(referencia: string): Observable<void> {
        return this.http.post<void>(this.api + '/login/web/logout', {referencia}, {
            ...this.web, observe: 'response'
        }).pipe(map(resposta => {
            if (resposta.status !== 204) throw new Error('Saída não confirmada.');
        }));
    }

    logout(): Observable<void> {
        const usuario = this.usuarioAutenticadoService;
        const sessao = usuario.retornarGeracaoSessao();

        return defer(() => {
            if (!usuario.sessaoAtual(sessao)) {
                return EMPTY;
            }

            const referencia = this.tokenService.referenciaWeb;
            const dados: RefreshToken = {
                refreshToken: referencia ? '' : this.tokenService.retornarRefreshToken()
            };

            // Invalidar também as renovações em curso antes de aguardar o servidor.
            this.limparSessaoLocal();
            const encerrada = usuario.retornarGeracaoSessao();
            const versao = this.tokenService.versaoWeb;
            const atual = () => usuario.sessaoAtual(encerrada) && versao === this.tokenService.versaoWeb;

            if (referencia) {
                return this.exclusiva(() => atual() ? this.revogarWeb(referencia) : EMPTY).pipe(
                    catchError(erro => atual() ? throwError(() => erro) : EMPTY),
                    filter(atual),
                    tap(() => this.tokenService.confirmarSaida(referencia)),
                    shareReplay({bufferSize: 1, refCount: false})
                );
            }
            return this.http.post<void>(`${this.api}/login/logout`, dados).pipe(
                catchError(erro => atual() ? throwError(() => erro) : EMPTY),
                filter(atual)
            );
        });
    }
}
