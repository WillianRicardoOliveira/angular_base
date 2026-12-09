import { HttpClient, HttpParams } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, Injector, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { fromEvent, takeUntil } from 'rxjs';

import { environment } from 'environments/environment';
import { ConviteOnboarding, obterConviteOnboarding } from './onboarding-fragmento';

type Estado = 'consultando' | 'formulario' | 'enviando' | 'aceito' | 'indisponivel' | 'inconclusivo';

function senhaEmpresarial(controle: AbstractControl): ValidationErrors | null {
    const senha = controle.value as string;
    return senha.length >= 8 && senha.trim().length > 0 && /\p{Lowercase}/u.test(senha) && /\p{Uppercase}/u.test(senha) && /\p{Nd}/u.test(senha)
        && /[^\p{L}\p{Nd}]/u.test(senha) && !senha.includes('\0')
        && new TextEncoder().encode(senha).length <= 72 ? null : {politica: true};
}

@Component({
    selector: 'app-onboarding-tenant',
    standalone: true,
    imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
    templateUrl: './onboarding.component.html',
    styleUrls: ['../aceite/aceite-convite-organizacao.component.scss']
})
export class OnboardingComponent {
    private readonly http = inject(HttpClient);
    private readonly destroyRef = inject(DestroyRef);
    private readonly injector = inject(Injector);
    private readonly endpoint = `${environment.api}/plataforma/organizacao/convite`;
    private readonly parametros = new HttpParams().set('fluxo', 'onboarding');
    private readonly saindo = fromEvent(window, 'pagehide');
    private convite?: ConviteOnboarding = obterConviteOnboarding();
    protected readonly estado = signal<Estado>('consultando');
    protected readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');
    protected readonly formulario = inject(FormBuilder).nonNullable.group({
        senha: ['', [Validators.required, senhaEmpresarial]],
        confirmarSenha: ['', Validators.required]
    }, {
        validators: grupo => grupo.get('senha')?.value === grupo.get('confirmarSenha')?.value
            ? null : {senhasDiferentes: true}
    });

    constructor() {
        this.destroyRef.onDestroy(() => this.limpar());
        this.saindo.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.limpar();
            this.estado.set('indisponivel');
        });

        if (!this.convite) {
            this.mudarEstado('indisponivel');
            return;
        }
        this.http.post<void>(`${this.endpoint}/consulta`, this.convite, {params: this.parametros})
            .pipe(takeUntil(this.saindo), takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => this.mudarEstado('formulario'),
                error: () => {
                    this.limpar();
                    this.mudarEstado('indisponivel');
                }
            });
    }

    protected aceitar(): void {
        if (this.estado() !== 'formulario' || !this.convite) {
            return;
        }
        this.formulario.markAllAsTouched();
        if (this.formulario.invalid) {
            return;
        }
        const dados = {...this.convite, senha: this.formulario.controls.senha.value};
        this.estado.set('enviando');
        this.http.post<void>(`${this.endpoint}/aceite/novo-usuario`, dados, {params: this.parametros})
            .pipe(takeUntil(this.saindo), takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.limpar();
                    this.mudarEstado('aceito');
                },
                error: erro => {
                    this.limpar();
                    this.mudarEstado(erro?.status === 404 ? 'indisponivel' : 'inconclusivo');
                }
            });
    }

    private limpar(): void {
        this.convite = undefined;
        this.formulario.reset();
    }

    private mudarEstado(estado: Estado): void {
        this.estado.set(estado);
        afterNextRender(() => this.titulo()?.nativeElement.focus(), {injector: this.injector});
    }
}
