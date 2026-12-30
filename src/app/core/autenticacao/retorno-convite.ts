import type {Router} from '@angular/router';

const aceite = '/convites/organizacao/aceitar';
let inicial = '';

// Somente o link recebido por e-mail pode iniciar o fluxo.
export function capturarConvite(janela: Window): void {
    inicial = '';
    const {protocol, pathname, hash, search} = janela.location;
    if (pathname !== aceite && pathname !== aceite + '/') return;

    try {
        janela.history.replaceState(janela.history.state, '', aceite);
    } catch {
        return;
    }
    if (protocol !== 'https:' || (!!hash === !!search)) return;
    const entrada = (hash || search).slice(1);
    if (entrada.length > 160) return;
    const parametros = new URLSearchParams(entrada);
    const token = parametros.get('token') ?? '';
    if (parametros.size === 1 && /^[A-Za-z0-9_-]{43}$/.test(token)) {
        inicial = token;
    }
}

// Apenas em memória na aba. O Router pode reter a última navegação.
export class RetornoConvite {
    #token: string;

    constructor(token: string) {
        this.#token = token;
    }

    static consumir(router: Router): string {
        const info = router.currentNavigation()?.extras.info;
        if (!(info instanceof RetornoConvite)) return '';
        const token = info.#token;
        info.#token = '';
        return token;
    }
}

export function obterConvite(router: Router): string {
    const token = inicial;
    inicial = '';
    return token || RetornoConvite.consumir(router);
}

export function destinoLogin(valor: string | null): string {
    const url = valor?.trim() ?? '';
    if (!url.startsWith('/') || url.startsWith('//') || url.startsWith('/login')) return '/';
    // Nunca propagar credenciais de um returnUrl antigo.
    return url.startsWith(aceite) ? aceite : url;
}

export function voltarDoLogin(router: Router, destino: string, token: string): void {
    if (destino === aceite && token) {
        void router.navigateByUrl(aceite, {info: new RetornoConvite(token)});
    } else {
        void router.navigateByUrl(destino);
    }
}
