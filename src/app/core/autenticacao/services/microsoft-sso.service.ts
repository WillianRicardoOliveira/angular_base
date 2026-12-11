import {Injectable, Injector} from '@angular/core';
import {MsalService} from '@azure/msal-angular';
import {defer, map, Observable, switchMap, tap} from 'rxjs';

import {
    requisicaoLoginSso
} from '@/core/autenticacao/configuracoes/msal.config';

@Injectable({
    providedIn: 'root'
})
export class MicrosoftSsoService {
    private inicializacao?: Promise<MsalService>;

    constructor(private readonly injector: Injector) {}

    login(): Observable<string> {
        return defer(() => this.obterMsal()).pipe(
            switchMap(msal => msal.loginPopup(requisicaoLoginSso).pipe(
                tap(resultado => msal.instance.setActiveAccount(resultado.account)),
                map(resultado => resultado.accessToken)
            ))
        );
    }

    async limparCacheLocal(): Promise<void> {
        const msal = await this.obterMsal();
        await msal.instance.clearCache();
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
