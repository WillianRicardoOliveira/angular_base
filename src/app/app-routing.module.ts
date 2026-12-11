import {
    inject,
    NgModule
} from '@angular/core';

import {
    CanActivateFn,
    Router,
    RouterModule,
    Routes
} from '@angular/router';

import {
    AutenticacaoGuard
} from '@/core/autenticacao/guards/autenticacao.guard';

import {
    NaoAutenticadoGuard
} from '@/core/autenticacao/guards/nao-autenticado.guard';

import { UsuarioAutenticadoService } from '@/core/autenticacao/services/usuario-autenticado.service';
import { AutorizacaoService } from '@/core/autorizacao/services/autorizacao.service';

import {
    PermissaoGuard
} from '@/core/autorizacao/guards/permissao.guard';

import {
    ChavePermissao
} from '@/core/autorizacao/models/chave-permissao';

import {
    ConfiguracaoInicialGuard
} from '@/domain/configuracao/configuracao-inicial/guards/configuracao-inicial.guard';

import {
    ConfiguracaoInicialPendenteGuard
} from '@/domain/configuracao/configuracao-inicial/guards/configuracao-inicial-pendente.guard';

import {
    PerfilComponent
} from '@/domain/acesso/perfil/perfil.component';

import {
    PerfilPermissaoComponent
} from '@/domain/acesso/perfil-permissao/perfil-permissao.component';

import {
    PermissaoComponent
} from '@/domain/acesso/permissao/permissao.component';

import {
    UsuarioComponent
} from '@/domain/acesso/usuario/usuario.component';

import {
    UsuarioEmpresaComponent
} from '@/domain/acesso/usuario-empresa/usuario-empresa.component';

import {
    UsuarioPerfilComponent
} from '@/domain/acesso/usuario-perfil/usuario-perfil.component';

import {
    UsuarioEstabelecimentoComponent
} from '@/domain/acesso/usuario-estabelecimento/usuario-estabelecimento.component';

import {
    ConfiguracaoInicialComponent
} from '@/domain/configuracao/configuracao-inicial/configuracao-inicial.component';

import {
    EmpresaComponent
} from '@/domain/configuracao/empresa/empresa.component';

import {
    EstabelecimentoComponent
} from '@/domain/configuracao/estabelecimento/estabelecimento.component';

import {
    AceiteConviteOrganizacaoComponent
} from '@/domain/plataforma/organizacao/convite/aceite/aceite-convite-organizacao.component';

import {
    OrganizacaoPlataformaComponent
} from '@/domain/plataforma/organizacao/organizacao-plataforma.component';

import {
    LoginComponent
} from '@modules/login/login.component';

import {
    MainComponent
} from '@modules/main/main.component';

import { CadastroProdutoComponent } from '@/domain/cadastro/produto/cadastro-produto.component';
import { MarcaComponent } from '@/domain/cadastro/marca/marca.component';

const DestinoInicialGuard: CanActivateFn = () => {
    const origem = inject(UsuarioAutenticadoService).retornarOrigem();
    if (origem === 'TENANT') {
        return ConfiguracaoInicialGuard();
    }
    if (origem === 'PLATAFORMA'
            && inject(AutorizacaoService).possuiPermissao(ChavePermissao.PlataformaTenantListar)) {
        return inject(Router).createUrlTree(['/plataforma/organizacoes']);
    }
    return false;
};

const routes: Routes = [
    {
        path: '',
        component: MainComponent,
        canActivate: [
            AutenticacaoGuard
        ],
        canActivateChild: [
            AutenticacaoGuard
        ],
        children: [
            {
                path: '',
                pathMatch: 'full',
                canActivate: [
                    DestinoInicialGuard
                ],
                children: []
            },
            {
                path: 'configuracao-inicial',
                component:
                    ConfiguracaoInicialComponent,
                canActivate: [
                    ConfiguracaoInicialPendenteGuard
                ]
            },
            {
                path:
                    'plataforma/organizacoes',
                component:
                    OrganizacaoPlataformaComponent,
                canActivate: [
                    PermissaoGuard
                ],
                data: {
                    permissao:
                        ChavePermissao
                            .PlataformaTenantListar
                }
            },
            {
                path: 'estoque/entradas',
                loadComponent: () => import('./domain/estoque/entrada/entrada-estoque.component')
                    .then(modulo => modulo.EntradaEstoqueComponent),
                canActivate: [ConfiguracaoInicialGuard, PermissaoGuard],
                data: { permissao: ChavePermissao.EstoqueEntradaRegistrar }
            },
            {
                path: 'estoque/saldo',
                loadComponent: () => import('./domain/estoque/saldo/saldo-estoque.component')
                    .then(modulo => modulo.SaldoEstoqueComponent),
                canActivate: [ConfiguracaoInicialGuard, PermissaoGuard],
                data: { permissao: ChavePermissao.EstoqueConsultar }
            },
            {
                path: 'cadastros/produtos',
                component: CadastroProdutoComponent,
                canActivate: [ConfiguracaoInicialGuard, PermissaoGuard],
                data: { permissao: ChavePermissao.ProdutoListar }
            },
            {
                path: 'cadastros/marcas',
                component: MarcaComponent,
                canActivate: [ConfiguracaoInicialGuard, PermissaoGuard],
                data: { permissao: ChavePermissao.MarcaListar }
            },
            {
                path: 'acesso/perfis',
                component: PerfilComponent,
                canActivate: [
                    ConfiguracaoInicialGuard,
                    PermissaoGuard
                ],
                data: {
                    permissao:
                        ChavePermissao
                            .PerfilListar
                }
            },
            {
                path:
                    'acesso/perfis/:idPerfil/permissoes',
                component:
                    PerfilPermissaoComponent,
                canActivate: [
                    ConfiguracaoInicialGuard,
                    PermissaoGuard
                ],
                data: {
                    permissao:
                        ChavePermissao
                            .PerfilPermissaoListar
                }
            },
            {
                path: 'acesso/permissoes',
                component:
                    PermissaoComponent,
                canActivate: [
                    ConfiguracaoInicialGuard,
                    PermissaoGuard
                ],
                data: {
                    permissao:
                        ChavePermissao
                            .PermissaoListar
                }
            },
            {
                path: 'acesso/usuarios',
                component:
                    UsuarioComponent,
                canActivate: [
                    ConfiguracaoInicialGuard,
                    PermissaoGuard
                ],
                data: {
                    permissao:
                        ChavePermissao
                            .UsuarioListar
                }
            },
            {
                path:
                    'acesso/usuarios/:idUsuario/perfis',
                component:
                    UsuarioPerfilComponent,
                canActivate: [
                    ConfiguracaoInicialGuard,
                    PermissaoGuard
                ],
                data: {
                    permissao:
                        ChavePermissao
                            .UsuarioPerfilListar
                }
            },
            {
                path:
                    'acesso/usuarios/:idUsuario/empresas',
                component:
                    UsuarioEmpresaComponent,
                canActivate: [
                    ConfiguracaoInicialGuard,
                    PermissaoGuard
                ],
                data: {
                    permissao:
                        ChavePermissao
                            .UsuarioEmpresaListar
                }
            },
            {
                path:
                    'acesso/usuarios/:idUsuario/empresas/:idUsuarioEmpresa/estabelecimentos',
                component:
                    UsuarioEstabelecimentoComponent,
                canActivate: [
                    ConfiguracaoInicialGuard,
                    PermissaoGuard
                ],
                data: {
                    permissao:
                        ChavePermissao
                            .UsuarioEstabelecimentoListar
                }
            },
            {
                path: 'configuracao/empresas',
                component:
                    EmpresaComponent,
                canActivate: [
                    PermissaoGuard
                ],
                data: {
                    permissoes: [
                        ChavePermissao
                            .EmpresaCriar,
                        ChavePermissao
                            .EmpresaListar
                    ]
                }
            },
            {
                path:
                    'configuracao/estabelecimentos',
                component:
                    EstabelecimentoComponent,
                canActivate: [
                    ConfiguracaoInicialGuard,
                    PermissaoGuard
                ],
                data: {
                    permissao:
                        ChavePermissao
                            .EstabelecimentoListar
                }
            }
        ]
    },
    {
        path: 'login',
        component:
            LoginComponent,
        canActivate: [
            NaoAutenticadoGuard
        ]
    },
    {
        path:
            'convites/organizacao/aceitar',
        component:
            AceiteConviteOrganizacaoComponent
    },
    {
        path: 'convites/organizacao/onboarding',
        loadComponent: () => import('./domain/plataforma/organizacao/convite/onboarding/onboarding.component')
            .then(modulo => modulo.OnboardingComponent)
    },
    {
        path: '**',
        redirectTo: ''
    }
];

@NgModule({
    imports: [
        RouterModule.forRoot(
            routes,
            {}
        )
    ],
    exports: [
        RouterModule
    ]
})
export class AppRoutingModule {
}
