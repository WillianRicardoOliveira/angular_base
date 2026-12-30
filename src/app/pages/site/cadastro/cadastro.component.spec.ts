import { Component, EventEmitter, Output } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { provideRouter } from '@angular/router';
import { BannerComponent } from '@components/site/banner/banner.component';
import { CadastroService } from '@services/site/cadastro/cadastro.service';
import { CadastroComponent } from './cadastro.component';

@Component({
  selector: 'app-form-base-perfil',
  template: '',
  standalone: false
})
class FormBasePerfilStubComponent {
  @Output() acaoClique = new EventEmitter<void>();
  @Output() buscar = new EventEmitter<void>();
}

describe('CadastroComponent', () => {
  let component: CadastroComponent;
  let fixture: ComponentFixture<CadastroComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [CadastroComponent, BannerComponent, FormBasePerfilStubComponent],
      providers: [
        provideRouter([]),
        {
          provide: CadastroService,
          useValue: jasmine.createSpyObj('CadastroService', ['getCadastro', 'cadastrar', 'buscaDadosEndereco'])
        }
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CadastroComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
