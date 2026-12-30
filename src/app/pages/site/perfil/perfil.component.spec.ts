import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormBuilder, FormGroup } from '@angular/forms';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { TokenPayload } from '@/core/autenticacao/models/token-payload.model';
import { UsuarioAutenticadoService } from '@/core/autenticacao/services/usuario-autenticado.service';
import { BannerComponent } from '@components/site/banner/banner.component';
import { CadastroService } from '@services/site/cadastro/cadastro.service';
import { PerfilComponent } from './perfil.component';

@Component({
  selector: 'app-form-base-perfil',
  template: '',
  standalone: false
})
class FormBasePerfilStubComponent {
  @Input() titulo = '';
  @Input() textoBotao = '';
  @Input() perfilComponent = false;
  @Output() sair = new EventEmitter<void>();
  @Output() acaoClique = new EventEmitter<void>();
  @Output() buscar = new EventEmitter<void>();
}

describe('PerfilComponent', () => {
  let component: PerfilComponent;
  let fixture: ComponentFixture<PerfilComponent>;
  let cadastroService: jasmine.SpyObj<CadastroService>;
  let form: FormGroup;

  const identidade: TokenPayload = {
    id: '42',
    sub: 'perfil-teste',
    jti: 'sessao-teste',
    origem: 'TENANT',
    tenantId: '7',
    iss: 'teste',
    exp: 9999999999
  };
  const cadastro = {
    nome: 'Perfil de teste',
    endereco: { logradouro: 'Via de teste', numero: '10' }
  };

  beforeEach(async () => {
    const builder = new FormBuilder();
    form = builder.group({
      nome: '',
      endereco: builder.group({ logradouro: '', numero: '' })
    });
    cadastroService = jasmine.createSpyObj<CadastroService>('CadastroService', ['detalhar', 'getCadastro']);
    cadastroService.detalhar.and.returnValue(of(cadastro));
    cadastroService.getCadastro.and.returnValue(form);

    await TestBed.configureTestingModule({
      declarations: [PerfilComponent, BannerComponent, FormBasePerfilStubComponent],
      providers: [
        provideRouter([]),
        { provide: UsuarioAutenticadoService, useValue: { retornarUser: () => of(identidade) } },
        { provide: CadastroService, useValue: cadastroService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PerfilComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve criar o perfil e preencher o formulário com uma única consulta', () => {
    expect(component).toBeTruthy();
    expect(cadastroService.detalhar).toHaveBeenCalledTimes(1);
    expect(component.nome).toBe(cadastro.nome);
    expect(form.getRawValue()).toEqual(cadastro);
  });
});
