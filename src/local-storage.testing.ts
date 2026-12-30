export function simularLocalStorage(): void {
    const valores = new Map<string, string>();
    const storage = jasmine.createSpyObj<Storage>('localStorage', [
        'getItem', 'setItem', 'removeItem'
    ]);

    storage.getItem.and.callFake((chave) => valores.get(chave) ?? null);
    storage.setItem.and.callFake((chave, valor) => {
        valores.set(chave, String(valor));
    });
    storage.removeItem.and.callFake((chave) => {
        valores.delete(chave);
    });

    spyOnProperty(window, 'localStorage', 'get').and.returnValue(storage);
}
