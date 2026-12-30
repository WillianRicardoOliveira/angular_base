import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatCardModule } from '@angular/material/card';

import { Depoimento } from '@/interfaces/interfaces';
import { CardDepoimentoComponent } from './card-depoimento.component';

describe('CardDepoimentoComponent', () => {
  let component: CardDepoimentoComponent;
  let fixture: ComponentFixture<CardDepoimentoComponent>;

  const depoimento: Depoimento = {
    id: 1,
    imagem: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
    texto: 'Depoimento de teste',
    autor: 'Autor de teste'
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [CardDepoimentoComponent],
      imports: [MatCardModule]
    }).compileComponents();

    fixture = TestBed.createComponent(CardDepoimentoComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('depoimento', depoimento);
    fixture.detectChanges();
  });

  it('deve criar o cartão com o depoimento, o autor e a imagem recebidos', () => {
    const tela: HTMLElement = fixture.nativeElement;

    expect(component).toBeTruthy();
    expect(tela.querySelector('li')?.textContent?.trim()).toBe(depoimento.texto);
    expect(tela.querySelector('strong')?.textContent?.trim()).toBe(depoimento.autor);
    expect(tela.querySelector('img')?.getAttribute('src')).toBe(depoimento.imagem);
  });
});
