import {spawn} from 'node:child_process';
import {accessSync, constants, statSync} from 'node:fs';
import {homedir} from 'node:os';
import {isAbsolute, join} from 'node:path';

const dados = process.platform === 'win32'
    ? process.env.LOCALAPPDATA
    : process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share');

if (!dados || !isAbsolute(dados) || process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') {
    throw new Error('Confira o diretório de dados do usuário e habilite a validação TLS.');
}

const pasta = join(dados, 'ERP-Local-HTTPS');
const certificado = join(pasta, 'angular.pem');
const chave = join(pasta, 'angular.key');
const autoridade = join(pasta, 'ca.pem');

for (const arquivo of [certificado, chave, autoridade]) {
    try {
        accessSync(arquivo, constants.R_OK);
        const info = statSync(arquivo);
        if (!info.isFile() || !info.size) throw new Error();
    } catch {
        throw new Error('Confira os arquivos angular.pem, angular.key e ca.pem em ERP-Local-HTTPS.');
    }
}

const angular = spawn(process.execPath, [
    '--dns-result-order=ipv4first', '--no-network-family-autoselection',
    'node_modules/@angular/cli/bin/ng.js', 'serve',
    '--host', '127.0.0.1', '--port', '443',
    '--ssl', '--ssl-cert', certificado, '--ssl-key', chave,
    '--proxy-config', 'proxy.local.json'
], {
    cwd: import.meta.dirname,
    stdio: 'inherit',
    // Recusar a troca interativa de porta para preservar a origem autorizada.
    env: {...process.env, NODE_EXTRA_CA_CERTS: autoridade, NG_FORCE_TTY: 'false'}
});

angular.on('error', () => {
    console.error('Não foi possível iniciar o Angular CLI local.');
    process.exitCode = 1;
});
angular.on('close', codigo => {
    process.exitCode = codigo ?? 1;
});
