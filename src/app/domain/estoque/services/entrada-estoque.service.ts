import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'environments/environment';

export interface DadosEntradaEstoque {
    idEstabelecimento: number;
    idProduto: number;
    quantidade: string;
    chaveIdempotencia: string;
    referenciaOrigem: string;
}

export interface EntradaEstoqueConfirmada {
    id: number;
    idEstabelecimento: number;
    idProduto: number;
    idUnidadeMedida: number;
    quantidade: string;
    referenciaOrigem: string;
    registradoEm: string;
}

export interface DadosEstornoEstoque {
    chaveIdempotencia: string;
    motivo: string;
}

export interface EstornoEstoqueConfirmado {
    id: number;
    idMovimentoOriginal: number;
    idEstabelecimento: number;
    idProduto: number;
    idUnidadeMedida: number;
    quantidade: string;
    motivoEstorno: string;
    registradoEm: string;
}

export interface EstabelecimentoParaEntrada {
    id: number;
    nome: string;
}

export interface ProdutoParaEntrada {
    id: number;
    codigo: string;
    nome: string;
    codigoUnidadeMedida: string;
}

export interface PaginaProdutosParaEntrada {
    content: ProdutoParaEntrada[];
    totalElements: number;
    page: number;
    size: number;
}

@Injectable({ providedIn: 'root' })
export class EntradaEstoqueService {
    private readonly api = `${environment.api}/estoque/entradas`;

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

    estornar(idEntrada: number, dados: DadosEstornoEstoque): Observable<EstornoEstoqueConfirmado> {
        return this.http.post<EstornoEstoqueConfirmado>(`${this.api}/${idEntrada}/estorno`, dados);
    }

    registrar(dados: DadosEntradaEstoque): Observable<EntradaEstoqueConfirmada> {
        return this.http.post<EntradaEstoqueConfirmada>(this.api, dados);
    }
}
