import { Component, Input, OnInit, Output, EventEmitter } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { FormValidations } from '@components/form-validations';
import { CadastroService } from '@services/site/cadastro/cadastro.service';

@Component({
    selector: 'app-form-base-perfil',
    templateUrl: './form-base-perfil.component.html',
    styleUrls: ['./form-base-perfil.component.scss'],
    standalone: false
})
export class FormBasePerfilComponent implements OnInit {
  
  cadastroForm!: FormGroup;
  
  //estadoControl = new FormControl<Estado | null>(null, Validators.required);

  @Input() perfilComponent = false
  @Input() titulo: string = "Crie sua conta"
  @Input() textoBotao: string = "Cadastrar"

  @Output() acaoClique: EventEmitter<any> = new EventEmitter<any>()
  @Output() sair: EventEmitter<any> = new EventEmitter<any>()
  @Output() buscar: EventEmitter<any> = new EventEmitter<any>()

  constructor(
    private formBuilder: FormBuilder,
    private service: CadastroService
    ) {}

  ngOnInit() {
    this.cadastroForm = this.formBuilder.group({
      nome: ["", Validators.required],
      nascimento: ["", [Validators.required]],
      genero: ['Outro'],
      cpf: ["", [Validators.required]],
      telefone: ["", Validators.required],

      endereco: this.formBuilder.group({
        cep: ["", Validators.required],
        logradouro: ["", Validators.required],
        complemento: [""],
        bairro: ["", Validators.required],
        //estado: this.estadoControl,
        localidade: ["", Validators.required],
        uf: ["", Validators.required],
        numero: ["", Validators.required]
      }),
      usuario: this.formBuilder.group({
        email: ["", [Validators.required, Validators.email]],
        senha: ["", [Validators.required, Validators.minLength(3)]],
        confirmarEmail: ["", [Validators.required, Validators.email, FormValidations.equalTo('usuario.email')]],
        confirmarSenha: ["", [Validators.required, Validators.minLength(3), FormValidations.equalTo('usuario.senha')]]
      }),
      aceitarTermos: [false, [Validators.requiredTrue]],
      tipoPessoa: ["CLIENTE"]
    });
    if(this.perfilComponent){
      this.cadastroForm.get("usuario")?.disable({ emitEvent: false })
      this.cadastroForm.get("aceitarTermos").setValidators(null)
    } else {
      this.cadastroForm.get("aceitarTermos").setValidators([Validators.requiredTrue])
    }
    this.cadastroForm.get("aceitarTermos").updateValueAndValidity()

    
    this.service.setCadastro(this.cadastroForm)
  }

  executarAcao() {
    this.acaoClique.emit()
  }

  deslogar() {
    this.sair.emit()
  }

  buscaDadosEndereco() {
    this.buscar.emit()
  }

}
