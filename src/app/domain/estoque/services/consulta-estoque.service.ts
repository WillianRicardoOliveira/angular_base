import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'environments/environment';

import type { EstabelecimentoParaEntrada, PaginaProdutosParaEntrada } from './entrada-estoque.service';

export interface SaldoEstoque {
    idEstabelecimento: number;
    idProduto: number;
    idUnidadeMedida: number;
    codigoUnidadeMedida: string;
    saldoFisico: string;
}

export interface MovimentoEstoque {
    id: number;
    tipo: 'ENTRADA' | 'ESTORNO';
    quantidade: string;
    idUnidadeMedida: number;
    idUsuario: number;
    referenciaOrigem: string | null;
    idMovimentoOriginal: number | null;
    motivoEstorno: string | null;
    registradoEm: string;
    entradaEstornada: boolean;
}

export interface PaginaMovimentosEstoque {
    content: MovimentoEstoque[];
    totalElements: number;
    page: number;
    size: number;
}

@Injectable({ providedIn: 'root' })
export class ConsultaEstoqueService {
    private readonly api = `${environment.api}/estoque`;

    constructor(private readonly http: HttpClient) {}

    listarEstabelecimentos(): Observable<EstabelecimentoParaEntrada[]> {
        return this.http.get<EstabelecimentoParaEntrada[]>(`${this.api}/estabelecimentos`);
    }

    pesquisarProdutos(
        idEstabelecimento: number, filtro = '', page = 0, size = 20
    ): Observable<PaginaProdutosParaEntrada> {
        const params = new HttpParams()
            .set('idEstabelecimento', idEstabelecimento)
            .set('filtro', filtro)
            .set('page', page)
            .set('size', size);
        return this.http.get<PaginaProdutosParaEntrada>(`${this.api}/produtos`, { params });
    }

    consultarHistorico(
        idEstabelecimento: number, idProduto: number, page = 0, size = 20, referencia = ''
    ): Observable<PaginaMovimentosEstoque> {
        const params = new HttpParams()
            .set('idEstabelecimento', idEstabelecimento)
            .set('idProduto', idProduto)
            .set('page', page)
            .set('size', size);

        const termo = referencia.trim();
        const parametros = termo ? params.set('referencia', termo) : params;

        return this.http.get<PaginaMovimentosEstoque>(`${this.api}/movimentos`, { params: parametros });
    }

    consultarSaldo(idEstabelecimento: number, idProduto: number): Observable<SaldoEstoque> {
        const params = new HttpParams()
            .set('idEstabelecimento', idEstabelecimento)
            .set('idProduto', idProduto);

        return this.http.get<SaldoEstoque>(`${this.api}/saldo`, { params });
    }
}
