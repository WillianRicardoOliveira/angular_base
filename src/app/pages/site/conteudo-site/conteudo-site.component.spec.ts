import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ConteudoService } from '@services/site/conteudo/conteudo.service';

import { ConteudoSiteComponent } from './conteudo-site.component';

describe('ConteudoSiteComponent', () => {
  let component: ConteudoSiteComponent;
  let fixture: ComponentFixture<ConteudoSiteComponent>;

  let listar: jasmine.Spy;

  beforeEach(async () => {
    listar = jasmine.createSpy('listar').and.returnValue(of([]));
    await TestBed.configureTestingModule({
      declarations: [ConteudoSiteComponent],
      providers: [{ provide: ConteudoService, useValue: { listar } }]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ConteudoSiteComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve criar o componente e consultar a lista uma única vez', () => {
    expect(component).toBeTruthy();
    expect(listar).toHaveBeenCalledTimes(1);
    expect(component.conteudos).toEqual([]);
  });
});
