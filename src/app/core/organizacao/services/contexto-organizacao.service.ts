import {identificadorValido} from '@/core/identificador';
import {
    HttpClient
} from '@angular/common/http';

import {
    Injectable
} from '@angular/core';

import {
    BehaviorSubject,
    Subject,
    defer,
    distinctUntilChanged,
    EMPTY,
    filter,
    catchError,
    throwError,
    map,
    Observable
} from 'rxjs';

import {UsuarioAutenticadoService} from '@/core/autenticacao/services/usuario-autenticado.service';

import {
    OrganizacaoDisponivel
} from '@/core/organizacao/models/organizacao-disponivel.model';

import {
    environment
} from 'environments/environment';

@Injectable({
    providedIn: 'root'
})
export class ContextoOrganizacaoService {

    readonly bloqueioArea = new Subject<void>();

    private readonly storageKey =
        'erp.organizacao.ativa.id';

    private readonly url =
        `${environment.api}/organizacao/disponiveis`;

    private readonly organizacoesSubject =
        new BehaviorSubject<
            OrganizacaoDisponivel[]
        >([]);

    private readonly organizacaoAtivaSubject =
        new BehaviorSubject<
            OrganizacaoDisponivel | null
        >(
            null
        );

    private readonly organizacaoProntaSubject =
        new BehaviorSubject<
            OrganizacaoDisponivel | null
        >(
            null
        );

    private readonly trocandoOrganizacaoSubject =
        new BehaviorSubject<boolean>(
            false
        );

    private carregado = false;
    private geracao = 0;
    private carga = 0;

    retornarGeracaoContexto(): number {
        return this.geracao;
    }

    contextoAtual(geracao: number): boolean {
        const id = this.retornarIdOrganizacaoAtiva();
        return geracao === this.geracao && (id === null ||
            (identificadorValido(id) && id === this.lerIdOrganizacaoAtiva()));
    }

    constructor(
        private readonly http: HttpClient,
        private readonly usuario: UsuarioAutenticadoService
    ) {
    }

    carregarESelecionarPadrao():
        Observable<OrganizacaoDisponivel | null> {

        return defer(() => {
            const carga = ++this.carga;
            const geracao = this.geracao;
            const sessao = this.usuario.retornarGeracaoSessao();
            const atual = () => carga === this.carga && geracao === this.geracao &&
                this.usuario.sessaoAtual(sessao);

            return this.http.get<OrganizacaoDisponivel[]>(this.url).pipe(
                catchError(erro => atual() ? throwError(() => erro) : EMPTY),
                filter(atual),
                map((organizacoes) => {
                    if (organizacoes.some(item => !identificadorValido(item.id))) {
                        throw new Error('Identificador de organização inválido.');
                    }
                    this.geracao++;
                    const organizacaoAtiva =
                        this.selecionarPadrao(
                            organizacoes
                        );

                    this.organizacoesSubject.next(
                        organizacoes
                    );

                    this.organizacaoAtivaSubject.next(
                        organizacaoAtiva
                    );

                    this.carregado = true;

                    return organizacaoAtiva;
                })
            );
        });
    }

    listarDisponiveis():
        Observable<OrganizacaoDisponivel[]> {

        return this.http
            .get<OrganizacaoDisponivel[]>(
                this.url
            );
    }

    definirOrganizacaoAtiva(
        idOrganizacao: string
    ): OrganizacaoDisponivel {

        const organizacao =
            this.organizacoesSubject
                .getValue()
                .find(
                    (item) =>
                        item.id ===
                        idOrganizacao
                );

        if (!organizacao || !this.usuario.sessaoAtual(this.usuario.retornarGeracaoSessao())) {
            throw new Error(
                'Organizacao nao disponivel.'
            );
        }

        this.geracao++;
        this.salvarIdOrganizacaoAtiva(
            organizacao.id
        );

        this.organizacaoAtivaSubject.next(
            organizacao
        );

        return organizacao;
    }

    confirmarOrganizacaoPronta():
        OrganizacaoDisponivel | null {

        const organizacao =
            this.organizacaoAtivaSubject
                .getValue();

        this.organizacaoProntaSubject.next(
            organizacao
        );

        return organizacao;
    }

    verificarTrocaExterna(evento: StorageEvent): void {
        // O valor atual pode já ter voltado ao original quando os eventos chegarem.
        if (evento.storageArea === localStorage && evento.key === this.storageKey &&
            evento.oldValue !== evento.newValue && this.possuiOrganizacaoAtiva()) {
            this.geracao++;
            this.bloqueioArea.next();
        }
    }

    trocaAtual(geracao: number): boolean {
        return this.estaTrocandoOrganizacao() && this.usuario.estaLogado() && this.contextoAtual(geracao);
    }

    iniciarTrocaOrganizacao(): void {
        this.geracao++;
        this.organizacaoProntaSubject.next(
            null
        );

        this.trocandoOrganizacaoSubject
            .next(true);
    }

    finalizarTrocaOrganizacao(): void {
        this.trocandoOrganizacaoSubject
            .next(false);
    }

    retornarTrocaOrganizacaoObservable():
        Observable<boolean> {

        return this.trocandoOrganizacaoSubject
            .asObservable()
            .pipe(
                distinctUntilChanged()
            );
    }

    estaTrocandoOrganizacao(): boolean {
        return this.trocandoOrganizacaoSubject
            .getValue();
    }

    retornarOrganizacoesDisponiveis():
        Observable<OrganizacaoDisponivel[]> {

        return this.organizacoesSubject
            .asObservable();
    }

    retornarOrganizacaoAtivaObservable():
        Observable<OrganizacaoDisponivel | null> {

        return this.organizacaoAtivaSubject
            .asObservable();
    }

    retornarOrganizacaoProntaObservable():
        Observable<OrganizacaoDisponivel | null> {

        return this.organizacaoProntaSubject
            .asObservable()
            .pipe(
                distinctUntilChanged(
                    (
                        anterior,
                        atual
                    ) =>
                        anterior?.id ===
                        atual?.id
                )
            );
    }

    retornarOrganizacaoAtiva():
        OrganizacaoDisponivel | null {

        return this.organizacaoAtivaSubject
            .getValue();
    }

    retornarOrganizacaoPronta():
        OrganizacaoDisponivel | null {

        return this.organizacaoProntaSubject
            .getValue();
    }

    retornarIdOrganizacaoAtiva():
        string | null {

        return (
            this.retornarOrganizacaoAtiva()
                ?.id ??
            null
        );
    }

    possuiOrganizacaoAtiva(): boolean {
        return (
            this.retornarIdOrganizacaoAtiva() !==
            null
        );
    }

    foiCarregado(): boolean {
        return this.carregado;
    }

    limpar(): void {
        this.geracao++;
        if (this.usuario.sessaoAtual(this.usuario.retornarGeracaoSessao())) {
            this.removerIdOrganizacaoAtiva();
        }

        this.organizacoesSubject.next([]);

        this.organizacaoAtivaSubject.next(
            null
        );

        this.organizacaoProntaSubject.next(
            null
        );

        this.trocandoOrganizacaoSubject.next(
            false
        );

        this.carregado = false;
    }

    private selecionarPadrao(
        organizacoes:
            OrganizacaoDisponivel[]
    ): OrganizacaoDisponivel | null {

        if (organizacoes.length === 0) {
            this.removerIdOrganizacaoAtiva();

            return null;
        }

        const idSalvo =
            this.lerIdOrganizacaoAtiva();

        const organizacaoSalva =
            organizacoes.find(
                (organizacao) =>
                    organizacao.id ===
                    idSalvo
            );

        const organizacaoAtiva =
            organizacaoSalva ??
            organizacoes[0];

        this.salvarIdOrganizacaoAtiva(
            organizacaoAtiva.id
        );

        return organizacaoAtiva;
    }

    private salvarIdOrganizacaoAtiva(
        idOrganizacao: string
    ): void {
        localStorage.setItem(
            this.storageKey,
            String(idOrganizacao)
        );
    }

    private lerIdOrganizacaoAtiva():
        string | null {

        const valor =
            localStorage.getItem(
                this.storageKey
            );

        return identificadorValido(valor) ? valor : null;
    }

    private removerIdOrganizacaoAtiva(): void {
        localStorage.removeItem(
            this.storageKey
        );
    }
}