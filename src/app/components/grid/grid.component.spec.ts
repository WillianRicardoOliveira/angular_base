import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { By } from '@angular/platform-browser';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';

import {
    MatDialog
} from '@angular/material/dialog';

import {
    MatPaginatorIntl
} from '@angular/material/paginator';

import { BehaviorSubject, of } from 'rxjs';
import { OrganizacaoDisponivel } from '@/core/organizacao/models/organizacao-disponivel.model';
import { ContextoOrganizacaoService } from '@/core/organizacao/services/contexto-organizacao.service';

import {
    AppSharedConfirmacaoComponent
} from '@components/shared/app-shared-confirmacao/app-shared-confirmacao.component';

import {
    AcaoExtraGrid,
    GridComponent
} from './grid.component';

describe('GridComponent', () => {
    let component:
        GridComponent;

    let fixture:
        ComponentFixture<GridComponent>;

    const dialogMock = {
        open:
            jasmine.createSpy(
                'open'
            )
    };

    beforeEach(async () => {
        dialogMock
            .open
            .calls
            .reset();

        dialogMock
            .open
            .and.returnValue({
                afterClosed: () =>
                    of(false)
            } as never);

        await TestBed
            .configureTestingModule({
                declarations: [
                    GridComponent
                ],
                providers: [
                    MatPaginatorIntl,
                    {
                        provide:
                            MatDialog,
                        useValue:
                            dialogMock
                    }
                ]
            })
            .overrideComponent(
                GridComponent,
                {
                    set: {
                        template: ''
                    }
                }
            )
            .compileComponents();

        fixture =
            TestBed.createComponent(
                GridComponent
            );

        component =
            fixture.componentInstance;

        fixture.detectChanges();
    });

    it(
        'deve ser criado',
        () => {
            expect(
                component
            ).toBeTruthy();
        }
    );

    it('preserva todas as propriedades por padrão', () => {
        expect(component.objectKeys({ id: '1', nome: 'Produto' })).toEqual(['id', 'nome']);
    });

    it('permite exibir código comercial preservando ID técnico nas ações', () => {
        const dado = { id: '1', codigo: '9007199254740993', nome: 'Produto' };
        component.camposExibidos = ['codigo', 'nome'];
        expect(component.objectKeys(dado)).toEqual(['codigo', 'nome']);
        expect(dado.id).toBe('1');
    });

    it(
        'deve exibir a ação adicionar por padrão',
        () => {
            expect(
                component.b_adicionar
            ).toBeTrue();
        }
    );

    it(
        'deve permitir ocultar a ação adicionar',
        () => {
            component.b_adicionar = false;

            expect(
                component.b_adicionar
            ).toBeFalse();
        }
    );

    it(
        'deve emitir o evento de adicionar',
        () => {
            const adicionarSpy =
                jasmine.createSpy(
                    'adicionar'
                );

            component.adicionar.subscribe(
                adicionarSpy
            );

            component.botaoAdicionar();

            expect(
                adicionarSpy
            ).toHaveBeenCalledTimes(1);
        }
    );

    it(
        'deve exibir pesquisa e paginação por padrão',
        () => {
            expect(
                component.b_pesquisa
            ).toBeTrue();

            expect(
                component.b_paginacao
            ).toBeTrue();
        }
    );

    it(
        'deve permitir ocultar pesquisa e paginação',
        () => {
            component.b_pesquisa = false;
            component.b_paginacao = false;

            expect(
                component.b_pesquisa
            ).toBeFalse();

            expect(
                component.b_paginacao
            ).toBeFalse();
        }
    );

    it(
        'deve usar os textos e o ícone padrão',
        () => {
            expect(
                component.textoAdicionar
            ).toBe('Adicionar');

            expect(
                component.iconeChamar
            ).toBe(
                'list_alt_add'
            );

            expect(
                component.tooltipChamar
            ).toBe(
                'Abrir opções'
            );
        }
    );

    it(
        'deve permitir configurar os textos e o ícone',
        () => {
            component.textoAdicionar =
                'Novo usuário';

            component.iconeChamar =
                'manage_accounts';

            component.tooltipChamar =
                'Gerenciar perfis';

            expect(
                component.textoAdicionar
            ).toBe('Novo usuário');

            expect(
                component.iconeChamar
            ).toBe(
                'manage_accounts'
            );

            expect(
                component.tooltipChamar
            ).toBe(
                'Gerenciar perfis'
            );
        }
    );

    it(
        'deve manter ações extras vazias por padrão',
        () => {
            expect(
                component.acoesExtras
            ).toEqual([]);
        }
    );

    it(
        'deve permitir configurar ações extras',
        () => {
            const acoes:
                AcaoExtraGrid[] = [
                    {
                        chave: 'perfis',
                        icone:
                            'manage_accounts',
                        tooltip:
                            'Gerenciar perfis'
                    },
                    {
                        chave: 'empresas',
                        icone: 'business',
                        tooltip:
                            'Gerenciar empresas'
                    }
                ];

            component.acoesExtras =
                acoes;

            expect(
                component.acoesExtras
            ).toEqual(acoes);

            expect(
                component.acoesExtras
            ).toHaveSize(2);
        }
    );

    it(
        'deve emitir ação extra com chave e identificador',
        () => {
            const acao:
                AcaoExtraGrid = {
                    chave: 'empresas',
                    icone: 'business',
                    tooltip:
                        'Gerenciar empresas'
                };

            const acaoExtraSpy =
                jasmine.createSpy(
                    'acaoExtra'
                );

            component.acaoExtra.subscribe(
                acaoExtraSpy
            );

            component.executarAcaoExtra(
                acao,
                '10'
            );

            expect(
                acaoExtraSpy
            ).toHaveBeenCalledOnceWith({
                chave: 'empresas',
                id: '10'
            });
        }
    );

    it(
        'deve preservar a ação contextual antiga',
        () => {
            const chamarSpy =
                jasmine.createSpy(
                    'chamar'
                );

            component.chamar.subscribe(
                chamarSpy
            );

            component.botaoChamar('10');

            expect(
                chamarSpy
            ).toHaveBeenCalledOnceWith(
                '10'
            );
        }
    );

    it(
        'deve usar os textos padrão da exclusão',
        () => {
            expect(
                component.tituloExclusao
            ).toBe(
                'Excluir registro'
            );

            expect(
                component.mensagemExclusao
            ).toBe(
                'Deseja realmente excluir este registro?'
            );

            expect(
                component
                    .textoConfirmarExclusao
            ).toBe('Excluir');
        }
    );

    it(
        'deve permitir configurar os textos da exclusão',
        () => {
            component.tituloExclusao =
                'Remover perfil';

            component.mensagemExclusao =
                'Deseja remover este perfil do usuário?';

            component
                .textoConfirmarExclusao =
                    'Remover';

            expect(
                component.tituloExclusao
            ).toBe('Remover perfil');

            expect(
                component.mensagemExclusao
            ).toBe(
                'Deseja remover este perfil do usuário?'
            );

            expect(
                component
                    .textoConfirmarExclusao
            ).toBe('Remover');
        }
    );

    it(
        'deve emitir exclusão após confirmação',
        () => {
            dialogMock
                .open
                .and.returnValue({
                    afterClosed: () =>
                        of(true)
                } as never);

            const excluirSpy =
                jasmine.createSpy(
                    'excluir'
                );

            component.excluir.subscribe(
                excluirSpy
            );

            component.botaoExcluir('10');

            expect(
                dialogMock.open
            ).toHaveBeenCalledOnceWith(
                AppSharedConfirmacaoComponent,
                {
                    data: {
                        titulo:
                            'Excluir registro',
                        mensagem:
                            'Deseja realmente excluir este registro?',
                        textoConfirmar:
                            'Excluir',
                        textoCancelar:
                            'Cancelar',
                        tipo:
                            'perigo'
                    }
                }
            );

            expect(
                excluirSpy
            ).toHaveBeenCalledOnceWith(
                '10'
            );
        }
    );

    it(
        'não deve emitir exclusão após cancelamento',
        () => {
            const excluirSpy =
                jasmine.createSpy(
                    'excluir'
                );

            component.excluir.subscribe(
                excluirSpy
            );

            component.botaoExcluir('10');

            expect(
                dialogMock.open
            ).toHaveBeenCalledTimes(1);

            expect(
                excluirSpy
            ).not.toHaveBeenCalled();
        }
    );

    it(
        'deve reconhecer os status do sistema',
        () => {
            expect(
                component.ehStatus(
                    'ATIVO'
                )
            ).toBeTrue();

            expect(
                component.ehStatus(
                    'inativo'
                )
            ).toBeTrue();

            expect(
                component.ehStatus(
                    'REMOVIDO'
                )
            ).toBeTrue();

            expect(
                component.ehStatus(
                    'PENDENTE'
                )
            ).toBeFalse();

            expect(
                component.ehStatus(null)
            ).toBeFalse();
        }
    );

    it(
        'deve gerar a classe visual do status',
        () => {
            expect(
                component.classeStatus(
                    'ATIVO'
                )
            ).toBe(
                'grid-status--ativo'
            );

            expect(
                component.classeStatus(
                    'INATIVO'
                )
            ).toBe(
                'grid-status--inativo'
            );

            expect(
                component.classeStatus(
                    'REMOVIDO'
                )
            ).toBe(
                'grid-status--removido'
            );

            expect(
                component.classeStatus(
                    'PENDENTE'
                )
            ).toBe('');
        }
    );

    it(
        'deve formatar o texto do status',
        () => {
            expect(
                component.textoStatus(
                    'ATIVO'
                )
            ).toBe('Ativo');

            expect(
                component.textoStatus(
                    'INATIVO'
                )
            ).toBe('Inativo');

            expect(
                component.textoStatus(
                    'REMOVIDO'
                )
            ).toBe('Removido');

            expect(
                component.textoStatus(
                    'Outro'
                )
            ).toBe('Outro');

            expect(
                component.textoStatus(null)
            ).toBe('');
        }
    );
});

@Component({
    standalone: false,
    template: `@if (visivel) {
        <app-grid [lista]="lista" [coluna]="[]" [totalRegistros]="totalRegistros"
            [b_adicionar]="false" [paginacao]="paginacao"
            (p_paginacao)="alterar($event)"></app-grid>
    }`
})
class PaginacaoGridHost {
    visivel = true;
    lista: { nome: string }[] = [];
    totalRegistros = 60;
    paginacao?: { pageIndex: number; pageSize: number };

    alterar(evento: { page: number; size: number }): void {
        if (this.paginacao) {
            this.paginacao = { pageIndex: evento.page, pageSize: evento.size };
        }
    }
}

describe('GridComponent — paginação e pesquisa com template real', () => {
    let contexto: BehaviorSubject<OrganizacaoDisponivel | null>;
    let fixture: ComponentFixture<PaginacaoGridHost>;
    const paginador = (): MatPaginator => fixture.debugElement.query(By.directive(MatPaginator)).componentInstance;

    beforeEach(async () => {
        contexto = new BehaviorSubject<OrganizacaoDisponivel | null>({ id: '10', nome: 'Organização A' });
        await TestBed.configureTestingModule({
            declarations: [GridComponent, PaginacaoGridHost],
            imports: [CommonModule, FormsModule, NoopAnimationsModule, MatCardModule,
                MatButtonModule, MatIconModule, MatTooltipModule, MatPaginatorModule],
            providers: [
                { provide: MatDialog, useValue: { open: jasmine.createSpy('open') } },
                {
                    provide: ContextoOrganizacaoService,
                    useValue: { retornarOrganizacaoProntaObservable: () => contexto.asObservable() }
                }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(PaginacaoGridHost);
    });

    afterEach(() => fixture.destroy());

    it('limpa a pesquisa na troca de organização sem recriar a grade nem reenviar o filtro anterior', async () => {
        const atualizar = async () => {
            fixture.changeDetectorRef.markForCheck();
            fixture.detectChanges();
            await fixture.whenStable();
        };
        await atualizar();
        const grade: GridComponent = fixture.debugElement.query(By.directive(GridComponent)).componentInstance;
        const campo: HTMLInputElement = fixture.nativeElement.querySelector('input[type="search"]');
        const pesquisa = spyOn(grade.pesquisa, 'emit');
        const digitar = (texto: string) => {
            campo.value = texto;
            campo.dispatchEvent(new Event('input'));
            campo.dispatchEvent(new KeyboardEvent('keyup'));
        };

        digitar('Perfil anterior');
        expect(pesquisa).toHaveBeenCalledOnceWith('Perfil anterior');
        pesquisa.calls.reset();

        // Uma pesquisa sem resultados na mesma organização deve preservar o texto.
        fixture.componentInstance.lista = [];
        fixture.componentInstance.totalRegistros = 0;
        await atualizar();
        expect(campo.value).toBe('Perfil anterior');

        contexto.next(null);
        await atualizar();
        expect(campo.value).toBe('');

        contexto.next({ id: '20', nome: 'Organização B' });
        fixture.componentInstance.lista = [{ nome: 'Perfil atual' }];
        fixture.componentInstance.totalRegistros = 1;
        await atualizar();
        expect(fixture.debugElement.query(By.directive(GridComponent)).componentInstance).toBe(grade);
        expect(campo.value).toBe('');
        expect(pesquisa).not.toHaveBeenCalled();

        digitar('Perfil atual');
        expect(pesquisa).toHaveBeenCalledOnceWith('Perfil atual');
    });

    it('preserva a paginação interna dos cadastros sem configuração', () => {
        fixture.detectChanges();
        expect(paginador().pageIndex).toBe(0);
        expect(paginador().pageSize).toBe(10);
        paginador().pageSize = 20;
        paginador().nextPage();
        fixture.detectChanges();
        expect(paginador().pageIndex).toBe(1);
        expect(paginador().pageSize).toBe(20);
        expect(fixture.componentInstance.paginacao).toBeUndefined();
    });

    it('sincroniza página e tamanho e mantém os eventos existentes', () => {
        fixture.componentInstance.paginacao = { pageIndex: 2, pageSize: 20 };
        fixture.detectChanges();
        expect(paginador().pageIndex).toBe(2);
        expect(paginador().pageSize).toBe(20);
        fixture.componentInstance.paginacao = { pageIndex: 0, pageSize: 20 };
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        expect(paginador().pageIndex).toBe(0);
        paginador().nextPage();
        fixture.detectChanges();
        expect(fixture.componentInstance.paginacao).toEqual({ pageIndex: 1, pageSize: 20 });
    });

    it('restaura o estado controlado quando o grid é recriado', () => {
        fixture.componentInstance.paginacao = { pageIndex: 1, pageSize: 20 };
        fixture.detectChanges();
        fixture.componentInstance.visivel = false;
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        fixture.componentInstance.visivel = true;
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        expect(paginador().pageIndex).toBe(1);
        expect(paginador().pageSize).toBe(20);
    });
});
