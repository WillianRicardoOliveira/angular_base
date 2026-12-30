import {
    inject
} from '@angular/core';

import {
    Router,
    UrlTree
} from '@angular/router';

import {
    catchError,
    map,
    Observable,
    of
} from 'rxjs';

import {
    ContextoOrganizacaoService
} from '@/core/organizacao/services/contexto-organizacao.service';

import {
    ConfiguracaoInicialService
} from '@/domain/configuracao/configuracao-inicial/services/configuracao-inicial.service';

import {ChavePermissao} from '@/core/autorizacao/models/chave-permissao';
import {AutorizacaoService} from '@/core/autorizacao/services/autorizacao.service';

export function destinoAposConfiguracao(autorizacao: AutorizacaoService): string {
    return autorizacao.possuiAlgumaPermissao([
        ChavePermissao.EmpresaCriar,
        ChavePermissao.EmpresaListar
    ]) ? '/configuracao/empresas' : '/';
}

export const ConfiguracaoInicialPendenteGuard =
    (): Observable<boolean | UrlTree> => {

        const service =
            inject(
                ConfiguracaoInicialService
            );

        const contextoOrganizacaoService =
            inject(
                ContextoOrganizacaoService
            );

        const autorizacao = inject(AutorizacaoService);
        const router =
            inject(
                Router
            );

        return service
            .consultar()
            .pipe(
                map((estado) => {
                    if (!contextoOrganizacaoService.estaTrocandoOrganizacao()) {
                        contextoOrganizacaoService.confirmarOrganizacaoPronta();
                    }

                    if (
                        estado.proximaEtapa !==
                        null
                    ) {
                        return true;
                    }

                    return router.createUrlTree([
                        destinoAposConfiguracao(autorizacao)
                    ]);
                }),
                catchError(
                    () =>
                        of(true)
                )
            );
    };