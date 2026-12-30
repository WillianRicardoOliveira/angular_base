import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {validarAmbiente, validarSaida, verificarPacote} from './verificar-artefato.mjs';

const fonte = "import type {AmbientePublico} from './ambiente-publico';" +
    "export const environment = {production:true,api:'/api',sso:{clientId:'a',tenantId:'b',apiScope:'c'}} satisfies AmbientePublico;";

test('permite somente campos publicos literais, sem divulgar o valor recusado', () => {
    validarAmbiente(fonte);
    for (const alteracao of ["clientSecret:'SINTETICO',", "tenantId:'SINTETICO',", "...config,"]) {
        assert.throws(() => validarAmbiente(fonte.replace('clientId:', alteracao + 'clientId:')),
            {message: 'environment.sso'});
    }
    assert.throws(() => validarAmbiente(fonte.replace("'/api'", "'https://usuario:senha@erp.invalid'")));
    assert.throws(() => validarAmbiente(fonte.replace('production:true', "privado:'x',production:true")));
});

function pacote(t) {
    const pasta = mkdtempSync(join(tmpdir(), 'erp-web-'));
    t.after(() => rmSync(pasta, {recursive: true, force: true}));
    writeFileSync(join(pasta, 'index.html'), '<html></html>');
    writeFileSync(join(pasta, 'main.abcdef12.js'), 'const campo = "clientSecret";');
    return pasta;
}

test('recusa saida irregular antes de gerar arquivos', t => {
    const base = realpathSync(pacote(t));
    assert.equal(validarSaida(base), join(base, 'dist', 'erp'));
    mkdirSync(join(base, 'dist'));
    writeFileSync(join(base, 'dist', 'erp'), '');
    assert.throws(() => validarSaida(base), /saida redirecionada/);
});

const tipoLink = process.platform === 'win32' ? 'junction' : 'dir';

for (const saida of ['dist', 'dist/erp']) {
    test('recusa redirecionamento de ' + saida + ' antes do build', t => {
        const base = realpathSync(pacote(t));
        const destino = join(base, 'destino');
        mkdirSync(destino);
        if (saida === 'dist/erp') mkdirSync(join(base, 'dist'));
        assert.equal(validarSaida(base), join(base, 'dist', 'erp'));
        symlinkSync(destino, join(base, saida), tipoLink);
        assert.throws(() => validarSaida(base), {message: 'saida redirecionada'});
    });
}

test('recusa diretorio redirecionado dentro do pacote final', t => {
    const base = realpathSync(pacote(t));
    const destino = join(base, 'destino');
    mkdirSync(destino);
    const anterior = verificarPacote(base);
    symlinkSync(destino, join(base, 'assets'), tipoLink);
    assert.throws(() => verificarPacote(base), {message: 'arquivo irregular'});
    unlinkSync(join(base, 'assets'));
    assert.equal(verificarPacote(base), anterior);
});

test('vincula nomes e bytes ao resumo e recusa mapas', t => {
    const pasta = pacote(t);
    const anterior = verificarPacote(pasta);
    assert.equal(verificarPacote(pasta), anterior);
    writeFileSync(join(pasta, 'index.html'), '<html>novo</html>');
    assert.notEqual(verificarPacote(pasta), anterior);
    writeFileSync(join(pasta, 'main.js.map'), '{}');
    assert.throws(() => verificarPacote(pasta), /tipo proibido/);
});

test('recusa marcadores e chaves em recursos aninhados', t => {
    const pasta = pacote(t);
    mkdirSync(join(pasta, 'assets'));
    for (const dado of ['ERP_MARCADOR_CONFIDENCIAL_073', '-----BEGIN PRIVATE KEY-----']) {
        writeFileSync(join(pasta, 'assets', 'exemplo.png'), dado);
        assert.throws(() => verificarPacote(pasta), /^Error: conteudo privado ou mapa [a-f0-9]{64}$/);
    }
});
