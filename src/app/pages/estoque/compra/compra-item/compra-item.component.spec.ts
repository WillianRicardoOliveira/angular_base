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
import { CompraItemComponent } from './compra-item.component';

@Component({ selector: 'app-cabecalho-pagina', template: '', standalone: false, host: { 'data-teste': 'compra-item' } })
class CabecalhoPaginaStubComponent {
  @Input() pagina = '';
}

@Component({ selector: 'app-grid', template: '', standalone: false, host: { 'data-teste': 'compra-item' } })
class GridStubComponent {
  @Input() formatarComoMoeda: string[] = [];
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

describe('CompraItemComponent', () => {
  const idCompra = '9007199254740993';
  let component: CompraItemComponent;
  let fixture: ComponentFixture<CompraItemComponent>;
  let listar: jasmine.Spy;

  beforeEach(async () => {
    listar = jasmine.createSpy('listar').and.returnValue(of({ content: [], totalElements: 0 }));

    await TestBed.configureTestingModule({
      declarations: [CompraItemComponent, CabecalhoPaginaStubComponent, GridStubComponent],
      imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
      providers: [
        FormBuilder,
        { provide: BaseService, useValue: { listar } },
        { provide: Router, useValue: { routeReuseStrategy: {} } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: idCompra }) } } },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['error', 'success', 'info']) }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CompraItemComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve criar o componente e carregar a lista da compra informada na rota', () => {
    expect(component).toBeTruthy();
    expect(listar).toHaveBeenCalledTimes(1);
    const [endPoint, , , , filtro, outroId] = listar.calls.first().args;
    expect(endPoint).toBe('compraItem');
    expect(filtro).toBeUndefined();
    expect(outroId).toBe(idCompra);
    expect(component.outroId).toBe(idCompra);
    expect(component.lista).toEqual([]);
    expect(component.totalRegistros).toBe(0);
  });

  it('deve vincular o novo item à compra da rota', () => {
    expect(component.campos().get('compra')?.value).toBe(idCompra);
  });
});
