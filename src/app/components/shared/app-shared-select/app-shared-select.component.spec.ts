import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { BaseService } from '@services/base/base.service';
import { of } from 'rxjs';

import { AppSharedSelectComponent } from './app-shared-select.component';

describe('AppSharedSelectComponent', () => {
  let component: AppSharedSelectComponent;
  let fixture: ComponentFixture<AppSharedSelectComponent>;

  const opcoes = [{ id: 1, nome: 'Opção' }];
  let listar: jasmine.Spy;

  beforeEach(async () => {
    listar = jasmine.createSpy('listar').and.returnValue(of({ content: opcoes }));

    await TestBed.configureTestingModule({
      declarations: [AppSharedSelectComponent],
      imports: [
        ReactiveFormsModule,
        MatFormFieldModule,
        MatSelectModule
      ],
      providers: [{ provide: BaseService, useValue: { listar } }]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AppSharedSelectComponent);
    component = fixture.componentInstance;
    component.control = new FormControl();
    component.point = 'opcoes';
    fixture.detectChanges();
  });

  it('deve carregar as opções na inicialização', () => {
    expect(component).toBeTruthy();
    expect(listar).toHaveBeenCalledOnceWith('opcoes');
    expect(component.dados).toEqual(opcoes);
  });
});
