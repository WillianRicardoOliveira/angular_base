import { AsyncPipe } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { provideRouter, RouterLink } from '@angular/router';
import { of } from 'rxjs';

import { UsuarioAutenticadoService } from '@/core/autenticacao/services/usuario-autenticado.service';

import { HeaderSiteComponent } from './header-site.component';

describe('HeaderSiteComponent', () => {
  let component: HeaderSiteComponent;
  let fixture: ComponentFixture<HeaderSiteComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [HeaderSiteComponent],
      imports: [AsyncPipe, MatButtonModule, MatToolbarModule, RouterLink],
      providers: [
        provideRouter([]),
        { provide: UsuarioAutenticadoService, useValue: { retornarUser: () => of(null) } }
      ],
      errorOnUnknownElements: true,
      errorOnUnknownProperties: true
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderSiteComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve criar o cabeçalho com acesso ao cadastro e login para visitantes', () => {
    expect(component).toBeTruthy();
    const tela: HTMLElement = fixture.nativeElement;
    expect(tela.querySelector('button[routerLink="/cadastro"]')).not.toBeNull();
    expect(tela.querySelector('button[routerLink="/login"]')).not.toBeNull();
    expect(tela.querySelector('a[routerLink="/perfil"]')).toBeNull();
  });
});
