import {
    CommonModule
} from '@angular/common';

import {
    NoopAnimationsModule
} from '@angular/platform-browser/animations';

import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';

import { Router } from '@angular/router';

import {
    RouterTestingModule
} from '@angular/router/testing';

import {
    MenuItemComponent
} from './menu-item.component';

import {
    MatTooltipModule
} from '@angular/material/tooltip';

describe('MenuItemComponent', () => {
    let component:
        MenuItemComponent;

    let fixture:
        ComponentFixture<MenuItemComponent>;

    beforeEach(async () => {
        await TestBed
            .configureTestingModule({
                declarations: [
                    MenuItemComponent
                ],
                imports: [
                    CommonModule,
                    MatTooltipModule,
                    NoopAnimationsModule,
                    RouterTestingModule
                ]
            })
            .compileComponents();
    });

    beforeEach(() => {
        fixture =
            TestBed.createComponent(
                MenuItemComponent
            );

        component =
            fixture.componentInstance;

        component.menuItem = {
            name: 'Usuários',
            iconClasses: 'fas fa-users',
            path: ['/acesso/usuarios']
        };
    });

    it('deve ser criado', () => {
        fixture.detectChanges();
        expect(component).toBeTruthy();
    });

    it(
        'deve separar seleção visual do estado do painel',
        () => {
            component.menuItem = {
                name:
                    'Acesso e Segurança',
                iconClasses:
                    'fas fa-shield-alt',
                children: [
                    {
                        name: 'Usuários',
                        iconClasses:
                            'fas fa-users',
                        path: [
                            '/acesso/usuarios'
                        ]
                    }
                ]
            };

            spyOnProperty(TestBed.inject(Router), 'url', 'get')
                .and.returnValue('/acesso/usuarios');
            component.selecionado = true;
            component.painelAberto = false;

            fixture.detectChanges();

            const botao:
                HTMLButtonElement =
                    fixture
                        .nativeElement
                        .querySelector(
                            'button'
                        );

            expect(
                botao.classList.contains(
                    'active'
                )
            ).toBeTrue();

            expect(
                botao.getAttribute(
                    'aria-expanded'
                )
            ).toBe('false');

            fixture.componentRef.setInput('painelAberto', true);

            fixture.detectChanges();

            expect(
                botao.getAttribute(
                    'aria-expanded'
                )
            ).toBe('true');
        }
    );
});