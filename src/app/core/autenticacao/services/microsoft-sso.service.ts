import {Injectable, Injector} from '@angular/core';
import {MsalService} from '@azure/msal-angular';
import {defer, filter, map, Observable, switchMap, tap} from 'rxjs';

import {
    requisicaoLoginSso
} from '@/core/autenticacao/configuracoes/msal.config';

@Injectable({
    providedIn: 'root'
})
export class MicrosoftSsoService {
    private inicializacao?: Promise<MsalService>;

    constructor(private readonly injector: Injector) {}

    login(atual: () => boolean = () => true): Observable<string> {
        return defer(() => this.obterMsal()).pipe(
            filter(atual),
            switchMap(msal => msal.loginPopup(requisicaoLoginSso).pipe(
                filter(atual),
                tap(resultado => msal.instance.setActiveAccount(resultado.account)),
                map(resultado => resultado.accessToken)
            ))
        );
    }

    async limparCacheLocal(atual: () => boolean = () => true): Promise<void> {
        const msal = await this.obterMsal();
        if (atual()) {
            await msal.instance.clearCache();
        }
    }

    private obterMsal(): Promise<MsalService> {
        this.inicializacao ??= this.inicializarMsal().catch((erro: unknown) => {
            this.inicializacao = undefined;
            throw erro;
        });
        return this.inicializacao;
    }

    private async inicializarMsal(): Promise<MsalService> {
        const msal = this.injector.get(MsalService);
        await msal.instance.initialize();
        return msal;
    }
}
