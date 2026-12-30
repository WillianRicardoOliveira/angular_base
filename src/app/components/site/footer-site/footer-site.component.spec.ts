import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonModule } from '@angular/material/button';
import { ContainerComponent } from '@components/site/container/container.component';

import { FooterSiteComponent } from './footer-site.component';

describe('FooterSiteComponent', () => {
  let component: FooterSiteComponent;
  let fixture: ComponentFixture<FooterSiteComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FooterSiteComponent, ContainerComponent],
      imports: [MatButtonModule]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FooterSiteComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
