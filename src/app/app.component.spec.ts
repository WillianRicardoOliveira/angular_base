import {TestBed, waitForAsync} from '@angular/core/testing';
import {By} from '@angular/platform-browser';
import {PRIMARY_OUTLET, RouterOutlet} from '@angular/router';
import {RouterTestingModule} from '@angular/router/testing';
import {AppComponent} from './app.component';

describe('AppComponent', () => {
    beforeEach(
        waitForAsync(() => {
            TestBed.configureTestingModule({
                imports: [RouterTestingModule],
                declarations: [AppComponent]
            }).compileComponents();
        })
    );

    it('should create the app', () => {
        const fixture = TestBed.createComponent(AppComponent);
        const app = fixture.debugElement.componentInstance;
        expect(app).toBeTruthy();
    });

    it('deve usar a rota principal para exibir as páginas', () => {
        const fixture = TestBed.createComponent(AppComponent);
        fixture.detectChanges();
        const outlet = fixture.debugElement.query(By.directive(RouterOutlet));
        expect(outlet.injector.get(RouterOutlet).name).toBe(PRIMARY_OUTLET);
    });

    it('deve renderizar um único router-outlet', () => {
        const fixture = TestBed.createComponent(AppComponent);
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelectorAll('router-outlet').length).toBe(1);
    });
});
