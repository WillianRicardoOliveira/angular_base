import { AsyncPipe } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { BaseService } from '@services/base/base.service';
import { of } from 'rxjs';

import { DropdownComponent } from './dropdown.component';

describe('DropdownComponent', () => {
  let component: DropdownComponent;
  let fixture: ComponentFixture<DropdownComponent>;

  const opcoes = [{ id: 1, nome: 'Opção' }];
  let listar: jasmine.Spy;

  beforeEach(async () => {
    listar = jasmine.createSpy('listar').and.returnValue(of({ content: opcoes }));

    await TestBed.configureTestingModule({
      declarations: [DropdownComponent],
      imports: [
        AsyncPipe,
        ReactiveFormsModule,
        MatAutocompleteModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule
      ],
      providers: [{ provide: BaseService, useValue: { listar } }]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DropdownComponent);
    component = fixture.componentInstance;
    component.control = new FormControl();
    component.point = 'opcoes';
    component.label = 'Opções';
    fixture.detectChanges();
  });

  it('deve carregar as opções na inicialização', () => {
    expect(component).toBeTruthy();
    expect(listar).toHaveBeenCalledOnceWith('opcoes');
    expect(component.dados).toEqual(opcoes);
  });
});
