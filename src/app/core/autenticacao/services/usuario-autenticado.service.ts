import {identificadorValido} from '@/core/identificador';
import {Injectable} from '@angular/core';
import {
    BehaviorSubject,
    Observable
} from 'rxjs';
import jwt_decode from 'jwt-decode';

import {TokenJwt} from '@/core/autenticacao/models/token-jwt.model';
import {TokenPayload} from '@/core/autenticacao/models/token-payload.model';
import {TokenService} from '@/core/autenticacao/services/token.service';
import {AutorizacaoService} from '@/core/autorizacao/services/autorizacao.service';

@Injectable({
    providedIn: 'root'
})
export class UsuarioAutenticadoService {
    private geracao = 0;
    private acesso = '';
    private renovacao = '';

    private readonly usuarioSubject =
        new BehaviorSubject<TokenPayload | null>(
            null
        );

    constructor(
        private tokenService: TokenService,
        private autorizacaoService:
            AutorizacaoService
    ) {
        this.acesso = this.tokenService.retornarToken();
        this.renovacao = (this.tokenService.referenciaWeb || this.tokenService.retornarRefreshToken());
        if (this.tokenService.possuiToken()) {
            this.decodificarJWT();
        }
    }

    decodificarJWT(): void {
        const token =
            this.tokenService.retornarToken();

        if (!token) {
            this.usuarioSubject.next(null);
            return;
        }

        try {
            this.usuarioSubject.next(this.lerIdentidade(token));
        } catch {
            this.logout();
        }
    }

    private lerIdentidade(token: string): TokenPayload {
        const usuario = jwt_decode<TokenPayload>(token);
        const lerId = (valor: unknown): string => {
            if (usuario.versaoIds === '2' && identificadorValido(valor)) {
                return valor;
            }
            if (usuario.versaoIds === undefined && typeof valor === 'number' &&
                Number.isSafeInteger(valor) && valor > 0) {
                return String(valor);
            }
            throw new Error('Identificador da sessão inválido.');
        };
        if (!usuario.sub || !usuario.iss || (usuario.origem !== 'TENANT' &&
            (usuario.origem !== 'PLATAFORMA' || usuario.tenantId !== undefined))) {
            throw new Error('Identidade da sessão inválida.');
        }
        usuario.id = lerId(usuario.id);
        if (usuario.origem === 'TENANT') {
            usuario.tenantId = lerId(usuario.tenantId);
        }
        return usuario;
    }

    retornarGeracaoSessao(): number {
        return this.geracao;
    }

    // Outra aba pode ter substituído ou removido o par antes de qualquer evento storage.
    sessaoAtual(geracao: number): boolean {
        return geracao === this.geracao &&
            this.acesso === this.tokenService.retornarToken() &&
            this.renovacao === (this.tokenService.referenciaWeb || this.tokenService.retornarRefreshToken());
    }

    retornarUser():
        Observable<TokenPayload | null> {
        return this.usuarioSubject.asObservable();
    }

    retornarOrigem(): TokenPayload['origem'] | null {
        return this.usuarioSubject.value?.origem ?? null;
    }

    retornarToken(): string {
        return this.tokenService.retornarToken();
    }

    salvarTokens(tokens: TokenJwt, renovacao = false): void {
        const novo = this.lerIdentidade(tokens.token);
        const atual = this.usuarioSubject.value;
        const vinculo = tokens.referencia || tokens.refreshToken;
        if (!vinculo || (tokens.referencia && tokens.refreshToken) ||
            (renovacao && (tokens.referencia || '') !== (this.tokenService.referenciaWeb || '')) ||
            (renovacao && (!atual ||
            novo.id !== atual.id || novo.sub !== atual.sub || novo.iss !== atual.iss ||
            novo.origem !== atual.origem || novo.tenantId !== atual.tenantId))) {
            throw new Error('Identidade da renovação incompatível.');
        }

        if (!renovacao) {
            this.geracao++;
            this.autorizacaoService.limpar();
        }
        if (tokens.referencia) {
            this.tokenService.salvarWeb(tokens.token, tokens.referencia);
        } else {
            this.tokenService.salvarToken(tokens.token);
            this.tokenService.salvarRefreshToken(vinculo);
        }
        this.acesso = tokens.token;
        this.renovacao = vinculo;
        this.usuarioSubject.next(novo);
    }

    logout(): void {
        if (this.sessaoAtual(this.geracao)) {
            this.tokenService.excluirTokens();
        }
        this.geracao++;
        this.acesso = '';
        this.renovacao = '';
        this.autorizacaoService.limpar();
        this.usuarioSubject.next(null);
    }

    estaLogado(): boolean {
        return this.sessaoAtual(this.geracao) && this.tokenService.possuiToken();
    }
}