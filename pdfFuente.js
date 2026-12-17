// Fuente Poppins para los PDF de la lista (los archivos están en /fonts, los mismos del catálogo PDF).
// Si no se pueden bajar, se usa Helvetica. Los símbolos que ninguna de las dos trae se escriben
// con un equivalente para que no salgan en blanco.
const sustituir = v => Array.isArray(v) ? v.map(sustituir)
    : typeof v === 'string' ? v.replace(/[Φφ⌀]/g, 'Ø').replace(/℃/g, '°C').replace(/Ω/g, 'ohm').replace(/→/g, '>')
    : v;

function adaptarSimbolos(doc) {
    for (const metodo of ['text', 'splitTextToSize', 'getTextWidth']) {
        if (typeof doc[metodo] !== 'function') continue;
        const original = doc[metodo].bind(doc);
        doc[metodo] = (texto, ...resto) => original(sustituir(texto), ...resto);
    }
}

const ARCHIVOS = [
    { file: 'Poppins_400Regular.ttf', style: 'normal' },
    { file: 'Poppins_700Bold.ttf', style: 'bold' }
];
let datos = null;

function aBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binario = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(binario);
}

export async function usarPoppins(doc) {
    adaptarSimbolos(doc);
    try {
        datos ||= Promise.all(ARCHIVOS.map(async a => {
            const r = await fetch(`/fonts/${a.file}`);
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return { ...a, data: aBase64(await r.arrayBuffer()) };
        })).catch(e => { datos = null; throw e; });
        for (const f of await datos) {
            doc.addFileToVFS(f.file, f.data);
            doc.addFont(f.file, 'Poppins', f.style);
        }
        return 'Poppins';
    } catch (e) {
        console.warn('No se pudo cargar la fuente Poppins, se usa Helvetica:', e);
        return 'helvetica';
    }
}
