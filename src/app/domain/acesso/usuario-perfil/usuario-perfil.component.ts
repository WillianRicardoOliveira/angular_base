import {identificadorValido} from '@/core/identificador';
import {
    Component,
    DestroyRef,
    OnInit,
    inject
} from '@angular/core';

import {
    takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
    FormBuilder,
    FormControl,
    FormGroup,
    Validators,
    ValidationErrors,
    AbstractControl
} from '@angular/forms';

import {
    ActivatedRoute,
    Router
} from '@angular/router';

import {
    catchError,
    map,
    of,
    skip,
    switchMap,
    tap,
    timer
} from 'rxjs';

import {
    ToastrService
} from 'ngx-toastr';

import {
    ChavePermissao
} from '@/core/autorizacao/models/chave-permissao';

import {
    AutorizacaoService
} from '@/core/autorizacao/services/autorizacao.service';

import {
    ContextoOrganizacaoService
} from '@/core/organizacao/services/contexto-organizacao.service';

import {
    Empresa,
    Estabelecimento,
    UsuarioPerfil
} from '@/interfaces/interfaces';

import {
    UsuarioPerfilService,
    VincularUsuarioPerfil
} from './services/usuario-perfil.service';

import {
    ItemBreadcrumbPagina
} from '@components/cabecalho-pagina/cabecalho-pagina.component';

import {
    EmpresaService
} from '@/domain/configuracao/empresa/services/empresa.service';

import {
    EstabelecimentoService
} from '@/domain/configuracao/estabelecimento/services/estabelecimento.service';

@Component({
    selector: 'app-usuario-perfil',
    templateUrl:
        './usuario-perfil.component.html',
    styleUrls: [
        './usuario-perfil.component.scss'
    ],
    standalone: false
})
export class UsuarioPerfilComponent
    implements OnInit {

    private readonly service =
        inject(
            UsuarioPerfilService
        );

    private readonly autorizacaoService =
        inject(
            AutorizacaoService
        );

    private readonly contextoOrganizacaoService =
        inject(
            ContextoOrganizacaoService
        );

    private readonly builder =
        inject(
            FormBuilder
        );

    private readonly empresaService =
        inject(EmpresaService);

    private readonly estabelecimentoService =
        inject(EstabelecimentoService);

    private readonly route =
        inject(
            ActivatedRoute
        );

    private readonly router =
        inject(
            Router
        );

    private readonly toastr =
        inject(
            ToastrService
        );

    private readonly destroyRef =
        inject(
            DestroyRef
        );

    idUsuario = '';

    pagina =
        'Perfis do usuário';

    descricao =
        'Gerencie os perfis vinculados ao usuário';

    breadcrumb: ItemBreadcrumbPagina[] = [
        {
            titulo:
                'Acesso e Segurança'
        },
        {
            titulo:
                'Usuários',
            rota:
                '/acesso/usuarios'
        }
    ];

    coluna = [
        'Código do perfil',
        'Perfil',
        'Status',
        'Abrangência',
        'Código do alvo'
    ];

    lista:
        UsuarioPerfil[] = [];

    totalRegistros = 0;

    isLista = true;

    isFormulario = false;

    isVisualizacao = false;

    formulario!: FormGroup;

    readonly alvoPesquisaControl =
        new FormControl<Empresa | Estabelecimento | string>('', {
            nonNullable: true
        });

    alvosAbrangencia: (Empresa | Estabelecimento)[] = [];

    get podeCriar(): boolean {
        return this.autorizacaoService
            .possuiPermissao(
                ChavePermissao
                    .UsuarioPerfilCriar
            );
    }

    get podeExcluir(): boolean {
        return this.autorizacaoService
            .possuiPermissao(
                ChavePermissao
                    .UsuarioPerfilExcluir
            );
    }

    get podeDetalhar(): boolean {
        return this.autorizacaoService
            .possuiPermissao(
                ChavePermissao
                    .UsuarioPerfilDetalhar
            );
    }

    ngOnInit(): void {
        const parametro =
            this.route.snapshot
                .paramMap
                .get('idUsuario');

        this.idUsuario =
            parametro ?? '';

        if (
            !identificadorValido(this.idUsuario)
        ) {
            void this.router.navigate([
                '/acesso/usuarios'
            ]);

            return;
        }

        this.configurarPesquisaDeAlvo();
        this.configurarAtualizacaoPorOrganizacao();
        this.carregarLista();
    }

    carregarLista(): void {
        this.service
            .listarPorUsuario(
                this.idUsuario
            )
            .subscribe({
                next: (lista) => {
                    this.lista = lista.map((item) => ({
                        id: item.id,
                        idPerfil: item.idPerfil,
                        perfil: item.perfil,
                        status: item.status,
                        tipoAbrangencia:
                            this.formatarTipoAbrangencia(
                                item.tipoAbrangencia
                            ),
                        idAlvoAbrangencia:
                            item.idAlvoAbrangencia ?? null
                    }));

                    this.totalRegistros =
                        lista.length;
                },
                error: () => {
                    this.toastr.error(
                        'Não foi possível carregar os perfis do usuário'
                    );
                }
            });
    }

    private configurarPesquisaDeAlvo(): void {
        this.alvoPesquisaControl.valueChanges
            .pipe(
                tap((valor) => {
                    this.alvosAbrangencia = [];

                    if (typeof valor === 'string') {
                        this.formulario
                            ?.get('idAlvoAbrangencia')
                            ?.reset(null, { emitEvent: false });
                    }
                }),
                switchMap((valor) => {
                    const tipo = this.formulario
                        ?.get('tipoAbrangencia')?.value;

                    if (
                        typeof valor !== 'string' ||
                        !valor.trim() ||
                        !this.isFormulario ||
                        this.isVisualizacao ||
                        !this.podeCriar ||
                        (tipo !== 'EMPRESA' &&
                            tipo !== 'ESTABELECIMENTO')
                    ) {
                        return of<(Empresa | Estabelecimento)[]>([]);
                    }

                    const filtro = valor.trim();

                    return timer(300).pipe(
                        switchMap(() => {
                            if (tipo === 'EMPRESA') {
                                return this.empresaService
                                    .listar(filtro, 0, 20)
                                    .pipe(
                                        map(
                                            (pagina): (Empresa | Estabelecimento)[] =>
                                                pagina.content
                                        )
                                    );
                            }

                            return this.estabelecimentoService
                                .listar(0, 20, 'nome,asc', filtro)
                                .pipe(
                                    map(
                                        (pagina): (Empresa | Estabelecimento)[] =>
                                            pagina.content
                                    )
                                );
                        }),
                        catchError(() => {
                            this.toastr.error(
                                'Não foi possível pesquisar as opções de abrangência.'
                            );

                            return of<(Empresa | Estabelecimento)[]>([]);
                        })
                    );
                }),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe((opcoes) => {
                this.alvosAbrangencia = opcoes;
            });
    }

    selecionarAlvoAbrangencia(
        alvo: Empresa | Estabelecimento
    ): void {
        const controle =
            this.formulario.get('idAlvoAbrangencia');

        if (
            this.isVisualizacao ||
            !this.podeCriar ||
            !controle ||
            controle.disabled
        ) {
            return;
        }

        controle.setValue(alvo.id ?? null);
        controle.markAsDirty();
        controle.markAsTouched();
    }

    exibirAlvoAbrangencia(
        valor: Empresa | Estabelecimento | string | null
    ): string {
        if (!valor) {
            return '';
        }

        return typeof valor === 'string'
            ? valor
            : valor.nome;
    }

    validarCodigoAlvo(controle: AbstractControl): ValidationErrors | null {
        if(identificadorValido(controle.value)) {
            return null;
        } else {
            return { codigoAlvoInvalido: true };
        }
    }

    botaoAdicionar(): void {
        if (!this.podeCriar) {
            return;
        }

        this.isLista = false;
        this.isFormulario = true;
        this.isVisualizacao = false;

        this.formulario = this.builder.group({
            idUsuario: [
                this.idUsuario,
                Validators.required
            ],
            idPerfil: [
                null,
                [Validators.required, controle => identificadorValido(controle.value) ? null : {idInvalido: true}]
            ],
            tipoAbrangencia: [
                'ORGANIZACAO',
                Validators.required
            ],
            idAlvoAbrangencia: [
                { value: null, disabled: true },
                this.validarCodigoAlvo
            ]
        });

        const tipoAbrangencia =
            this.formulario.get('tipoAbrangencia')!;

        const idAlvoAbrangencia =
            this.formulario.get('idAlvoAbrangencia')!;

        tipoAbrangencia.valueChanges
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((tipo: string) => {
                this.alvoPesquisaControl.reset('');

                if (
                    tipo === 'EMPRESA' ||
                    tipo === 'ESTABELECIMENTO'
                ) {
                    idAlvoAbrangencia.enable({
                        emitEvent: false
                    });
                } else {
                    idAlvoAbrangencia.disable({
                        emitEvent: false
                    });
                }
            });
    }

    botaoVisualizar(
        id: string
    ): void {
        if (!this.podeDetalhar) {
            return;
        }

        this.service
            .detalhar(id)
            .subscribe({
                next: (dados) => {
                    this.isLista = false;
                    this.isFormulario = true;
                    this.isVisualizacao = true;

                    this.formulario =
                        this.builder.group({
                            id: [
                                dados.id
                            ],
                            idUsuario: [
                                dados.idUsuario
                            ],
                            usuario: [
                                dados.usuario
                            ],
                            idPerfil: [
                                dados.idPerfil
                            ],
                            perfil: [
                                dados.perfil
                            ],
                            status: [
                                dados.status
                            ],
                            tipoAbrangencia: [
                                this.formatarTipoAbrangencia(
                                    dados.tipoAbrangencia
                                )
                            ],
                            idAlvoAbrangencia: [
                                dados.idAlvoAbrangencia
                                    ?? 'Não informado'
                            ]
                        });

                    this.formulario.disable();
                },
                error: () => {
                    this.toastr.error(
                        'Não foi possível detalhar o perfil do usuário'
                    );
                }
            });
    }

    salvar(): void {
        if (
            this.isVisualizacao ||
            !this.podeCriar ||
            this.formulario.invalid
        ) {
            return;
        }

        const valores = this.formulario.getRawValue();

        const dados: VincularUsuarioPerfil = {
            idUsuario: valores.idUsuario,
            idPerfil: valores.idPerfil,
            abrangencia:
                valores.tipoAbrangencia === 'ORGANIZACAO'
                    ? null
                    : {
                        tipo: valores.tipoAbrangencia,
                        idAlvo: valores.idAlvoAbrangencia
                    }
        };

        this.service
            .cadastrar(dados)
            .subscribe({
                next: () => {
                    this.cancelar();
                    this.carregarLista();

                    this.toastr.success(
                        'Perfil vinculado com sucesso'
                    );
                },
                error: () => {
                    this.toastr.error(
                        'Não foi possível vincular o perfil'
                    );
                }
            });
    }

    botaoExcluir(
        id: string
    ): void {
        if (!this.podeExcluir) {
            return;
        }

        this.service
            .excluir(id)
            .subscribe({
                next: () => {
                    this.carregarLista();

                    this.toastr.info(
                        'Perfil removido do usuário'
                    );
                },
                error: () => {
                    this.toastr.error(
                        'Não foi possível remover o perfil do usuário'
                    );
                }
            });
    }

    cancelar(): void {
        this.isLista = true;
        this.isFormulario = false;
        this.isVisualizacao = false;

        this.alvoPesquisaControl.reset('');

        if (this.formulario) {
            this.formulario.reset();
        }
    }

    voltar(): void {
        void this.router.navigate([
            '/acesso/usuarios'
        ]);
    }

    private formatarTipoAbrangencia(
        tipo: string | null | undefined
    ): string {
        const nomes: Record<string, string> = {
            ORGANIZACAO: 'Organização',
            EMPRESA: 'Empresa',
            ESTABELECIMENTO: 'Estabelecimento'
        };

        if (!tipo) {
            return 'Não informada';
        }

        return nomes[tipo] ?? tipo;
    }

    private configurarAtualizacaoPorOrganizacao(): void {
        this.contextoOrganizacaoService
            .retornarOrganizacaoProntaObservable()
            .pipe(
                skip(1),
                takeUntilDestroyed(
                    this.destroyRef
                )
            )
            .subscribe((organizacao) => {
                this.limparEstadoPorTrocaOrganizacao();

                if (organizacao) {
                    this.voltar();
                }
            });
    }

    private limparEstadoPorTrocaOrganizacao(): void {
        this.cancelar();

        this.lista = [];
        this.totalRegistros = 0;
    }
}