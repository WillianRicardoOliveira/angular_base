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
import { SubCategoriaContaComponent } from './sub-categoria-conta.component';

@Component({ selector: 'app-cabecalho-pagina', template: '', standalone: false, host: { 'data-teste': 'sub-categoria-conta' } })
class CabecalhoPaginaStubComponent {
  @Input() pagina = '';
}

@Component({ selector: 'app-grid', template: '', standalone: false, host: { 'data-teste': 'sub-categoria-conta' } })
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

describe('SubCategoriaContaComponent', () => {
  const idCategoria = '9007199254740993';
  let component: SubCategoriaContaComponent;
  let fixture: ComponentFixture<SubCategoriaContaComponent>;
  let listar: jasmine.Spy;

  beforeEach(async () => {
    listar = jasmine.createSpy('listar').and.returnValue(of({ content: [], totalElements: 0 }));

    await TestBed.configureTestingModule({
      declarations: [SubCategoriaContaComponent, CabecalhoPaginaStubComponent, GridStubComponent],
      imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
      providers: [
        FormBuilder,
        { provide: BaseService, useValue: { listar } },
        { provide: Router, useValue: { routeReuseStrategy: {} } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: idCategoria }) } } },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['error', 'success', 'info']) }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SubCategoriaContaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve criar o componente e carregar a lista da categoria informada na rota', () => {
    expect(component).toBeTruthy();
    expect(listar).toHaveBeenCalledTimes(1);
    const [endPoint, , , , filtro, outroId] = listar.calls.first().args;
    expect(endPoint).toBe('subCategoriaConta');
    expect(filtro).toBeUndefined();
    expect(outroId).toBe(idCategoria);
    expect(component.outroId).toBe(idCategoria);
    expect(component.lista).toEqual([]);
    expect(component.totalRegistros).toBe(0);
  });

  it('deve vincular a nova subcategoria à categoria da rota', () => {
    expect(component.campos().get('categoriaConta')?.value).toBe(idCategoria);
  });
});
