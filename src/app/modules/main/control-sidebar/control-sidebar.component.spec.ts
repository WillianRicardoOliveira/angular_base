import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StoreModule } from '@ngrx/store';

import { BaseModule } from '@components/base/base.module';
import { uiReducer } from '@/store/ui/reducer';
import initialState from '@/store/ui/state';
import { ControlSidebarComponent } from './control-sidebar.component';

describe('ControlSidebarComponent', () => {
  let component: ControlSidebarComponent;
  let fixture: ComponentFixture<ControlSidebarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ControlSidebarComponent],
      imports: [BaseModule, StoreModule.forRoot({ ui: uiReducer })]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ControlSidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve iniciar com as preferências visuais da store', () => {
    expect(component).toBeTruthy();
    expect(component.navbarVariant).toBe(initialState.navbarVariant);
    expect(component.darkMode).toBe(initialState.darkMode);
    expect(component.sidebarSkin).toBe(initialState.sidebarSkin);
  });
});
