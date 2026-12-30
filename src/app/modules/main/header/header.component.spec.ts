import { Component } from '@angular/core';
import {
    ComponentFixture,
    TestBed,
    waitForAsync
} from '@angular/core/testing';
import { provideRouter, RouterLink } from '@angular/router';
import { StoreModule } from '@ngrx/store';

import { UsuarioAutenticadoService } from '@/core/autenticacao/services/usuario-autenticado.service';
import { uiReducer } from '@/store/ui/reducer';

import { HeaderComponent } from './header.component';

@Component({
    selector: 'app-seletor-organizacao',
    template: '',
    standalone: false
})
class SeletorOrganizacaoStubComponent {}

describe('HeaderComponent', () => {
    const usuarioAutenticadoServiceMock = {retornarOrigem: jasmine.createSpy('retornarOrigem')};

    let component: HeaderComponent;
    let fixture: ComponentFixture<HeaderComponent>;

    beforeEach(
        waitForAsync(() => {
            TestBed.configureTestingModule({
                declarations: [
                    HeaderComponent,
                    SeletorOrganizacaoStubComponent
                ],
                imports: [
                    RouterLink,
                    StoreModule.forRoot({
                        ui: uiReducer
                    })
                ],
                providers: [
                    provideRouter([]),
                    {provide: UsuarioAutenticadoService, useValue: usuarioAutenticadoServiceMock}
                ]
            }).compileComponents();
        })
    );

    function criarComponente(origem: 'TENANT' | 'PLATAFORMA'): void {
        usuarioAutenticadoServiceMock.retornarOrigem.and.returnValue(origem);
        fixture = TestBed.createComponent(
            HeaderComponent
        );

        component = fixture.componentInstance;

        fixture.detectChanges();
    }

    it('deve criar o seletor de organizacao na sessao empresarial', () => {
        criarComponente('TENANT');

        expect(fixture.nativeElement.querySelector('app-seletor-organizacao')).not.toBeNull();
    });

    it('deve omitir o seletor de organizacao na sessao da plataforma', () => {
        criarComponente('PLATAFORMA');

        expect(fixture.nativeElement.querySelector('app-seletor-organizacao')).toBeNull();
    });

    it('deve ser criado', () => {
        criarComponente('TENANT');

        expect(component).toBeTruthy();
    });
});