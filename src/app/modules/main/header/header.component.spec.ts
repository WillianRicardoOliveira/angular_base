import { NO_ERRORS_SCHEMA } from '@angular/core';
import {
    ComponentFixture,
    TestBed,
    waitForAsync
} from '@angular/core/testing';
import { StoreModule } from '@ngrx/store';

import { UsuarioAutenticadoService } from '@/core/autenticacao/services/usuario-autenticado.service';
import { uiReducer } from '@/store/ui/reducer';

import { HeaderComponent } from './header.component';

describe('HeaderComponent', () => {
    const usuarioAutenticadoServiceMock = {retornarOrigem: jasmine.createSpy('retornarOrigem')};

    let component: HeaderComponent;
    let fixture: ComponentFixture<HeaderComponent>;

    beforeEach(
        waitForAsync(() => {
            TestBed.configureTestingModule({
                declarations: [
                    HeaderComponent
                ],
                imports: [
                    StoreModule.forRoot({
                        ui: uiReducer
                    })
                ],
                providers: [
                    {provide: UsuarioAutenticadoService, useValue: usuarioAutenticadoServiceMock}
                ],
                schemas: [
                    NO_ERRORS_SCHEMA
                ]
            }).compileComponents();
        })
    );

    beforeEach(() => {
        usuarioAutenticadoServiceMock.retornarOrigem.and.returnValue('TENANT');
        fixture = TestBed.createComponent(
            HeaderComponent
        );

        component = fixture.componentInstance;

        fixture.detectChanges();
    });

    it('deve criar o seletor de organizacao na sessao empresarial', () => {
        expect(fixture.nativeElement.querySelector('app-seletor-organizacao')).not.toBeNull();
    });

    it('deve omitir o seletor de organizacao na sessao da plataforma', () => {
        usuarioAutenticadoServiceMock.retornarOrigem.and.returnValue('PLATAFORMA');

        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('app-seletor-organizacao')).toBeNull();
    });

    it('deve ser criado', () => {
        expect(component).toBeTruthy();
    });
});