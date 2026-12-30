import { NgClass } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatChipsModule } from '@angular/material/chips';
import { MatNativeDateModule } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

import { CardComponent } from '@components/site/card/card.component';

import { FormBuscaComponent } from './form-busca.component';

describe('FormBuscaComponent', () => {
  let component: FormBuscaComponent;
  let fixture: ComponentFixture<FormBuscaComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FormBuscaComponent, CardComponent],
      imports: [
        NgClass, ReactiveFormsModule, MatButtonModule, MatButtonToggleModule,
        MatChipsModule, MatDatepickerModule, MatNativeDateModule, MatFormFieldModule,
        MatIconModule, MatInputModule
      ],
      providers: [{ provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) }],
      errorOnUnknownElements: true,
      errorOnUnknownProperties: true
    }).compileComponents();

    fixture = TestBed.createComponent(FormBuscaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve criar a busca com um adulto na categoria econômica', () => {
    expect(component).toBeTruthy();
    const tela: HTMLElement = fixture.nativeElement;
    expect(tela.textContent).toContain('1 adulto');
    expect(tela.textContent).toContain('Econômica');
  });
});
