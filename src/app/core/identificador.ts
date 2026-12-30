const MAXIMO_LONG = '9223372036854775807';

export function identificadorValido(valor: unknown): valor is string {
    return typeof valor === 'string' && /^[1-9][0-9]{0,18}$/.test(valor) &&
        (valor.length < MAXIMO_LONG.length || valor <= MAXIMO_LONG);
}
