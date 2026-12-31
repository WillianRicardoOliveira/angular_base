import {
    ChangeDetectorRef,
    Component,
    EventEmitter,
    Input,
    OnInit,
    Output
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { skip } from 'rxjs';

import { ContextoOrganizacaoService } from '@/core/organizacao/services/contexto-organizacao.service';

import {
    MatPaginatorIntl,
    PageEvent
} from '@angular/material/paginator';

import {
    MatDialog
} from '@angular/material/dialog';

import {
    AppSharedConfirmacaoComponent
} from '@components/shared/app-shared-confirmacao/app-shared-confirmacao.component';

export interface AcaoExtraGrid {
    chave: string;
    icone: string;
    tooltip: string;
}

export interface EventoAcaoExtraGrid {
    chave: string;
    id: string;
}

@Component({
    selector: 'app-grid',
    templateUrl: './grid.component.html',
    styleUrls: [
        './grid.component.scss'
    ],
    standalone: false
})
export class GridComponent
    implements OnInit {

    @Input()
    filtro: string;

    @Input()
    camposExibidos?: string[];

    objectKeys = (dado: object): string[] =>
        this.camposExibidos ?? Object.keys(dado);

    @Input()
    formatarComoMoeda: any;

    @Input()
    totalRegistros: number;

    @Input()
    lista: any;

    @Input()
    coluna: any;

    @Input()
    b_adicionar = true;

    @Input()
    textoAdicionar = 'Adicionar';

    /*
     * Mantido temporariamente para compatibilidade
     * com os componentes existentes.
     */
    @Input()
    b_chamar = false;

    @Input()
    iconeChamar = 'list_alt_add';

    @Input()
    tooltipChamar = 'Abrir opções';

    @Input()
    acoesExtras: AcaoExtraGrid[] = [];

    @Input()
    b_editar = true;

    @Input()
    b_excluir = true;

    @Input()
    tituloExclusao =
        'Excluir registro';

    @Input()
    mensagemExclusao =
        'Deseja realmente excluir este registro?';

    @Input()
    textoConfirmarExclusao =
        'Excluir';

    @Input()
    b_visualizar = false;

    @Input()
    b_alterar_senha = false;

    @Input()
    b_pesquisa = true;

    @Input()
    placeholderPesquisa =
        'Pesquisar...';

    @Input()
    ariaLabelPesquisa =
        'Pesquisar registros';

    @Input()
    b_paginacao = true;

    @Input()
    paginacao?: { pageIndex: number; pageSize: number };

    @Output()
    adicionar =
        new EventEmitter<any>();

    @Output()
    editar =
        new EventEmitter<any>();

    @Output()
    excluir =
        new EventEmitter<any>();

    @Output()
    visualizar =
        new EventEmitter<any>();

    @Output()
    alterarSenha =
        new EventEmitter<string>();

    @Output()
    pesquisa =
        new EventEmitter<any>();

    /*
     * Mantido temporariamente para compatibilidade
     * com os componentes existentes.
     */
    @Output()
    chamar =
        new EventEmitter<any>();

    @Output()
    acaoExtra =
        new EventEmitter<
            EventoAcaoExtraGrid
        >();

    @Output()
    p_paginacao =
        new EventEmitter<any>();

    constructor(
        private readonly intl:
            MatPaginatorIntl,

        private readonly dialog:
            MatDialog,

        contextoOrganizacao: ContextoOrganizacaoService,
        changeDetector: ChangeDetectorRef
    ) {
        contextoOrganizacao.retornarOrganizacaoProntaObservable()
            .pipe(skip(1), takeUntilDestroyed())
            .subscribe(() => {
                if (this.filtro) {
                    this.filtro = '';
                    changeDetector.markForCheck();
                }
            });
    }

    ngOnInit(): void {
        this.intl.itemsPerPageLabel =
            'Itens por página';

        this.intl.previousPageLabel =
            'Página anterior';

        this.intl.nextPageLabel =
            'Próxima página';

        this.intl.getRangeLabel = (
            page: number,
            pageSize: number,
            length: number
        ) => {
            if (
                length === 0 ||
                pageSize === 0
            ) {
                return `0 de ${length}`;
            }

            length = Math.max(
                length,
                0
            );

            const startIndex =
                page * pageSize;

            if (startIndex >= length) {
                return `0 de ${length}`;
            }

            const endIndex = Math.min(
                startIndex + pageSize,
                length
            );

            return (
                `${startIndex + 1} - ` +
                `${endIndex} de ${length}`
            );
        };
    }

    botaoAdicionar(): void {
        this.adicionar.emit();
    }

    botaoEditar(
        id: string
    ): void {
        this.editar.emit(id);
    }

    botaoExcluir(
        id: string
    ): void {
        const referencia =
            this.dialog.open(
                AppSharedConfirmacaoComponent,
                {
                    data: {
                        titulo:
                            this.tituloExclusao,
                        mensagem:
                            this.mensagemExclusao,
                        textoConfirmar:
                            this
                                .textoConfirmarExclusao,
                        textoCancelar:
                            'Cancelar',
                        tipo:
                            'perigo'
                    }
                }
            );

        referencia
            .afterClosed()
            .subscribe(
                (confirmou) => {
                    if (confirmou) {
                        this.excluir.emit(
                            id
                        );
                    }
                }
            );
    }

    botaoVisualizar(
        id: string
    ): void {
        this.visualizar.emit(id);
    }

    botaoAlterarSenha(
        id: string
    ): void {
        this.alterarSenha.emit(id);
    }

    pesquisar(): void {
        this.pesquisa.emit(
            this.filtro
        );
    }

    botaoChamar(
        id: string
    ): void {
        this.chamar.emit(id);
    }

    executarAcaoExtra(
        acao: AcaoExtraGrid,
        id: string
    ): void {
        this.acaoExtra.emit({
            chave: acao.chave,
            id
        });
    }

    quantidadePorPagina(
        evento: PageEvent
    ): void {
        this.p_paginacao.emit({
            page: evento.pageIndex,
            size: evento.pageSize
        });
    }

    ehStatus(
        valor: unknown
    ): boolean {
        if (typeof valor !== 'string') {
            return false;
        }

        return [
            'ATIVO',
            'INATIVO',
            'REMOVIDO'
        ].includes(
            valor.toUpperCase()
        );
    }

    classeStatus(
        valor: unknown
    ): string {
        if (!this.ehStatus(valor)) {
            return '';
        }

        return (
            'grid-status--' +
            String(valor).toLowerCase()
        );
    }

    textoStatus(
        valor: unknown
    ): string {
        if (!this.ehStatus(valor)) {
            return String(
                valor ?? ''
            );
        }

        const texto =
            String(valor).toLowerCase();

        return (
            texto.charAt(0).toUpperCase() +
            texto.slice(1)
        );
    }

    deveFormatarComoMoeda(
        campo: any
    ): boolean {
        let formatar = false;

        if (
            this.formatarComoMoeda != null
        ) {
            this.formatarComoMoeda
                .forEach(
                    (
                        campoFormatado: any
                    ) => {
                        if (
                            campoFormatado ===
                            campo
                        ) {
                            formatar = true;
                        }
                    }
                );
        }

        return formatar;
    }
}
