import { PessoaUsuario } from '@/interfaces/interfaces';
import { Injectable } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { BaseService } from '@services/base/base.service';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class CadastroService {

  cadastroForm: FormGroup | null = null 

  constructor(private service: BaseService) {}

  getCadastro(): FormGroup | null {
    return this.cadastroForm
  }

  setCadastro(form: FormGroup) {
    this.cadastroForm = form
  }

  cadastrar(pessoaUsuario: PessoaUsuario): Observable<PessoaUsuario> {
    return this.service.cadastrar("pessoa/cadastrar", pessoaUsuario)
  }

  atualizar(pessoaUsuario: any){
    return this.service.atualizar("pessoa", pessoaUsuario)
  }

  detalhar(id: number){
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new Error('Identificador de pessoa inválido.')
    }
    return this.service.detalhar("pessoa", String(id))
  }

  buscaDadosEndereco(cep: number){
    return this.service.detalhar("endereco/buscar", String(cep))
  }
  
}
