import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'environments/environment';

import type { EstabelecimentoParaEntrada, PaginaProdutosParaEntrada } from './entrada-estoque.service';

export interface SaldoEstoque {
    idEstabelecimento: string;
    idProduto: string;
    idUnidadeMedida: string;
    codigoUnidadeMedida: string;
    saldoFisico: string;
}

export interface MovimentoEstoque {
    id: string;
    tipo: 'ENTRADA' | 'ESTORNO';
    quantidade: string;
    idUnidadeMedida: string;
    idUsuario: string;
    referenciaOrigem: string | null;
    idMovimentoOriginal: string | null;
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
        idEstabelecimento: string, filtro = '', page = 0, size = 20
    ): Observable<PaginaProdutosParaEntrada> {
        const params = new HttpParams()
            .set('idEstabelecimento', idEstabelecimento)
            .set('filtro', filtro)
            .set('page', page)
            .set('size', size);
        return this.http.get<PaginaProdutosParaEntrada>(`${this.api}/produtos`, { params });
    }

    consultarHistorico(
        idEstabelecimento: string, idProduto: string, page = 0, size = 20, referencia = '',
        dataInicial = '', dataFinal = ''
    ): Observable<PaginaMovimentosEstoque> {
        const params = new HttpParams()
            .set('idEstabelecimento', idEstabelecimento)
            .set('idProduto', idProduto)
            .set('page', page)
            .set('size', size);

        const termo = referencia.trim();
        let parametros = termo ? params.set('referencia', termo) : params;
        if (dataInicial) { parametros = parametros.set('dataInicial', dataInicial); }
        if (dataFinal) { parametros = parametros.set('dataFinal', dataFinal); }

        return this.http.get<PaginaMovimentosEstoque>(`${this.api}/movimentos`, { params: parametros });
    }

    consultarSaldo(idEstabelecimento: string, idProduto: string): Observable<SaldoEstoque> {
        const params = new HttpParams()
            .set('idEstabelecimento', idEstabelecimento)
            .set('idProduto', idProduto);

        return this.http.get<SaldoEstoque>(`${this.api}/saldo`, { params });
    }
}
