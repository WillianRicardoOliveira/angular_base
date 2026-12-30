import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';

import { Conteudo } from '@/interfaces/interfaces';
import { CardBuscaComponent } from './card-busca.component';

describe('CardBuscaComponent', () => {
  let component: CardBuscaComponent;
  let fixture: ComponentFixture<CardBuscaComponent>;

  const conteudo: Conteudo = {
    id: 1,
    destino: 'Destino de teste',
    imagem: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
    preco: 125
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [CardBuscaComponent],
      imports: [MatCardModule, MatButtonModule]
    }).compileComponents();

    fixture = TestBed.createComponent(CardBuscaComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('conteudo', conteudo);
    fixture.detectChanges();
  });

  it('deve criar o cartão com o destino, o preço e a imagem recebidos', () => {
    const tela: HTMLElement = fixture.nativeElement;

    expect(component).toBeTruthy();
    const itens = tela.querySelectorAll('li');
    expect(itens[0].textContent?.trim()).toBe(conteudo.destino);
    expect(itens[1].textContent?.trim()).toBe('R$ ' + conteudo.preco);
    expect(tela.querySelector('img')?.getAttribute('src')).toBe(conteudo.imagem);
  });
});
