import { UsuarioAutenticadoService } from '@/core/autenticacao/services/usuario-autenticado.service';
import { AppState } from '@/store/state';
import { ToggleControlSidebar, ToggleSidebarMenu } from '@/store/ui/actions';
import { UiState } from '@/store/ui/state';
import { Component, HostBinding, OnInit } from '@angular/core';
import { Store } from '@ngrx/store';
import { Observable } from 'rxjs';

const BASE_CLASSES = 'main-header navbar navbar-expand';

@Component({
    selector: 'app-header',
    templateUrl: './header.component.html',
    styleUrls: ['./header.component.scss'],
    standalone: false
})
export class HeaderComponent implements OnInit {
    @HostBinding('class') classes: string = BASE_CLASSES;
    public ui!: Observable<UiState>;

    constructor(
        private store: Store<AppState>,
        private usuarioAutenticadoService: UsuarioAutenticadoService
    ) { }

    get sessaoEmpresarial(): boolean {
        return this.usuarioAutenticadoService.retornarOrigem() === 'TENANT';
    }

    ngOnInit() {
        this.ui = this.store.select('ui');
        this.ui.subscribe((state: UiState) => {
            this.classes = `${BASE_CLASSES} ${state.navbarVariant}`;
        });
    }

    onToggleMenuSidebar() {
        this.store.dispatch(new ToggleSidebarMenu());
    }

    onToggleControlSidebar() {
        this.store.dispatch(new ToggleControlSidebar());
    }
}