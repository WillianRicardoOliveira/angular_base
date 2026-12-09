import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'environments/environment';

import {
    MarcaAtualizacao,
    MarcaDetalhe,
    MarcaEntrada,
    MarcaLista
} from '../models/marca.model';

/** Comunicação HTTP do Cadastro de Marcas. */
@Injectable({
    providedIn: 'root'
})
export class MarcaService {
    private readonly api = `${environment.api}/cadastro/marca`;

    constructor(private readonly http: HttpClient) {}

    /** Consulta paginada com filtros aplicados pelo backend. */
    listar(
        page = 0,
        size = 10,
        filtro = '',
        status: 'ATIVO' | 'INATIVO' | 'REMOVIDO' = 'ATIVO',
        sort = 'id,desc'
    ): Observable<{ content: MarcaLista[]; totalElements: number }> {
        let params = new HttpParams()
            .set('page', page)
            .set('size', size)
            .set('status', status)
            .set('sort', sort);

        if (filtro) {
            params = params.set('filtro', filtro);
        }

        return this.http.get<{
            content: MarcaLista[];
            totalElements: number;
        }>(this.api, { params });
    }

    cadastrar(dados: MarcaEntrada): Observable<MarcaDetalhe> {
        return this.http.post<MarcaDetalhe>(this.api, dados);
    }

    atualizar(dados: MarcaAtualizacao): Observable<MarcaDetalhe> {
        return this.http.put<MarcaDetalhe>(this.api, dados);
    }

    detalhar(id: number): Observable<MarcaDetalhe> {
        return this.http.get<MarcaDetalhe>(`${this.api}/${id}`);
    }

    inativar(id: number): Observable<MarcaDetalhe> {
        return this.http.put<MarcaDetalhe>(
            `${this.api}/${id}/inativar`,
            null
        );
    }

    reativar(id: number): Observable<MarcaDetalhe> {
        return this.http.put<MarcaDetalhe>(
            `${this.api}/${id}/reativar`,
            null
        );
    }

    excluir(id: number): Observable<void> {
        return this.http.delete<void>(`${this.api}/${id}`);
    }

    /** Consulta as Marcas ATIVAS disponíveis na organização atual. */
    listarOpcoes(): Observable<MarcaLista[]> {
        return this.http.get<MarcaLista[]>(`${this.api}/opcoes`);
    }
}
