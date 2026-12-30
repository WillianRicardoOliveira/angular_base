import {createHash} from 'node:crypto';
import {lstatSync, readFileSync, readdirSync, realpathSync} from 'node:fs';
import {join, relative, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';

const privado = /ERP_MARCADOR_CONFIDENCIAL_073|-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/;
const raiz = realpathSync(fileURLToPath(new URL('.', import.meta.url)));

class Recusa extends Error {}

function exigir(condicao, regra) {
    if (!condicao) throw new Recusa(regra);
}

// Não avaliar código de configuração nem registrar diagnósticos que incluam valores.
export function validarAmbiente(texto) {
    const arquivo = ts.createSourceFile('environment.prod.ts', texto, ts.ScriptTarget.Latest, true);
    const [tipos, declaracao] = arquivo.statements;
    exigir(arquivo.statements.length === 2 && ts.isImportDeclaration(tipos)
        && tipos.importClause?.isTypeOnly && ts.isVariableStatement(declaracao)
        && declaracao.declarationList.declarations.length === 1, 'estrutura de environment.prod.ts');
    const item = declaracao.declarationList.declarations[0];
    exigir(item.name.getText() === 'environment' && item.initializer && ts.isSatisfiesExpression(item.initializer),
        'contrato de environment.prod.ts');

    function campos(objeto, permitidos, grupo) {
        exigir(ts.isObjectLiteralExpression(objeto), grupo);
        const valores = new Map();
        for (const p of objeto.properties) {
            exigir(ts.isPropertyAssignment(p) && ts.isIdentifier(p.name)
                && permitidos.includes(p.name.text) && !valores.has(p.name.text), grupo);
            valores.set(p.name.text, p.initializer);
        }
        exigir(valores.size === permitidos.length, grupo);
        return valores;
    }

    const config = campos(item.initializer.expression, ['production', 'api', 'sso'], 'environment');
    exigir(config.get('production').kind === ts.SyntaxKind.TrueKeyword, 'production');
    const sso = campos(config.get('sso'), ['clientId', 'tenantId', 'apiScope'], 'environment.sso');
    for (const valor of [config.get('api'), ...sso.values()]) {
        exigir(ts.isStringLiteral(valor) && !privado.test(valor.text), 'valor de environment');
    }
    const api = config.get('api').text;
    let url;
    try { url = new URL(api, 'https://erp.invalid'); } catch { throw new Recusa('environment.api'); }
    exigir((api.startsWith('https://') || /^\/(?!\/)/.test(api)) && url.protocol === 'https:'
        && !url.username && !url.password && !url.search && !url.hash && !api.includes('\\'), 'environment.api');
}

export function validarSaida(base) {
    const dist = join(base, 'dist');
    const pasta = join(dist, 'erp');
    for (const dir of [dist, pasta]) {
        const info = lstatSync(dir, {throwIfNoEntry: false});
        if (info) exigir(info.isDirectory() && !info.isSymbolicLink()
            && realpathSync(dir) === dir, 'saida redirecionada');
    }
    return pasta;
}

export function verificarPacote(pasta) {
    const itens = [];
    function ler(diretorio) {
        const info = lstatSync(diretorio);
        exigir(info.isDirectory() && !info.isSymbolicLink(), 'diretorio invalido');
        for (const nome of readdirSync(diretorio).sort()) {
            const caminho = join(diretorio, nome);
            const tipo = lstatSync(caminho);
            if (tipo.isDirectory() && !tipo.isSymbolicLink()) {
                ler(caminho);
                continue;
            }
            const id = relative(pasta, caminho).split(sep).join('/');
            exigir(tipo.isFile() && !tipo.isSymbolicLink() && !id.includes('\\'), 'arquivo irregular');
            const dados = readFileSync(caminho);
            const referencia = createHash('sha256').update(id).digest('hex');
            exigir(['index.html', 'favicon.ico', '.htaccess', '3rdpartylicenses.txt'].includes(id)
                || /\.(?:js|css|png|eot|ttf|woff2?|svg)$/.test(id)
                || (id === 'assets/.gitkeep' && dados.length === 0), 'tipo proibido ' + referencia);
            const texto = dados.toString('latin1');
            exigir(!privado.test(texto) && !/\/\/[#@]\s*sourceMappingURL=|\/\*#\s*sourceMappingURL=/.test(texto),
                'conteudo privado ou mapa ' + referencia);
            itens.push([id, createHash('sha256').update(dados).digest('hex')]);
        }
    }
    ler(pasta);
    exigir(itens.some(([id]) => id === 'index.html') && itens.some(([id]) => /^main\.[a-f0-9]+\.js$/.test(id)),
        'saida de producao incompleta');
    return createHash('sha256').update(JSON.stringify(itens)).digest('hex');
}

if (typeof import.meta.main !== 'boolean') throw new Recusa('Versao Node incompativel');
if (import.meta.main) {
    try {
        const modo = process.argv[2];
        exigir(modo === 'config' || modo === 'pacote', 'modo invalido');
        const pasta = validarSaida(raiz);
        validarAmbiente(readFileSync(join(raiz, 'src/environments/environment.prod.ts'), 'utf8'));
        if (modo === 'pacote') {
            console.log('SHA-256', verificarPacote(pasta));
        }
    } catch (erro) {
        console.error('Publicacao recusada:', erro instanceof Recusa
            ? erro.message : 'falha de leitura ou configuracao');
        process.exitCode = 1;
    }
}
