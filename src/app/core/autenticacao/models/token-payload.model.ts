export interface TokenPayload {
    id: number;
    sub: string;
    jti: string;
    origem: 'PLATAFORMA' | 'TENANT';
    iss: string;
    exp: number;
}