import {ComponentFixture, TestBed, waitForAsync} from '@angular/core/testing';
import {MatCardModule} from '@angular/material/card';
import {MatIconModule} from '@angular/material/icon';
import {MatTooltipModule} from '@angular/material/tooltip';
import {NgChartsModule} from 'ng2-charts';

import {BarchartComponent} from '@components/barchart/barchart.component';
import {PiechartComponent} from '@components/piechart/piechart.component';
import {DashboardComponent} from './dashboard.component';

describe('DashboardComponent', () => {
    let component: DashboardComponent;
    let fixture: ComponentFixture<DashboardComponent>;

    beforeEach(
        waitForAsync(() => {
            TestBed.configureTestingModule({
                declarations: [DashboardComponent, BarchartComponent, PiechartComponent],
                imports: [MatCardModule, MatIconModule, MatTooltipModule, NgChartsModule],
                errorOnUnknownElements: true,
                errorOnUnknownProperties: true
            }).compileComponents();
        })
    );

    beforeEach(() => {
        fixture = TestBed.createComponent(DashboardComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('deve criar o painel com os dois gráficos', () => {
        const painel: HTMLElement = fixture.nativeElement;
        expect(component).toBeTruthy();
        expect(painel.querySelector('app-barchart canvas')).not.toBeNull();
        expect(painel.querySelector('app-piechart canvas')).not.toBeNull();
    });
});
