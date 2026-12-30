import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { of } from 'rxjs';

import { BaseService } from '@services/base/base.service';
import { FormaPagamentoComponent } from './forma-pagamento.component';

@Component({ selector: 'app-cabecalho-pagina', template: '', standalone: false, host: { 'data-teste': 'forma-pagamento' } })
class CabecalhoPaginaStubComponent {
  @Input() pagina = '';
}

@Component({ selector: 'app-grid', template: '', standalone: false, host: { 'data-teste': 'forma-pagamento' } })
class GridStubComponent {
  @Input() totalRegistros = 0;
  @Input() lista: unknown[] = [];
  @Input() coluna: string[] = [];
  @Output() pesquisa = new EventEmitter<string>();
  @Output() adicionar = new EventEmitter<void>();
  @Output() editar = new EventEmitter<string>();
  @Output() excluir = new EventEmitter<string>();
  @Output() visualizar = new EventEmitter<string>();
  @Output() chamar = new EventEmitter<string>();
  @Output() p_paginacao = new EventEmitter<{ page: number; size: number }>();
}

describe('FormaPagamentoComponent', () => {
  let component: FormaPagamentoComponent;
  let fixture: ComponentFixture<FormaPagamentoComponent>;
  let listar: jasmine.Spy;

  beforeEach(async () => {
    listar = jasmine.createSpy('listar').and.returnValue(of({ content: [], totalElements: 0 }));

    await TestBed.configureTestingModule({
      declarations: [FormaPagamentoComponent, CabecalhoPaginaStubComponent, GridStubComponent],
      imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
      providers: [
        FormBuilder,
        { provide: BaseService, useValue: { listar } },
        { provide: Router, useValue: { routeReuseStrategy: {} } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({}) } } },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['error', 'success', 'info']) }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(FormaPagamentoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve criar o componente e carregar a lista inicial sem filtro de rota', () => {
    expect(component).toBeTruthy();
    expect(listar).toHaveBeenCalledTimes(1);
    expect(listar.calls.first().args[0]).toBe('formaPagamento');
    expect(component.outroId).toBeUndefined();
    expect(component.totalRegistros).toBe(0);
  });
});
