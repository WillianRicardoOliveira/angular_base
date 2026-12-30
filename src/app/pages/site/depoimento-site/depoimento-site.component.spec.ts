import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DepoimentoService } from '@services/site/depoimento/depoimento.service';

import { DepoimentoSiteComponent } from './depoimento-site.component';

describe('DepoimentoSiteComponent', () => {
  let component: DepoimentoSiteComponent;
  let fixture: ComponentFixture<DepoimentoSiteComponent>;

  let listar: jasmine.Spy;

  beforeEach(async () => {
    listar = jasmine.createSpy('listar').and.returnValue(of([]));
    await TestBed.configureTestingModule({
      declarations: [DepoimentoSiteComponent],
      providers: [{ provide: DepoimentoService, useValue: { listar } }]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DepoimentoSiteComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve criar o componente e consultar a lista uma única vez', () => {
    expect(component).toBeTruthy();
    expect(listar).toHaveBeenCalledTimes(1);
    expect(component.depoimentos).toEqual([]);
  });
});
