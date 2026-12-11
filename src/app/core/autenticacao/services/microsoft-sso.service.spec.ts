import {TestBed} from '@angular/core/testing';
import {MsalService} from '@azure/msal-angular';
import {
    AccountInfo,
    AuthenticationResult,
    IPublicClientApplication
} from '@azure/msal-browser';
import {firstValueFrom, of} from 'rxjs';

import {
    requisicaoLoginSso
} from '@/core/autenticacao/configuracoes/msal.config';

import {MicrosoftSsoService} from './microsoft-sso.service';

describe('MicrosoftSsoService', () => {
    let service: MicrosoftSsoService;
    let msalServiceMock: jasmine.SpyObj<MsalService>;
    let resolverMsal: jasmine.Spy;
    let instanciaMsalMock:
        jasmine.SpyObj<IPublicClientApplication>;

    beforeEach(() => {
        instanciaMsalMock =
            jasmine.createSpyObj<IPublicClientApplication>(
                'IPublicClientApplication',
                [
                    'initialize',
                    'setActiveAccount',
                    'clearCache'
                ]
            );

        msalServiceMock =
            jasmine.createSpyObj<MsalService>(
                'MsalService',
                ['loginPopup'],
                {
                    instance: instanciaMsalMock
                }
            );

        resolverMsal = jasmine.createSpy('resolverMsal').and.returnValue(msalServiceMock);
        instanciaMsalMock.initialize.and.returnValue(Promise.resolve());
        instanciaMsalMock.clearCache.and.returnValue(Promise.resolve());

        TestBed.configureTestingModule({
            providers: [
                MicrosoftSsoService,
                {
                    provide: MsalService,
                    useFactory: resolverMsal
                }
            ]
        });

        service = TestBed.inject(MicrosoftSsoService);
    });

    it('deve ser criado sem resolver nem inicializar o MSAL', () => {
        expect(service).toBeTruthy();
        expect(resolverMsal).not.toHaveBeenCalled();
        expect(instanciaMsalMock.initialize).not.toHaveBeenCalled();
    });

    it('deve autenticar e retornar o access token Microsoft', async () => {
        const conta = {
            homeAccountId: 'home-account-id',
            environment: 'login.microsoftonline.com',
            tenantId: 'tenant-id',
            username: 'usuario@empresa.com',
            localAccountId: 'local-account-id',
            name: 'Usuário'
        } as AccountInfo;

        const resultado = {
            account: conta,
            accessToken: 'access-token-microsoft'
        } as AuthenticationResult;

        msalServiceMock.loginPopup.and.returnValue(
            of(resultado)
        );

        expect(await firstValueFrom(service.login())).toBe('access-token-microsoft');

        expect(
            msalServiceMock.loginPopup
        ).toHaveBeenCalledOnceWith(requisicaoLoginSso);

        expect(
            instanciaMsalMock.setActiveAccount
        ).toHaveBeenCalledOnceWith(conta);
    });

    it('deve compartilhar a inicializacao entre chamadas concorrentes', async () => {
        let liberarInicializacao!: () => void;
        instanciaMsalMock.initialize.and.returnValue(new Promise<void>(resolve => {
            liberarInicializacao = resolve;
        }));

        const primeira = service.limparCacheLocal();
        const segunda = service.limparCacheLocal();

        expect(resolverMsal).toHaveBeenCalledTimes(1);
        expect(instanciaMsalMock.initialize).toHaveBeenCalledTimes(1);
        expect(instanciaMsalMock.clearCache).not.toHaveBeenCalled();

        liberarInicializacao();
        await Promise.all([primeira, segunda]);

        expect(instanciaMsalMock.clearCache).toHaveBeenCalledTimes(2);
    });

    it('deve tentar inicializar novamente depois de uma falha', async () => {
        const falha = new Error('Falha ao inicializar o MSAL');
        instanciaMsalMock.initialize.and.callFake(() => Promise.reject(falha));

        await expectAsync(service.limparCacheLocal()).toBeRejectedWith(falha);
        expect(instanciaMsalMock.clearCache).not.toHaveBeenCalled();

        instanciaMsalMock.initialize.and.returnValue(Promise.resolve());
        await service.limparCacheLocal();

        expect(instanciaMsalMock.initialize).toHaveBeenCalledTimes(2);
        expect(instanciaMsalMock.clearCache).toHaveBeenCalledTimes(1);
    });

    it('deve limpar o cache local do MSAL', async () => {
        instanciaMsalMock.clearCache.and.returnValue(
            Promise.resolve()
        );

        await service.limparCacheLocal();

        expect(
            instanciaMsalMock.clearCache
        ).toHaveBeenCalledTimes(1);
    });
});