import {
    Component,
    ElementRef,
    EventEmitter,
    HostListener,
    OnDestroy,
    OnInit,
    Output
} from '@angular/core';

import {
    Router
} from '@angular/router';
import {ToastrService} from 'ngx-toastr';

import {
    Subject,
    takeUntil
} from 'rxjs';

import {
    AutenticacaoService
} from '@/core/autenticacao/services/autenticacao.service';

import {
    MicrosoftSsoService
} from '@/core/autenticacao/services/microsoft-sso.service';

import {
    UsuarioAutenticadoService
} from '@/core/autenticacao/services/usuario-autenticado.service';

@Component({
    selector: 'app-user',
    templateUrl:
        './user.component.html',
    styleUrls: [
        './user.component.scss'
    ],
    standalone: false
})
export class UserComponent
    implements OnInit, OnDestroy {

    @Output()
    menuUsuarioAberto =
        new EventEmitter<void>();

    userName = 'Usuário';

    userEmail = '';

    menuAberto = false;

    get userInitials(): string {
        const partesNome =
            this.userName
                .trim()
                .split(/\s+/)
                .filter(Boolean);

        if (partesNome.length === 0) {
            return 'U';
        }

        if (partesNome.length === 1) {
            return partesNome[0]
                .charAt(0)
                .toUpperCase();
        }

        return (
            partesNome[0].charAt(0) +
            partesNome[
                partesNome.length - 1
            ].charAt(0)
        ).toUpperCase();
    }

    private readonly destroy$ =
        new Subject<void>();

    constructor(
        private autenticacaoService:
            AutenticacaoService,
        private microsoftSsoService:
            MicrosoftSsoService,
        private usuarioAutenticadoService:
            UsuarioAutenticadoService,
        private router: Router,
        private toastr: ToastrService,
        private elementRef:
            ElementRef<HTMLElement>
    ) {}

    ngOnInit(): void {
        this.usuarioAutenticadoService
            .retornarUser()
            .pipe(
                takeUntil(
                    this.destroy$
                )
            )
            .subscribe((usuario) => {
                this.userEmail =
                    usuario?.sub ?? '';

                this.userName =
                    this.criarNomeExibicao(
                        this.userEmail
                    );
            });
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    alternarMenu(
        event: MouseEvent
    ): void {
        event.stopPropagation();

        const deveAbrir =
            !this.menuAberto;

        this.menuAberto =
            deveAbrir;

        if (deveAbrir) {
            this.menuUsuarioAberto.emit();
        }
    }

    fecharMenu(): void {
        this.menuAberto = false;
    }

    executarAcaoEmBreve(): void {
        this.fecharMenu();
    }

    @HostListener(
        'document:keydown.escape'
    )
    fecharMenuComEscape(): void {
        this.fecharMenu();
    }

    @HostListener(
        'document:click',
        ['$event']
    )
    fecharMenuAoClicarFora(
        event: MouseEvent
    ): void {
        if (!this.menuAberto) {
            return;
        }

        const alvo =
            event.target as Node | null;

        if (
            alvo &&
            !this.elementRef
                .nativeElement
                .contains(alvo)
        ) {
            this.fecharMenu();
        }
    }

    logout(): void {
        this.fecharMenu();

        const usuario = this.usuarioAutenticadoService;
        if (!usuario.sessaoAtual(usuario.retornarGeracaoSessao())) {
            // A sessão de outra aba não deve sofrer logout remoto ou limpeza do MSAL.
            this.autenticacaoService.limparSessaoLocal();
            void this.router.navigate(['/login']);
            return;
        }

        this.autenticacaoService
            .logout()
            .subscribe({
                next: () => {
                    void this.finalizarLogout();
                },
                error: () => {
                    this.toastr.warning('Sessão encerrada neste navegador. O servidor não confirmou a saída.');
                    void this.finalizarLogout();
                }
            });
    }

    private criarNomeExibicao(
        email: string
    ): string {
        const identificador =
            email.split('@')[0];

        if (!identificador) {
            return 'Usuário';
        }

        return identificador
            .split(/[._-]+/)
            .filter(Boolean)
            .map(
                (parte) =>
                    parte
                        .charAt(0)
                        .toUpperCase() +
                    parte
                        .slice(1)
                        .toLowerCase()
            )
            .join(' ');
    }

    private async finalizarLogout():
        Promise<void> {

        const usuario = this.usuarioAutenticadoService;
        const sessao = usuario.retornarGeracaoSessao();
        try {
            await this.microsoftSsoService
                .limparCacheLocal(() => usuario.sessaoAtual(sessao));
        } catch {
            // A sessão interna já foi encerrada.
        }

        if (!usuario.sessaoAtual(sessao)) {
            return;
        }
        await this.router.navigate([
            '/login'
        ]);
    }
}