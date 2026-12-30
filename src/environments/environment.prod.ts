import type {AmbientePublico} from './ambiente-publico';

export const environment = {
    production: true,
    api: 'https://api.willi10700.c44.integrator.host',

    sso: {
        clientId: 'e807cbd8-3d3c-4292-a7df-e8f1e94076e6',
        tenantId: '58cef822-b53b-49c4-9241-87216ef31a4f',
        apiScope:
            'api://e807cbd8-3d3c-4292-a7df-e8f1e94076e6/Employees.Read.All'
    }
} satisfies AmbientePublico;
