import { Location } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, RouterLink } from '@angular/router';

import { AvisoComponent } from './aviso.component';

describe('AvisoComponent', () => {
  let component: AvisoComponent;
  let fixture: ComponentFixture<AvisoComponent>;

  const dados = {
    total: 7,
    descricao: 'Avisos de teste',
    rota: '/avisos'
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [AvisoComponent],
      imports: [RouterLink],
      providers: [provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(AvisoComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('dados', dados);
    fixture.detectChanges();
  });

  it('deve criar o aviso com o total, a descrição e o destino do link recebidos', () => {
    const tela: HTMLElement = fixture.nativeElement;

    expect(component).toBeTruthy();
    expect(tela.querySelector('h3')?.textContent?.trim()).toBe(String(dados.total));
    expect(tela.querySelector('p')?.textContent?.trim()).toBe(dados.descricao);
    expect(tela.querySelector('a')?.getAttribute('href')).toBe(
      TestBed.inject(Location).prepareExternalUrl(dados.rota)
    );
  });
});
