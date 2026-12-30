import {capturarConvite} from '@/core/autenticacao/retorno-convite';
import {enableProdMode, provideZoneChangeDetection} from '@angular/core';
import {platformBrowserDynamic} from '@angular/platform-browser-dynamic';

import {AppModule} from './app/app.module';
import {capturarConviteOnboarding} from './app/domain/plataforma/organizacao/convite/onboarding/onboarding-fragmento';
import {environment} from './environments/environment';

capturarConvite(window);
capturarConviteOnboarding(window);

if (environment.production) {
    enableProdMode();
}

(window as any).PF = {
    config: {
        mode: 'bs4'
    }
};

platformBrowserDynamic()
    .bootstrapModule(AppModule, { applicationProviders: [provideZoneChangeDetection()], })
    .catch(() => console.error('Falha ao iniciar o ERP.'));
