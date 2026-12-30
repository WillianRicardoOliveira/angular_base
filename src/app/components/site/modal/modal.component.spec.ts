import { NgClass } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';

import { BotaoControleComponent } from '@components/site/botao-controle/botao-controle.component';
import { SeletorPassageiroComponent } from '@components/site/seletor-passageiro/seletor-passageiro/seletor-passageiro.component';
import { ModalComponent } from './modal.component';

describe('ModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ModalComponent, SeletorPassageiroComponent, BotaoControleComponent],
      imports: [NgClass, ReactiveFormsModule, MatButtonModule, MatChipsModule, MatDialogModule],
      errorOnUnknownElements: true,
      errorOnUnknownProperties: true
    }).compileComponents();
  });

  it('deve criar o diálogo com os três seletores de passageiros', async () => {
    const dialogo = TestBed.inject(MatDialog).open(ModalComponent, {
      enterAnimationDuration: 0,
      exitAnimationDuration: 0
    });

    try {
      const component = dialogo.componentInstance;
      const referencia = dialogo.componentRef!;
      referencia.changeDetectorRef.detectChanges();
      const tela: HTMLElement = referencia.location.nativeElement;

      expect(component).toBeTruthy();
      expect(tela.querySelectorAll('app-seletor-passageiro').length).toBe(3);
    } finally {
      const fechamento = firstValueFrom(dialogo.afterClosed());
      dialogo.close();
      await fechamento;
    }
  });
});
