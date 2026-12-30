import { NgClass } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, RouterLink } from '@angular/router';

import { BaseModule } from '@components/base/base.module';

import { SidebarSearchComponent } from './sidebar-search.component';

describe('SidebarSearchComponent', () => {
  let component: SidebarSearchComponent;
  let fixture: ComponentFixture<SidebarSearchComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [SidebarSearchComponent],
      imports: [BaseModule, NgClass, RouterLink],
      providers: [provideRouter([])],
      errorOnUnknownElements: true,
      errorOnUnknownProperties: true
    }).compileComponents();

    fixture = TestBed.createComponent(SidebarSearchComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve criar a busca com o menu de resultados fechado', () => {
    expect(component).toBeTruthy();
    expect(component.dropdown.isOpen).toBeFalse();
    expect(fixture.nativeElement.querySelector('input[type="search"]')).not.toBeNull();
  });
});
