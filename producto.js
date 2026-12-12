// Página de producto de Sielu (la pantalla está en productoBase.js). Aquí solo se consulta: las
// fotos se suben y se cambian desde el cotizador de Brio Light, que usa la misma base de datos.
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { db } from "./firebase-config.js";
import { BACKUP_FIELDS, currentBackup } from "./image-backup.js";
import { iniciarPagina, leerTexto } from "./productoBase.js";

const raiz = document.getElementById('producto');
const id = new URLSearchParams(location.search).get('id');
const estado = texto => {
    const p = document.createElement('p');
    p.className = 'fp-estado';
    p.textContent = texto;
    raiz.replaceChildren(p);
};

// se vuelve a la lista desde la que se abrió
function volverA() {
    const desde = document.referrer;
    if (desde.includes('lista-productos')) return 'lista-productos.html';
    if (desde.includes('cotizador')) return 'cotizador.html';
    return 'view.html';
}

async function cargar() {
    if (!id || id.includes('/') || id === '--category-config--') return estado('No se indicó el producto.');
    const copia = await getDoc(doc(db, 'productos_sielu', id));
    if (!copia.exists()) return estado('Producto no encontrado.');
    const data = copia.data();
    const nombre = data.Nombre || 'Producto';
    document.title = `${nombre} - Sielu`;

    const respaldo = clave => currentBackup(data, BACKUP_FIELDS.find(f => f.key === clave));
    const { pares, notas } = leerTexto(data.Especificaciones);

    iniciarPagina({
        raiz,
        usuario: null,
        volver: volverA(),
        producto: {
            nombre,
            categoria: data.Categoria || '',
            datos: [['Código', data.CodigoFacturacion || ''], ['Referencia', data.Referencia || ''], ['UE', data.UE || '']],
            codigoArchivo: data.CodigoFacturacion || '',
            agotado: data.Estado === 'No disponible',
            fichaUrl: data.FichaTecnica || '',
            specs: [...pares, ['Material', data.Material], ['IP', data.IP], ['Color', data.Color], ['Temperatura de color', data.Temp], ['Garantía', data.Garantia]],
            notas,
            imagenes: {
                principal: { url: data.Imagen || '', respaldo: respaldo('photo') },
                esquema: { url: data.Dibujo || '', respaldo: respaldo('drawing') },
                apagada: { url: data.ImgContextoApagada || '' },
                encendida: { url: data.ImgContexto || '', respaldo: respaldo('context') }
            }
        },
        fotos: {
            async listar() {
                const lista = await getDocs(query(collection(db, 'fotos_productos'), where('productoId', '==', id)));
                return lista.docs.map(d => ({ id: d.id, ...d.data() })).filter(f => f.marca === 'sielu');
            }
        }
    });
}

cargar().catch(error => {
    console.error('Error cargando el producto:', error);
    estado('No se pudo cargar el producto. Revisa tu conexión e intenta de nuevo.');
});
