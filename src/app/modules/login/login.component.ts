import {destinoLogin, RetornoConvite, voltarDoLogin} from '@/core/autenticacao/retorno-convite';
import {
    Component,
    OnDestroy,
    OnInit
} from '@angular/core';
import {
    FormBuilder,
    FormGroup,
    Validators
} from '@angular/forms';
import {
    ActivatedRoute,
    Router
} from '@angular/router';
import {
    ToastrService
} from 'ngx-toastr';
import {
    catchError,
    EMPTY,
    filter,
    finalize,
    Observable,
    of,
    switchMap,
    throwError
} from 'rxjs';

import {
    AutenticacaoService
} from '@/core/autenticacao/services/autenticacao.service';
import {UsuarioAutenticadoService} from '@/core/autenticacao/services/usuario-autenticado.service';
import {
    MensagemAutenticacaoService
} from '@/core/autenticacao/services/mensagem-autenticacao.service';
import {
    MicrosoftSsoService
} from '@/core/autenticacao/services/microsoft-sso.service';
import {
    PermissoesUsuarioService
} from '@/core/autorizacao/services/permissoes-usuario.service';
import {
    ContextoOrganizacaoService
} from '@/core/organizacao/services/contexto-organizacao.service';

@Component({
    selector: 'app-login',
    templateUrl: './login.component.html',
    styleUrls: ['./login.component.scss'],
    standalone: false
})
export class LoginComponent implements OnInit, OnDestroy {
    loginForm!: FormGroup;

    isAuthLoading = false;

    isPasswordVisible = false;

    private returnUrl = '/';
    private convite: string;

    constructor(
        private formBuilder: FormBuilder,
        private service:
            AutenticacaoService,
        private usuarioAutenticadoService: UsuarioAutenticadoService,
        private permissoesUsuarioService:
            PermissoesUsuarioService,
        private contextoOrganizacaoService:
            ContextoOrganizacaoService,
        private microsoftSsoService:
            MicrosoftSsoService,
        private route: ActivatedRoute,
        private router: Router,
        private toastr: ToastrService,
        private mensagemAutenticacaoService:
            MensagemAutenticacaoService
    ) {
        this.convite = RetornoConvite.consumir(router);
    }

    ngOnInit(): void {
        this.returnUrl =
            destinoLogin(
                this.route.snapshot
                    .queryParamMap
                    .get('returnUrl')
            );

        this.loginForm =
            this.formBuilder.group({
                email: [
                    null,
                    [
                        Validators.required,
                        Validators.email
                    ]
                ],
                senha: [
                    null,
                    Validators.required
                ]
            });
    }

    login(): void {
        if (
            this.loginForm.invalid ||
            this.isAuthLoading
        ) {
            this.loginForm.markAllAsTouched();
            return;
        }

        const {
            email,
            senha
        } =
            this.loginForm.getRawValue();

        this.isAuthLoading = true;

        this.service
            .login(
                email,
                senha
            )
            .pipe(
                switchMap(() =>
                    this.carregarPermissoesAposLogin()
                ),
                finalize(() => {
                    this.isAuthLoading = false;
                })
            )
            .subscribe({
                next: () => {
                    voltarDoLogin(this.router, this.returnUrl, this.convite);
                    this.convite = '';
                },
                error: (erro: unknown) => {
                    const mensagem =
                        this.mensagemAutenticacaoService
                            .obterMensagemLogin(
                                erro
                            );

                    this.toastr.error(
                        mensagem
                    );
                }
            });
    }

    togglePasswordVisibility(): void {
        this.isPasswordVisible =
            !this.isPasswordVisible;
    }

    recoverPassword(): void {
        this.toastr.info(
            'Recuperacao de senha ainda nao configurada.'
        );
    }

    loginWithMicrosoft(): void {
        if (this.isAuthLoading) {
            return;
        }

        this.isAuthLoading = true;

        const usuario = this.usuarioAutenticadoService;
        const sessao = usuario.retornarGeracaoSessao();
        const atual = () => usuario.sessaoAtual(sessao);

        this.microsoftSsoService
            .login(atual)
            .pipe(
                catchError(erro => atual() ? throwError(() => erro) : EMPTY),
                filter(atual),
                switchMap(
                    (tokenMicrosoft) =>
                        this.service
                            .loginSso(
                                tokenMicrosoft
                            )
                ),
                switchMap(() =>
                    this.carregarPermissoesAposLogin()
                ),
                finalize(() => {
                    this.isAuthLoading = false;
                })
            )
            .subscribe({
                next: () => {
                    voltarDoLogin(this.router, this.returnUrl, this.convite);
                    this.convite = '';
                },
                error: (erro: unknown) => {
                    const mensagem =
                        this.mensagemAutenticacaoService
                            .obterMensagemSso(
                                erro
                            );

                    this.toastr.error(
                        mensagem
                    );
                }
            });
    }

    ngOnDestroy(): void {
        this.convite = '';
    }

    private carregarPermissoesAposLogin():
        Observable<void> {
        const usuario = this.usuarioAutenticadoService;
        const sessao = usuario.retornarGeracaoSessao();
        const atual = () => usuario.sessaoAtual(sessao);
        const origem = usuario.retornarOrigem();
        const prepararContexto = origem === 'TENANT'
            ? this.contextoOrganizacaoService.carregarESelecionarPadrao()
            : origem === 'PLATAFORMA'
                ? of(null)
                : throwError(() => new Error('Origem da sessao invalida.'));

        return prepararContexto.pipe(
                filter(atual),
                switchMap(() =>
                    this.permissoesUsuarioService
                        .carregarPermissoes()
                ),
                filter(atual),
                catchError(
                    (erro: unknown) => !atual() ? EMPTY :
                        this.service
                            .logout()
                            .pipe(
                                catchError(() =>
                                    of(undefined)
                                ),
                                switchMap(() =>
                                    throwError(
                                        () => erro
                                    )
                                )
                            )
                )
            );
    }
}