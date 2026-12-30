export interface AmbientePublico {
    production: boolean;
    api: string;
    sso: {
        clientId: string;
        tenantId: string;
        apiScope: string;
    };
}
