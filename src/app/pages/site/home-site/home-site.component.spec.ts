import { Component, Input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HomeSiteComponent } from './home-site.component';

@Component({ selector: 'app-header-site', template: '', standalone: false })
class HeaderSiteStubComponent {}

@Component({ selector: 'app-banner', template: '', standalone: false })
class BannerStubComponent {
  @Input() src = '';
  @Input() alt = '';
}

@Component({ selector: 'app-container', template: '<ng-content></ng-content>', standalone: false })
class ContainerStubComponent {}

@Component({ selector: 'app-footer-site', template: '', standalone: false })
class FooterSiteStubComponent {}

describe('HomeSiteComponent', () => {
  let component: HomeSiteComponent;
  let fixture: ComponentFixture<HomeSiteComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [
        HomeSiteComponent,
        HeaderSiteStubComponent,
        BannerStubComponent,
        ContainerStubComponent,
        FooterSiteStubComponent
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HomeSiteComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
