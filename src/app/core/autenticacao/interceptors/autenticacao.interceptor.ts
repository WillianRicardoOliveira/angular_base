import {
    HttpErrorResponse,
    HttpEvent,
    HttpHandler,
    HttpInterceptor,
    HttpRequest
} from '@angular/common/http';
import {
    Injectable,
    Injector
} from '@angular/core';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import {
    catchError,
    EMPTY,
    filter,
    finalize,
    map,
    of,
    Observable,
    shareReplay,
    switchMap,
    throwError
} from 'rxjs';

import { TokenJwt } from '@/core/autenticacao/models/token-jwt.model';
import { AutenticacaoService } from '@/core/autenticacao/services/autenticacao.service';
import { MensagemAutenticacaoService } from '@/core/autenticacao/services/mensagem-autenticacao.service';
import { TokenService } from '@/core/autenticacao/services/token.service';
import { UsuarioAutenticadoService } from '@/core/autenticacao/services/usuario-autenticado.service';
import { ContextoOrganizacaoService } from '@/core/organizacao/services/contexto-organizacao.service';
import { environment } from 'environments/environment';

@Injectable()
export class AutenticacaoInterceptor implements HttpInterceptor {
    private refreshEmAndamento$:
        Observable<TokenJwt> | null = null;

    private sessaoRefresh: number | null = null;
    private sessaoEncerrada = false;

    constructor(
        private tokenService: TokenService,
        private usuarioAutenticadoService:
            UsuarioAutenticadoService,
        private mensagemAutenticacaoService:
            MensagemAutenticacaoService,
        private toastr: ToastrService,
        private router: Router,
        private injector: Injector
    ) {}

    private readonly api = environment.api.replace(/\/+$/, '');

    private get pagina(): Pick<Document, 'URL' | 'baseURI'> {
        return document;
    }

    private destinoSeguro(url: string): boolean {
        try {
            const pagina = new URL(this.pagina.URL);
            const api = new URL(this.api, pagina);
            const destino = new URL(url, this.pagina.baseURI);
            const caminho = api.pathname.replace(/\/+$/, '');
            return pagina.protocol === 'https:' && api.protocol === 'https:' &&
                destino.origin === api.origin && destino.protocol === 'https:' &&
                !destino.username && !destino.password &&
                (destino.pathname === caminho || destino.pathname.startsWith(caminho + '/'));
        } catch {
            return false;
        }
    }

    intercept(
        request: HttpRequest<unknown>,
        next: HttpHandler
    ): Observable<HttpEvent<unknown>> {
        const api = this.api;
        if (request.url !== api && !request.url.startsWith(api + '/')) {
            return next.handle(request);
        }
        if (!this.destinoSeguro(request.urlWithParams)) {
            return throwError(() => new Error('Destino HTTPS da API inválido.'));
        }
        request = request.clone({setHeaders: {'X-ERP-Contrato': '2'}});
        if (!this.ehRequisicaoProtegida(request, api)) {
            return next.handle(request);
        }

        const usuario = this.usuarioAutenticadoService;
        const sessao = usuario.retornarGeracaoSessao();
        const organizacao = usuario.retornarOrigem() === 'TENANT'
            ? this.injector.get(ContextoOrganizacaoService) : null;
        const geracao = organizacao?.retornarGeracaoContexto();
        const atual = () => usuario.sessaoAtual(sessao) &&
            (!organizacao || organizacao.contextoAtual(geracao));
        const leitura = request.method === 'GET' || request.method === 'HEAD';

        if (!atual()) {
            this.toastr.warning('A sessão ou a organização mudou. Recarregue a página.');
            return EMPTY;
        }

        const semOrganizacao = request.headers.has('X-Organizacao-Id')
            ? request.clone({headers: request.headers.delete('X-Organizacao-Id')})
            : request;
        const preparada = this.adicionarTokenSeDisponivel(semOrganizacao);
        if (!atual()) {
            return EMPTY;
        }

        return next.handle(preparada).pipe(
            filter(atual),
            catchError((erro: unknown) => {
                if (!atual()) {
                    return EMPTY;
                }
                if (this.ehErroAcessoNegado(erro)) {
                    this.notificarAcessoNegado();
                }
                if (!leitura && erro instanceof HttpErrorResponse &&
                    (erro.status === 0 || erro.status === 401 || erro.status === 408 ||
                     (erro.status >= 200 && erro.status < 300) || erro.status >= 500)) {
                    this.toastr.warning(
                        'Gravação sem confirmação. Confira o resultado antes de tentar novamente.'
                    );
                }
                if (!this.ehErroNaoAutenticado(erro)) {
                    return throwError(() => erro);
                }
                if (!this.tokenService.possuiRefreshToken()) {
                    this.encerrarSessaoLocal();
                    return throwError(() => erro);
                }

                // Um 401 tardio pode pertencer ao token anterior da mesma sessão.
                const token = this.tokenService.retornarToken();
                const renovacao = token && preparada.headers.get('Authorization') !== `Bearer ${token}`
                    ? of(token)
                    : this.obterRefreshCompartilhado(sessao).pipe(
                        map(tokens => tokens.token)
                    );

                return renovacao.pipe(
                    catchError(falha => {
                        if (!atual()) {
                            return EMPTY;
                        }
                        this.encerrarSessaoLocal();
                        return throwError(() => falha);
                    }),
                    filter(atual),
                    switchMap(novoToken => {
                        if (!leitura) {
                            return throwError(() => erro);
                        }
                        // Somente o bearer muda. Nunca reconstruir a organização no reenvio.
                        if (!this.destinoSeguro(preparada.urlWithParams)) {
                            return throwError(() => new Error('Destino HTTPS da API inválido.'));
                        }
                        const repetida = this.adicionarToken(preparada, novoToken);
                        return next.handle(repetida).pipe(
                            filter(atual),
                            catchError(falha => {
                                if (!atual()) {
                                    return EMPTY;
                                }
                                if (this.ehErroNaoAutenticado(falha) &&
                                    novoToken === this.tokenService.retornarToken()) {
                                    this.encerrarSessaoLocal();
                                } else if (this.ehErroAcessoNegado(falha)) {
                                    this.notificarAcessoNegado();
                                }
                                return throwError(() => falha);
                            })
                        );
                    })
                );
            })
        );
    }

    private ehRequisicaoProtegida(request: HttpRequest<unknown>, api: string): boolean {
        const urlSemParametros =
            request.url.split('?')[0];

        const rotasPublicas =
            new Set<string>([
                `${api}/login/web`,
                `${api}/login/web/sso`,
                `${api}/login/web/refresh`,
                `${api}/login/web/logout`,
                `${api}/login`,
                `${api}/login/refresh`,
                `${api}/login/logout`,
                `${api}/login/sso`,
                `${api}/plataforma/organizacao/convite/consulta`,
                `${api}/plataforma/organizacao/convite/aceite/novo-usuario`
            ]);

        return !rotasPublicas.has(
            urlSemParametros
        );
    }

    private adicionarTokenSeDisponivel(
        request: HttpRequest<unknown>
    ): HttpRequest<unknown> {
        if (!this.tokenService.possuiToken()) {
            return request;
        }

        this.sessaoEncerrada = false;

        const requestComToken =
            this.adicionarToken(
                request,
                this.tokenService.retornarToken()
            );

        return this
            .adicionarContextoOrganizacaoSeDisponivel(
                requestComToken
            );
    }

    private adicionarToken(
        request: HttpRequest<unknown>,
        token: string
    ): HttpRequest<unknown> {
        return request.clone({
            setHeaders: {
                Authorization: `Bearer ${token}`
            }
        });
    }

    private adicionarContextoOrganizacaoSeDisponivel(
        request: HttpRequest<unknown>
    ): HttpRequest<unknown> {
        if (this.usuarioAutenticadoService.retornarOrigem() !== 'TENANT'
                || !this.deveAdicionarContextoOrganizacao(request)) {
            return request;
        }

        const idOrganizacao =
            this.injector
                .get(ContextoOrganizacaoService)
                .retornarIdOrganizacaoAtiva();

        if (!idOrganizacao) {
            return request;
        }

        return request.clone({
            setHeaders: {
                'X-Organizacao-Id':
                    String(idOrganizacao)
            }
        });
    }

    private deveAdicionarContextoOrganizacao(
        request: HttpRequest<unknown>
    ): boolean {
        const api = this.api;

        const urlSemParametros =
            request.url.split('?')[0];

        if (
            urlSemParametros ===
            `${api}/organizacao/disponiveis`
        ) {
            return false;
        }

        return !urlSemParametros.startsWith(
            `${api}/plataforma/`
        );
    }

    private ehErroNaoAutenticado(
        erro: unknown
    ): erro is HttpErrorResponse {
        return (
            erro instanceof HttpErrorResponse &&
            erro.status === 401
        );
    }

    private ehErroAcessoNegado(
        erro: unknown
    ): erro is HttpErrorResponse {
        return (
            erro instanceof HttpErrorResponse &&
            erro.status === 403
        );
    }

    private obterRefreshCompartilhado(sessao: number): Observable<TokenJwt> {
        if (!this.refreshEmAndamento$ || this.sessaoRefresh !== sessao) {
            const refresh = this.injector.get(AutenticacaoService).renovarToken().pipe(
                finalize(() => {
                    if (this.refreshEmAndamento$ === refresh) {
                        this.refreshEmAndamento$ = null;
                        this.sessaoRefresh = null;
                    }
                }),
                shareReplay({bufferSize: 1, refCount: false})
            );
            this.sessaoRefresh = sessao;
            this.refreshEmAndamento$ = refresh;
        }
        return this.refreshEmAndamento$;
    }

    private encerrarSessaoLocal(): void {
        if (this.sessaoEncerrada) {
            return;
        }

        this.sessaoEncerrada = true;

        this.usuarioAutenticadoService.logout();

        this.injector
            .get(ContextoOrganizacaoService)
            .limpar();

        this.toastr.warning(
            this.mensagemAutenticacaoService
                .obterMensagemSessaoExpirada()
        );

        this.router.navigate(['/login']);
    }

    private notificarAcessoNegado(): void {
        this.toastr.error(
            this.mensagemAutenticacaoService
                .obterMensagemAcessoNegado()
        );
    }
}