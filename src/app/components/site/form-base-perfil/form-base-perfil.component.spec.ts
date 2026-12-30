import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatNativeDateModule } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';

import { ContainerComponent } from '@components/site/container/container.component';
import { CadastroService } from '@services/site/cadastro/cadastro.service';
import { FormBasePerfilComponent } from './form-base-perfil.component';

describe('FormBasePerfilComponent', () => {
  let fixture: ComponentFixture<FormBasePerfilComponent>;
  let cadastroService: jasmine.SpyObj<CadastroService>;

  const dadosPessoais = {
    nome: 'Perfil de teste',
    nascimento: new Date(2000, 0, 1),
    cpf: '00000000000',
    telefone: '00000000000',
    endereco: {
      cep: '00000000', logradouro: 'Via de teste', bairro: 'Bairro de teste',
      localidade: 'Cidade de teste', uf: 'PR', numero: '10'
    }
  };

  beforeEach(async () => {
    cadastroService = jasmine.createSpyObj<CadastroService>('CadastroService', ['setCadastro']);
    await TestBed.configureTestingModule({
      declarations: [FormBasePerfilComponent, ContainerComponent],
      imports: [
        ReactiveFormsModule, MatButtonModule, MatCardModule, MatCheckboxModule,
        MatDatepickerModule, MatNativeDateModule, MatDividerModule, MatFormFieldModule,
        MatIconModule, MatInputModule, MatRadioModule
      ],
      providers: [{ provide: CadastroService, useValue: cadastroService }]
    }).compileComponents();

    fixture = TestBed.createComponent(FormBasePerfilComponent);
  });

  function iniciar(perfil: boolean) {
    fixture.componentRef.setInput('perfilComponent', perfil);
    fixture.detectChanges();
    return fixture.componentInstance.cadastroForm;
  }

  function atualizarTela() {
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
  }

  function botaoAcao(): HTMLButtonElement {
    atualizarTela();
    return fixture.nativeElement.querySelector('mat-card-actions button');
  }

  it('deve criar o formulário sem dados pessoais, endereço, credenciais ou aceite prévio', () => {
    const form = iniciar(false);

    expect(fixture.componentInstance).toBeTruthy();
    expect(cadastroService.setCadastro).toHaveBeenCalledOnceWith(form);
    expect(form.getRawValue()).toEqual({
      nome: '', nascimento: '', genero: 'Outro', cpf: '', telefone: '',
      endereco: {
        cep: '', logradouro: '', complemento: '', bairro: '', localidade: '', uf: '', numero: ''
      },
      usuario: { email: '', senha: '', confirmarEmail: '', confirmarSenha: '' },
      aceitarTermos: false,
      tipoPessoa: 'CLIENTE'
    });
  });

  it('deve exigir credenciais, confirmações e aceite explícito no cadastro', () => {
    const form = iniciar(false);
    form.patchValue(dadosPessoais);

    for (const campo of ['email', 'senha', 'confirmarEmail', 'confirmarSenha']) {
      expect(form.hasError('required', 'usuario.' + campo)).withContext(campo).toBeTrue();
    }

    const email = 'perfil@example.invalid';
    const senha = 'senha-sintetica';
    form.patchValue({ usuario: { email, senha, confirmarEmail: email, confirmarSenha: senha } });

    expect(form.get('usuario')?.valid).toBeTrue();
    expect(form.hasError('required', 'aceitarTermos')).toBeTrue();
    expect(botaoAcao().disabled).toBeTrue();

    form.patchValue({ aceitarTermos: true });
    expect(form.valid).toBeTrue();
    expect(botaoAcao().disabled).toBeFalse();
  });

  it('deve permitir atualizar o perfil sem exigir credenciais ou novo aceite', () => {
    const form = iniciar(true);

    expect(form.get('usuario')?.disabled).toBeTrue();
    expect(form.get('aceitarTermos')?.value).toBeFalse();
    expect(fixture.nativeElement.querySelector('mat-checkbox')).toBeNull();
    expect(botaoAcao().disabled).toBeTrue();

    form.patchValue(dadosPessoais);
    expect(form.valid).toBeTrue();
    expect(form.value.usuario).toBeUndefined();
    expect(botaoAcao().disabled).toBeFalse();
  });

  const mensagensEndereco = [
    ['cep', 'CEP é obrigatório'],
    ['uf', 'UF não preenchida. Confira o CEP.'],
    ['logradouro', 'Logradouro não preenchido. Confira o CEP.'],
    ['localidade', 'Localidade não preenchida. Confira o CEP.'],
    ['numero', 'Número é obrigatório'],
    ['bairro', 'Bairro não preenchido. Confira o CEP.']
  ] as const;

  for (const perfil of [false, true]) {
    for (const [campo, mensagem] of mensagensEndereco) {
      it(`deve exibir e remover o erro de ${campo} no ${perfil ? 'perfil' : 'cadastro'}`, async () => {
        const form = iniciar(perfil);
        const controle = form.get('endereco.' + campo)!;
        const tela: HTMLElement = fixture.nativeElement;
        const entrada = tela.querySelector(`[formGroupName="endereco"] input[formControlName="${campo}"]`)!;
        const campoMaterial = entrada.closest('mat-form-field')!;

        form.patchValue({ endereco: { ...dadosPessoais.endereco, [campo]: '' } });
        controle.markAsTouched();
        atualizarTela();
        await fixture.whenStable();

        expect(campoMaterial.querySelector('mat-error')?.textContent?.trim()).toBe(mensagem);

        controle.setValue(dadosPessoais.endereco[campo]);
        atualizarTela();
        await fixture.whenStable();

        expect(campoMaterial.querySelector('mat-error')).toBeNull();
      });
    }
  }
});
