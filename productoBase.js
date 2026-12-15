// Página de un producto: especificaciones ordenadas, sus cuatro imágenes y las fotos del equipo.
// Sielu usa una copia idéntica de este archivo; cada marca pone sus datos (producto.js) y su
// estilo (producto.css). Si cambias algo aquí, cópialo también allá.

const EDITAN = ['admin', 'diseñador'];              // cambian las cuatro imágenes del producto
const SUBEN = ['admin', 'diseñador', 'vendedor', 'contable']; // suben fotos propias

export const puedeEditar = usuario => !!usuario && EDITAN.includes(usuario.rol);
export const puedeSubirFotos = usuario => !!usuario && SUBEN.includes(usuario.rol);

// Una foto del equipo la ve quien la subió y el administrador; todos, solo si él la marcó.
export function fotosVisibles(fotos, usuario) {
    return fotos
        .filter(f => f.paraTodos === true || (usuario && (usuario.rol === 'admin' || f.autorId === usuario.id)))
        .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')));
}

// ---------------------------------------------------------------------------
// Especificaciones: siempre en este orden y con el mismo nombre en todos los productos.
// ---------------------------------------------------------------------------
const ORDEN = [
    ['Potencia', ['potencia', 'watts', 'vatios']],
    ['Voltaje', ['voltaje', 'tension', 'voltaje nominal', 'voltaje entrada', 'voltaje operacion', 'tension operacion']],
    ['Voltaje de salida', ['voltaje salida']],
    ['Frecuencia', ['frecuencia']],
    ['Corriente', ['corriente', 'corriente nominal']],
    ['Factor de potencia', ['factor potencia', 'factor potencia pf', 'pf']],
    ['Temperatura de color', ['temperatura color', 'color temperatura', 'color temp', 'temperatura', 'cct']],
    ['Lúmenes', ['lumenes', 'lumens', 'flujo luminoso', 'lumen']],
    ['IRC', ['irc', 'cri']],
    ['Ángulo de apertura', ['angulo apertura', 'angulo']],
    ['Fuente de luz', ['fuente luz', 'tipo luz']],
    ['Tipo de LED', ['tipo led']],
    ['Chip', ['chip', 'chips']],
    ['Número de chips', ['numero chips']],
    ['Tipo de lámpara', ['tipo lampara']],
    ['Tipo', ['tipo']],
    ['Instalación', ['instalacion']],
    ['Uso', ['uso']],
    ['Color', ['color', 'color producto', 'color carcasa']],
    ['Material', ['material']],
    ['Dimensiones', ['dimensiones', 'medidas']],
    ['Longitud', ['longitud', 'metros largos']],
    ['Grosor', ['grosor']],
    ['Grado de protección (IP)', ['grado ip', 'grado proteccion', 'grado', 'ip', 'grado proteccion ip']]
];
const AL_FINAL = [['Vida útil', ['vida util']], ['Garantía', ['garantia']]];

const limpiar = texto => String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').replace(/\b(de|del|la|el)\b/g, ' ').replace(/\s+/g, ' ').trim();

const escritura = texto => {
    const t = String(texto).trim();
    return t === t.toUpperCase() && t.length > 3 ? t.charAt(0) + t.slice(1).toLowerCase() : t;
};

// pares: [[nombre, valor], ...] -> mismos datos, sin vacíos, unificados y en orden.
export function ordenarSpecs(pares) {
    const filas = new Map();
    for (const [nombre, valorCrudo] of pares) {
        const valor = String(valorCrudo ?? '').replace(/^\s*:\s*/, '').trim();
        if (!String(nombre || '').trim() || !valor || valor === '-') continue;
        const clave = limpiar(nombre);
        let puesto = ORDEN.findIndex(([, nombres]) => nombres.includes(clave));
        let etiqueta = puesto === -1 ? '' : ORDEN[puesto][0];
        if (puesto === -1) {
            const fin = AL_FINAL.findIndex(([, nombres]) => nombres.includes(clave));
            etiqueta = fin === -1 ? escritura(nombre) : AL_FINAL[fin][0];
            puesto = fin === -1 ? ORDEN.length : ORDEN.length + 1 + fin;
        }
        const fila = filas.get(etiqueta) || { etiqueta, puesto, valores: [] };
        if (!fila.valores.some(v => limpiar(v) === limpiar(valor))) fila.valores.push(valor);
        filas.set(etiqueta, fila);
    }
    return [...filas.values()]
        .sort((a, b) => a.puesto - b.puesto || a.etiqueta.localeCompare(b.etiqueta, 'es'))
        .map(f => [f.etiqueta, f.valores.join(' · ')]);
}

// Texto de varias líneas "Nombre: valor". Las líneas sin dos puntos son una descripción.
export function leerTexto(texto) {
    const pares = [], notas = [];
    String(texto || '').split('\n').map(l => l.trim()).filter(Boolean).forEach(linea => {
        const corte = linea.indexOf(':');
        if (corte > 0) pares.push([linea.slice(0, corte).trim(), linea.slice(corte + 1).trim()]);
        else notas.push(linea);
    });
    return { pares, notas };
}

// ---------------------------------------------------------------------------
// Pantalla
// ---------------------------------------------------------------------------
export const IMAGENES = [
    ['principal', 'Imagen principal'],
    ['esquema', 'Imagen esquema'],
    ['apagada', 'En contexto, apagada'],
    ['encendida', 'En contexto, encendida']
];

function el(etiqueta, clase, texto) {
    const nodo = document.createElement(etiqueta);
    if (clase) nodo.className = clase;
    if (texto !== undefined) nodo.textContent = texto;
    return nodo;
}
function boton(clase, texto, alPulsar) {
    const b = el('button', clase, texto);
    b.type = 'button';
    if (alPulsar) b.addEventListener('click', alPulsar);
    return b;
}
const enlaceWeb = url => (/^https?:\/\//i.test(url || '') || /^[\w./-]+$/.test(url || '') ? url : '');

// Descarga sin salir de la página. Si el sitio donde está la foto no lo permite, se prueba el
// respaldo; y si tampoco, se abre la imagen para guardarla a mano.
export async function descargarImagen(direcciones, nombre) {
    for (const url of direcciones.filter(Boolean)) {
        try {
            const respuesta = await fetch(url);
            if (!respuesta.ok) continue;
            const blob = await respuesta.blob();
            const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
            const enlace = el('a');
            enlace.href = URL.createObjectURL(blob);
            enlace.download = `${nombre}.${extension}`;
            document.body.appendChild(enlace);
            enlace.click();
            enlace.remove();
            setTimeout(() => URL.revokeObjectURL(enlace.href), 4000);
            return true;
        } catch (e) { /* se prueba la siguiente */ }
    }
    window.open(direcciones.find(Boolean), '_blank', 'noopener');
    return false;
}

const pesoLegible = bytes => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1).replace('.0', '')} MB` : `${Math.max(1, Math.round((bytes || 0) / 1024))} KB`);

// Los archivos que no son fotos (PDF, .ai, .psd, .rvt, .ies...) se descargan con su nombre.
function descargarArchivo(archivo) {
    const enlace = el('a');
    enlace.href = archivo.url;
    enlace.download = archivo.nombre || 'archivo';
    enlace.rel = 'noopener';
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
}

function tarjetaDeArchivo(archivo) {
    const tarjeta = el('button', 'fp-archivo');
    tarjeta.type = 'button';
    tarjeta.title = `Descargar ${archivo.nombre || 'archivo'}`;
    tarjeta.append(el('span', 'fp-ext', `.${String(archivo.extension || '').toUpperCase() || '?'}`), el('strong', '', archivo.nombre || 'Archivo'));
    if (archivo.tamano) tarjeta.append(el('small', '', pesoLegible(archivo.tamano)));
    tarjeta.addEventListener('click', () => descargarArchivo(archivo));
    return tarjeta;
}

function cerrarMenus(menos) {
    document.querySelectorAll('.fp-menu').forEach(m => { if (m !== menos) m.hidden = true; });
    document.querySelectorAll('.fp-puntos').forEach(b => { if (b.nextElementSibling !== menos) b.setAttribute('aria-expanded', 'false'); });
}

// Los tres puntos de cada foto.
function tresPuntos(opciones, titulo) {
    const caja = el('div', 'fp-opciones');
    const puntos = boton('fp-puntos', '⋮');
    puntos.setAttribute('aria-label', `Opciones de ${titulo}`);
    puntos.setAttribute('aria-haspopup', 'true');
    puntos.setAttribute('aria-expanded', 'false');
    const menu = el('div', 'fp-menu');
    menu.hidden = true;
    opciones.forEach(([texto, accion]) => menu.appendChild(boton('', texto, () => { cerrarMenus(); accion(); })));
    puntos.addEventListener('click', evento => {
        evento.stopPropagation();
        cerrarMenus(menu);
        menu.hidden = !menu.hidden;
        puntos.setAttribute('aria-expanded', String(!menu.hidden));
    });
    caja.append(puntos, menu);
    return caja;
}

function marcoDeImagen(url, respaldo, texto) {
    const marco = el('div', 'fp-marco');
    const sinFoto = () => { marco.classList.add('fp-vacia'); marco.replaceChildren(el('span', '', 'Aún no hay foto')); };
    if (!enlaceWeb(url)) { sinFoto(); return marco; }
    const img = el('img');
    img.alt = texto;
    img.loading = 'lazy';
    let conRespaldo = false;
    img.addEventListener('error', () => {
        if (!conRespaldo && enlaceWeb(respaldo)) { conRespaldo = true; img.src = respaldo; } else sinFoto();
    });
    img.src = url;
    marco.appendChild(img);
    return marco;
}

function selectorDeFoto(varias, alElegir, extensiones = []) {
    const entrada = el('input');
    entrada.type = 'file';
    entrada.accept = ['image/*', ...extensiones.map(e => '.' + e)].join(',');
    entrada.multiple = varias;
    entrada.hidden = true;
    entrada.addEventListener('change', () => { const archivos = [...entrada.files]; entrada.value = ''; if (archivos.length) alElegir(archivos); });
    return entrada;
}

// cfg: { raiz, producto, usuario, fotos, guardarImagen, subirFoto, subirArchivo, extensionesArchivo, confirmar, avisar }
// Sin usuario la página es de solo lectura (así la usa Sielu).
export function iniciarPagina(cfg) {
    const { raiz, producto, fotos } = cfg;
    const usuario = cfg.usuario || null;
    let editando = false;
    let delEquipo = [];
    let fotosListas = false;
    const nombreArchivo = sufijo => `${producto.codigoArchivo || producto.nombre}-${sufijo}`.replace(/[^\w\dáéíóúñÁÉÍÓÚÑ.-]+/g, '-').slice(0, 90);

    const barra = el('div', 'fp-barra');
    const acciones = el('div', 'fp-acciones');
    barra.append(acciones);

    const ficha = el('article', 'fp-ficha');
    const encabezado = el('header', 'fp-encabezado');
    if (producto.categoria) encabezado.appendChild(el('p', 'fp-categoria', producto.categoria));
    encabezado.appendChild(el('h1', 'fp-nombre', producto.nombre));
    const datos = el('ul', 'fp-datos');
    producto.datos.filter(([, valor]) => valor !== '' && valor !== undefined && valor !== null).forEach(([etiqueta, valor]) => {
        const li = el('li');
        li.append(el('span', '', etiqueta), el('strong', '', String(valor)));
        datos.appendChild(li);
    });
    if (producto.agotado) datos.appendChild(el('li', 'fp-agotado', 'No disponible'));
    encabezado.appendChild(datos);
    if (enlaceWeb(producto.fichaUrl)) {
        const pdf = el('a', 'fp-boton fp-pdf', 'Ver ficha técnica (PDF)');
        pdf.href = producto.fichaUrl;
        pdf.target = '_blank';
        pdf.rel = 'noopener';
        encabezado.appendChild(pdf);
    }

    const zonaPrincipal = el('div', 'fp-principal');
    const zonaSpecs = el('section', 'fp-specs');
    zonaSpecs.appendChild(el('h2', '', 'Especificaciones'));
    const specs = ordenarSpecs(producto.specs);
    if (specs.length) {
        const tabla = el('table');
        const cuerpo = el('tbody');
        specs.forEach(([etiqueta, valor]) => {
            const fila = el('tr');
            const th = el('th', '', etiqueta);
            th.scope = 'row';
            fila.append(th, el('td', '', valor));
            cuerpo.appendChild(fila);
        });
        tabla.appendChild(cuerpo);
        zonaSpecs.appendChild(tabla);
    } else {
        zonaSpecs.appendChild(el('p', 'fp-nota', 'Este producto aún no tiene especificaciones.'));
    }
    (producto.notas || []).forEach(nota => zonaSpecs.appendChild(el('p', 'fp-nota', nota)));
    const zonaImagenes = el('section', 'fp-imagenes');
    ficha.append(encabezado, zonaPrincipal, zonaSpecs, zonaImagenes);

    const zonaEquipo = el('section', 'fp-equipo');
    raiz.replaceChildren(barra, ficha, zonaEquipo);

    function pintarImagenes() {
        zonaPrincipal.replaceChildren();
        zonaImagenes.replaceChildren();
        IMAGENES.forEach(([clave, titulo]) => {
            const { url = '', respaldo = '' } = producto.imagenes[clave] || {};
            const hay = !!enlaceWeb(url);
            // a quien no edita no se le muestran cuadros vacíos (la principal sí ocupa su lugar)
            if (!hay && clave !== 'principal' && !puedeEditar(usuario)) return;
            const figura = el('figure', `fp-figura fp-${clave}`);
            const marco = marcoDeImagen(url, respaldo, `${titulo}: ${producto.nombre}`);
            figura.appendChild(marco);
            if (hay) figura.appendChild(tresPuntos([['Descargar', () => descargarImagen([url, respaldo], nombreArchivo(clave))]], titulo.toLowerCase()));
            figura.appendChild(el('figcaption', '', titulo));
            if (editando && puedeEditar(usuario)) {
                const cambiar = boton('fp-boton fp-cambiar', hay ? 'Cambiar foto' : 'Subir foto');
                const entrada = selectorDeFoto(false, async ([archivo]) => {
                    if (hay && !(await cfg.confirmar(`¿Cambiar la ${titulo.toLowerCase()} de este producto?`))) return;
                    cambiar.disabled = true;
                    cambiar.textContent = 'Subiendo…';
                    try {
                        producto.imagenes[clave] = { url: await cfg.guardarImagen(clave, archivo) };
                        pintarImagenes();
                    } catch (error) {
                        console.error(error);
                        cambiar.disabled = false;
                        cambiar.textContent = hay ? 'Cambiar foto' : 'Subir foto';
                        cfg.avisar(error.message || 'No se pudo subir la foto.');
                    }
                });
                cambiar.addEventListener('click', () => entrada.click());
                figura.append(cambiar, entrada);
            }
            (clave === 'principal' ? zonaPrincipal : zonaImagenes).appendChild(figura);
        });
        zonaImagenes.hidden = !zonaImagenes.children.length;
    }

    function pintarAcciones() {
        acciones.replaceChildren();
        barra.hidden = !puedeEditar(usuario); // sin botones no ocupa espacio
        if (puedeEditar(usuario)) {
            const editar = boton('fp-boton', editando ? 'Terminar edición' : '✎ Editar fotos', () => {
                editando = !editando;
                pintarAcciones();
                pintarImagenes();
            });
            editar.setAttribute('aria-pressed', String(editando));
            acciones.appendChild(editar);
        }
    }

    function pintarEquipo() {
        zonaEquipo.replaceChildren();
        const visibles = fotosVisibles(delEquipo, usuario);
        const puedeSubir = puedeSubirFotos(usuario);
        zonaEquipo.hidden = !puedeSubir && !visibles.length;
        if (zonaEquipo.hidden) return;

        const cabeza = el('div', 'fp-equipo-cabeza');
        const titulos = el('div');
        titulos.appendChild(el('h2', '', puedeSubir ? 'Fotos y archivos del equipo' : 'Más fotos y archivos'));
        if (puedeSubir) {
            titulos.appendChild(el('p', 'fp-nota', usuario.rol === 'admin'
                ? 'Ves lo que subió cada quien. Cada uno ve solo lo suyo, salvo lo que marques para todos.'
                : 'Lo que subas (fotos, PDF, .ai, .psd, .rvt, .ies...) solo lo ves tú y el administrador, salvo que él lo muestre para todos.'));
        }
        cabeza.appendChild(titulos);
        if (puedeSubir) {
            const aceptaArchivos = typeof cfg.subirArchivo === 'function';
            const extensiones = aceptaArchivos ? (cfg.extensionesArchivo || []) : [];
            const subir = boton('fp-boton', aceptaArchivos ? '⬆ Sube tus fotos y archivos' : '⬆ Sube tus fotos');
            const entrada = selectorDeFoto(true, async archivos => {
                subir.disabled = true;
                const fallos = [];
                for (const [i, archivo] of archivos.entries()) {
                    subir.textContent = archivos.length > 1 ? `Subiendo ${i + 1} de ${archivos.length}…` : 'Subiendo…';
                    try {
                        const extension = (archivo.name.match(/\.([A-Za-z0-9]+)$/)?.[1] || '').toLowerCase();
                        const base = { autorId: usuario.id, autorNombre: usuario.nombre || '', fecha: new Date().toISOString(), paraTodos: false };
                        if (extensiones.includes(extension)) {
                            const subido = await cfg.subirArchivo(archivo);
                            delEquipo.push(await fotos.agregar({ ...base, tipo: 'archivo', url: subido.url, nombre: subido.nombre, extension: subido.extension, tamano: subido.tamano }));
                        } else {
                            if (!/^image\//.test(archivo.type)) throw new Error(`"${archivo.name}" no es una foto ni un tipo de archivo permitido.`);
                            const url = await cfg.subirFoto(archivo);
                            delEquipo.push(await fotos.agregar({ ...base, url }));
                        }
                    } catch (error) {
                        console.error(error);
                        fallos.push(error.message || archivo.name);
                    }
                }
                pintarEquipo();
                if (fallos.length) cfg.avisar(`No se pudieron subir ${fallos.length} archivo(s). ${fallos[0]}`);
            }, extensiones);
            subir.addEventListener('click', () => entrada.click());
            cabeza.append(subir, entrada);
        }
        zonaEquipo.appendChild(cabeza);

        if (!fotosListas) { zonaEquipo.appendChild(el('p', 'fp-nota', 'Cargando fotos…')); return; }
        if (!visibles.length) {
            if (puedeSubir) zonaEquipo.appendChild(el('p', 'fp-nota', 'Todavía no hay fotos ni archivos de este producto.'));
            return;
        }
        const rejilla = el('div', 'fp-rejilla');
        visibles.forEach((foto, i) => {
            const figura = el('figure', 'fp-figura');
            const esArchivo = foto.tipo === 'archivo';
            figura.appendChild(esArchivo ? tarjetaDeArchivo(foto) : marcoDeImagen(foto.url, '', `Foto de ${producto.nombre}`));
            const opciones = [['Descargar', () => (esArchivo ? descargarArchivo(foto) : descargarImagen([foto.url], nombreArchivo(`foto-${i + 1}`)))]];
            if (usuario && (usuario.rol === 'admin' || foto.autorId === usuario.id)) {
                opciones.push(['Eliminar', async () => {
                    if (!(await cfg.confirmar(esArchivo ? '¿Eliminar este archivo?' : '¿Eliminar esta foto?'))) return;
                    try {
                        await fotos.borrar(foto.id);
                        delEquipo = delEquipo.filter(f => f.id !== foto.id);
                        pintarEquipo();
                    } catch (error) { console.error(error); cfg.avisar('No se pudo eliminar la foto.'); }
                }]);
            }
            figura.appendChild(tresPuntos(opciones, esArchivo ? 'el archivo' : 'la foto'));
            if (puedeSubir) {
                const quien = foto.autorId === usuario.id ? 'Tuya' : (foto.autorNombre || 'Del equipo');
                figura.appendChild(el('figcaption', '', foto.paraTodos ? `${quien} · la ven todos` : quien));
            }
            if (usuario && usuario.rol === 'admin') {
                const todos = boton(`fp-boton fp-todos${foto.paraTodos ? ' activo' : ''}`, foto.paraTodos ? '✓ Se muestra a todos' : 'Mostrar para todos', async () => {
                    todos.disabled = true;
                    try {
                        await fotos.paraTodos(foto.id, !foto.paraTodos);
                        foto.paraTodos = !foto.paraTodos;
                        pintarEquipo();
                    } catch (error) { console.error(error); todos.disabled = false; cfg.avisar('No se pudo guardar el cambio.'); }
                });
                todos.setAttribute('aria-pressed', String(!!foto.paraTodos));
                figura.appendChild(todos);
            }
            rejilla.appendChild(figura);
        });
        zonaEquipo.appendChild(rejilla);
    }

    pintarAcciones();
    pintarImagenes();
    pintarEquipo();

    fotos.listar()
        .then(lista => { delEquipo = lista; })
        .catch(error => console.error('No se pudieron cargar las fotos del equipo:', error))
        .finally(() => { fotosListas = true; pintarEquipo(); });

    document.addEventListener('click', () => cerrarMenus());
    document.addEventListener('keydown', evento => { if (evento.key === 'Escape') cerrarMenus(); });
}
