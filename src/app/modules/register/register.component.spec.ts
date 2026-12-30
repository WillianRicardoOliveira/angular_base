import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ReactiveFormsModule} from '@angular/forms';
import {provideRouter, RouterLink} from '@angular/router';
import {ToastrService} from 'ngx-toastr';

import {BaseModule} from '@components/base/base.module';
import {AppService} from '@services/app.service';
import {RegisterComponent} from './register.component';

describe('RegisterComponent', () => {
    let component: RegisterComponent;
    let fixture: ComponentFixture<RegisterComponent>;
    let appRoot: HTMLElement;
    let toastr: jasmine.SpyObj<ToastrService>;
    let appService: jasmine.SpyObj<AppService>;

    beforeEach(async () => {
        toastr = jasmine.createSpyObj<ToastrService>('ToastrService', ['error']);
        appService = jasmine.createSpyObj<AppService>('AppService', [
            'registerByAuth', 'registerByGoogle', 'registerByFacebook'
        ]);

        await TestBed.configureTestingModule({
            declarations: [RegisterComponent],
            imports: [ReactiveFormsModule, RouterLink, BaseModule],
            providers: [
                provideRouter([]),
                {provide: AppService, useValue: appService},
                {provide: ToastrService, useValue: toastr}
            ]
        }).compileComponents();

        appRoot = document.createElement('app-root');
        document.body.prepend(appRoot);
        fixture = TestBed.createComponent(RegisterComponent);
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

    it('deve notificar o erro ao enviar o formulário inválido', async () => {
        expect(component.registerForm.invalid).toBeTrue();

        const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
        form.dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}));
        await fixture.whenStable();

        expect(toastr.error).toHaveBeenCalledTimes(1);
        expect(appService.registerByAuth).not.toHaveBeenCalled();
    });
});
