export interface TokenPayload {
    id: string;
    sub: string;
    jti: string;
    origem: 'PLATAFORMA' | 'TENANT';
    versaoIds?: '2';
    tenantId?: string;
    iss: string;
    exp: number;
}