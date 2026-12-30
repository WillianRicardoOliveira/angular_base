import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ReactiveFormsModule} from '@angular/forms';
import {provideRouter, RouterLink} from '@angular/router';
import {ToastrService} from 'ngx-toastr';

import {BaseModule} from '@components/base/base.module';
import {ForgotPasswordComponent} from './forgot-password.component';

describe('ForgotPasswordComponent', () => {
    let component: ForgotPasswordComponent;
    let fixture: ComponentFixture<ForgotPasswordComponent>;
    let appRoot: HTMLElement;
    let toastr: jasmine.SpyObj<ToastrService>;

    beforeEach(async () => {
        toastr = jasmine.createSpyObj<ToastrService>('ToastrService', ['error']);

        await TestBed.configureTestingModule({
            declarations: [ForgotPasswordComponent],
            imports: [ReactiveFormsModule, RouterLink, BaseModule],
            providers: [
                provideRouter([]),
                {provide: ToastrService, useValue: toastr}
            ]
        }).compileComponents();

        appRoot = document.createElement('app-root');
        document.body.prepend(appRoot);
        fixture = TestBed.createComponent(ForgotPasswordComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    afterEach(() => {
        try {
            fixture?.destroy();
        } finally {
            appRoot?.remove();
        }
    });

    it('deve criar o componente', () => {
        expect(component).toBeTruthy();
    });

    it('deve notificar o erro ao enviar o formulário inválido', () => {
        expect(component.forgotPasswordForm.invalid).toBeTrue();

        const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
        form.dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}));

        expect(toastr.error).toHaveBeenCalledTimes(1);
    });
});
