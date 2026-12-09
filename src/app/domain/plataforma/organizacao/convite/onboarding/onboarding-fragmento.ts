export interface ConviteOnboarding {
    readonly operacao: number;
    readonly subdominio: string;
    readonly token: string;
}

let conviteCapturado: ConviteOnboarding | undefined;

export function capturarConviteOnboarding(janela: Window): void {
    const {pathname, search, hash} = janela.location;
    if (!/^\/convites\/organizacao\/onboarding\/?$/.test(pathname) || !hash) {
        return;
    }

    // Remove o fragmento antes da navegação Angular e de qualquer chamada de API.
    try {
        janela.history.replaceState(janela.history.state, '', pathname + search);
    } catch {
        return;
    }

    if (hash.length > 400) {
        return;
    }
    const parametros = new URLSearchParams(hash.slice(1));
    let quantidade = 0;
    parametros.forEach(() => quantidade++);
    if (quantidade !== 4 ||
        ['fluxo', 'operacao', 'subdominio', 'token'].some(campo => parametros.getAll(campo).length !== 1)) {
        return;
    }
    const operacaoBruta = parametros.get('operacao') ?? '';
    const subdominio = parametros.get('subdominio') ?? '';
    const token = parametros.get('token') ?? '';
    const operacao = Number(operacaoBruta);
    if (parametros.get('fluxo') !== 'onboarding' || !/^[1-9][0-9]{0,15}$/.test(operacaoBruta) ||
        !Number.isSafeInteger(operacao) || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(subdominio) ||
        subdominio.startsWith('xn--') || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
        return;
    }
    conviteCapturado = {operacao, subdominio, token};
}

export function obterConviteOnboarding(): ConviteOnboarding | undefined {
    const convite = conviteCapturado;
    conviteCapturado = undefined;
    return convite;
}
