import { Injectable } from '@angular/core';

const VERSAO = 'erp.sessao.versao';
const REFERENCIA = 'erp.sessao.web';
const ACCESS_TOKEN_KEY = 'accessToken';
const REFRESH_TOKEN_KEY = 'refreshToken';

@Injectable({
    providedIn: 'root'
})
export class TokenService {
    private acessoWeb = '';
    private referenciaAcesso = '';

    get versaoWeb(): string {
        return localStorage.getItem(VERSAO) ?? '';
    }

    get referenciaWeb(): string {
        const referencia = localStorage.getItem(REFERENCIA);
        return referencia && referencia === this.versaoWeb ? referencia : '';
    }

    get saidaPendente(): string {
        return /^fim:([a-zA-Z0-9_-]{43})$/.exec(this.versaoWeb)?.[1] ?? '';
    }

    confirmarSaida(referencia: string): void {
        if (referencia && referencia === this.saidaPendente) {
            localStorage.setItem(VERSAO, 'encerrada:' + referencia);
        }
    }

    salvarWeb(token: string, referencia: string): void {
        if (!/^[a-zA-Z0-9_-]{43}$/.test(referencia)) {
            throw new Error('Referência de sessão inválida.');
        }
        const versao = this.versaoWeb;
        if (versao.endsWith(':' + referencia)) {
            throw new Error('Sessão encerrada.');
        }
        // Uma renovação não deve republicar uma sessão encerrada em outra aba.
        if (versao !== referencia) {
            localStorage.removeItem(ACCESS_TOKEN_KEY);
            localStorage.removeItem(REFRESH_TOKEN_KEY);
            localStorage.setItem(VERSAO, referencia);
            localStorage.setItem(REFERENCIA, referencia);
        }
        if (this.referenciaWeb !== referencia) {
            throw new Error('A sessão mudou em outra aba.');
        }
        this.referenciaAcesso = referencia;
        this.acessoWeb = token;
    }

    salvarToken(token: string): void {
        localStorage.setItem(ACCESS_TOKEN_KEY, token);
    }

    salvarRefreshToken(refreshToken: string): void {
        localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }

    retornarToken(): string {
        const referencia = this.referenciaWeb;
        if (referencia) return referencia === this.referenciaAcesso ? this.acessoWeb : '';
        return localStorage.getItem(ACCESS_TOKEN_KEY) ?? '';
    }

    retornarRefreshToken(): string {
        if (this.referenciaWeb) return '';
        return localStorage.getItem(REFRESH_TOKEN_KEY) ?? '';
    }

    possuiToken(): boolean {
        return !!this.retornarToken();
    }

    possuiRefreshToken(): boolean {
        return !!this.referenciaWeb || !!this.retornarRefreshToken();
    }

    excluirToken(): void {
        this.acessoWeb = '';
        localStorage.removeItem(ACCESS_TOKEN_KEY);
    }

    excluirRefreshToken(): void {
        localStorage.removeItem(REFRESH_TOKEN_KEY);
    }

    excluirTokens(): void {
        const referencia = this.referenciaWeb;
        if (referencia) {
            localStorage.setItem(VERSAO, 'fim:' + referencia);
            localStorage.removeItem(REFERENCIA);
        }
        this.excluirToken();
        this.excluirRefreshToken();
    }
}
