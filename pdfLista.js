// Dibuja el PDF de la lista de precios en dos formatos: "lista" (tabla compacta) y
// "tarjetas" (una tarjeta por producto, como en pantalla).
// Todo se calcula a mano (sin jspdf-autotable) para que ninguna fila ni foto se
// parta entre dos hojas y para poder comprobar al final que salió cada producto.
//
// `o` trae: fuente, tema, titulo, fecha, formato ('lista' | 'tarjetas'), conPrecios,
// categorias [{ nombre, items:[{ desc, campos:{ref,code,ue}, precio, foto:{data,w,h}|null }] }],
// logo {data,w,h}|null, campos [{ clave, etiqueta, etiquetaLarga, ancho, centrado }],
// pie {icono, texto, centro}, contacto(doc, y, ctx)|null, alturaContacto.
// Devuelve { paginas, dibujados }.

const PT = 0.3528; // 1 punto en milímetros

export function armarPdf(doc, o) {
    const { fuente, tema, formato, conPrecios, categorias, logo, campos } = o;
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    const X0 = 14, X1 = W - 14, AN = X1 - X0;
    const LIM = H - 20;               // hasta aquí llega el contenido (abajo va el pie)
    const alto = (pt, f = 1.3) => pt * PT * f;
    let y = 0;
    let dibujados = 0;

    const fuenteA = (estilo, pt, color) => {
        doc.setFont(fuente, estilo);
        doc.setFontSize(pt);
        if (color) doc.setTextColor(...color);
    };
    const lineas = (texto, ancho) => {
        const t = String(texto ?? '').trim();
        return t ? doc.splitTextToSize(t, ancho) : [];
    };

    // ---------- cabeceras ----------
    function cabeceraPrimera() {
        if (logo) {
            const h = 14, w = logo.w * h / logo.h;
            doc.addImage(logo.data, 'PNG', X0, 9, Math.min(w, 60), h);
        }
        fuenteA('bold', tema.tituloPt || 17, tema.oscuro);
        const cs = tema.charSpace || 0;
        const rotulo = String(o.titulo).toUpperCase();
        const ancho = doc.getTextWidth(rotulo) + cs * (rotulo.length - 1);
        doc.text(rotulo, X1 - ancho, 17, cs ? { charSpace: cs } : undefined);
        fuenteA('normal', 8.5, [110, 118, 125]);
        doc.text(`Actualizada al ${o.fecha}`, X1, 23, { align: 'right' });
        doc.setDrawColor(...tema.primario);
        doc.setLineWidth(tema.lineaCabecera || 0.8);
        doc.line(X0, 28, X1, 28);
        y = 35;
    }
    function cabeceraMini() {
        if (logo) {
            const h = 6, w = logo.w * h / logo.h;
            doc.addImage(logo.data, 'PNG', X0, 7, Math.min(w, 30), h);
        }
        fuenteA('bold', 7.5, [110, 118, 125]);
        doc.text(`${String(o.titulo).toUpperCase()}  ·  ${o.fecha}`, X1, 11.2, { align: 'right' });
        doc.setDrawColor(...tema.primario);
        doc.setLineWidth(0.4);
        doc.line(X0, 16, X1, 16);
        y = 22;
    }
    function nuevaPagina() {
        doc.addPage();
        cabeceraMini();
    }

    // ---------- banda de categoría ----------
    const ALTO_BANDA = 9;
    function banda(nombre, cantidad, continuacion) {
        doc.setFillColor(...tema.suave);
        doc.roundedRect(X0, y, AN, ALTO_BANDA, 1.6, 1.6, 'F');
        if (tema.barraLateral !== false) {
            doc.setFillColor(...tema.primario);
            doc.rect(X0, y, 1.6, ALTO_BANDA, 'F');
        }
        if (tema.bordeBanda) {
            doc.setDrawColor(...tema.bordeBanda);
            doc.setLineWidth(0.25);
            doc.roundedRect(X0, y, AN, ALTO_BANDA, 1.6, 1.6, 'S');
        }
        const rotulo = tema.catMayusculas === false ? nombre : String(nombre).toUpperCase();
        let pt = 10.5;
        fuenteA('bold', pt, tema.catColor);
        while (doc.getTextWidth(rotulo) > AN - 46 && pt > 6.5) { pt -= 0.5; doc.setFontSize(pt); }
        doc.text(rotulo, X0 + 5, y + 6.1);
        fuenteA('normal', 7.5, [110, 118, 125]);
        doc.text(continuacion ? 'continuación' : `${cantidad} producto${cantidad === 1 ? '' : 's'}`, X1 - 4, y + 5.9, { align: 'right' });
        y += ALTO_BANDA + 2.5;
    }

    // ---------- fotos ----------
    function foto(x, yy, w, h, img) {
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...tema.linea);
        doc.setLineWidth(0.25);
        doc.roundedRect(x, yy, w, h, 1.6, 1.6, 'FD');
        const pad = 1.2;
        const mw = w - pad * 2, mh = h - pad * 2;
        if (img && img.data) {
            try {
                const r = img.w / img.h;
                let iw = mw, ih = mw / r;
                if (ih > mh) { ih = mh; iw = mh * r; }
                doc.addImage(img.data, 'JPEG', x + (w - iw) / 2, yy + (h - ih) / 2, iw, ih, undefined, 'FAST');
                return;
            } catch (e) { console.warn('Foto no válida, se usa el recuadro:', e); }
        }
        // sin foto: el logo atenuado en el recuadro, para que el producto no desaparezca
        if (logo) {
            try {
                const lw = Math.min(mw * 0.8, 14), lh = lw * logo.h / logo.w;
                doc.setGState(new doc.GState({ opacity: 0.3 }));
                doc.addImage(logo.data, 'PNG', x + (w - lw) / 2, yy + (h - lh) / 2, lw, lh);
                doc.setGState(new doc.GState({ opacity: 1 }));
            } catch (e) { /* sin logo atenuado */ }
        }
    }

    const textoPrecio = it => it.precio;
    const filaMeta = it => campos
        .map(c => ({ c, v: String(it.campos[c.clave] ?? '').trim() }))
        .filter(x => x.v);

    // ---------- formato LISTA ----------
    const ANCHO_FOTO = 18;
    const ANCHO_PRECIO = tema.anchoPrecio || 25;
    const anchoDesc = AN - ANCHO_FOTO - campos.reduce((s, c) => s + c.ancho, 0) - (conPrecios ? ANCHO_PRECIO : 0);
    const ALTO_ENCAB = 6.8;
    function encabezadoTabla() {
        doc.setFillColor(...tema.cabeceraTabla);
        doc.rect(X0, y, AN, ALTO_ENCAB, 'F');
        fuenteA('bold', 7, tema.textoCabeceraTabla || [255, 255, 255]);
        let x = X0 + ANCHO_FOTO;
        const ty = y + 4.5;
        doc.text('DESCRIPCIÓN', x + 1, ty);
        x += anchoDesc;
        for (const c of campos) {
            doc.text(c.etiqueta.toUpperCase(), c.centrado ? x + c.ancho / 2 : x + 1, ty, { align: c.centrado ? 'center' : 'left' });
            x += c.ancho;
        }
        if (conPrecios) doc.text(tema.etiquetaPrecio || 'PRECIO', X1 - 3, ty, { align: 'right' });
        y += ALTO_ENCAB;
    }
    function medirFilaLista(it) {
        fuenteA('normal', 7.8);
        const l = alto(7.8, 1.25);
        let n = lineas(it.desc, anchoDesc - 3).length;
        for (const c of campos) n = Math.max(n, lineas(it.campos[c.clave], c.ancho - 2).length);
        return Math.max(17, n * l + 5);
    }
    function filaLista(it, h, par) {
        if (par) {
            doc.setFillColor(...tema.zebra);
            doc.rect(X0, y, AN, h, 'F');
        }
        foto(X0 + 2, y + (h - 14) / 2, 14, 14, it.foto);
        const l = alto(7.8, 1.25);
        const bloque = (txts, x, ancho, estilo, pt, color, centrado) => {
            fuenteA(estilo, pt, color);
            const ls = txts;
            const top = y + (h - ls.length * l) / 2 + l * 0.76;
            ls.forEach((t, i) => doc.text(t, centrado ? x + ancho / 2 : x, top + i * l, { align: centrado ? 'center' : 'left' }));
        };
        let x = X0 + ANCHO_FOTO;
        fuenteA('normal', 7.8, tema.texto);
        bloque(lineas(it.desc, anchoDesc - 3), x + 1, anchoDesc, 'normal', 7.8, tema.texto, false);
        x += anchoDesc;
        for (const c of campos) {
            const v = String(it.campos[c.clave] ?? '').trim() || '-';
            bloque(lineas(v, c.ancho - 2), x + 1, c.ancho - 1, 'normal', 7.8, tema.texto, !!c.centrado);
            x += c.ancho;
        }
        if (conPrecios) {
            fuenteA('bold', 9, tema.precio);
            doc.text(textoPrecio(it), X1 - 3, y + h / 2 + 1.2, { align: 'right' });
        }
        doc.setDrawColor(...tema.linea);
        doc.setLineWidth(0.2);
        doc.line(X0, y + h, X1, y + h);
        y += h;
    }

    // ---------- formato TARJETAS ----------
    const ANCHO_PRECIO_TARJ = 38;
    const xTexto = X0 + 31;
    const anchoTexto = AN - 31 - (conPrecios ? ANCHO_PRECIO_TARJ : 6);
    const GAP_TARJ = 3;
    function medirTarjeta(it) {
        fuenteA('bold', 9);
        const nombre = lineas(it.desc, anchoTexto).length;
        fuenteA('normal', 7.6);
        const metas = filaMeta(it).length ? Math.ceil(filaMeta(it).length / 2) : 0;
        return Math.max(28, 7 + nombre * alto(9, 1.28) + (metas ? 2 + metas * alto(7.6, 1.5) : 0) + 4);
    }
    function tarjeta(it, h) {
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...tema.linea);
        doc.setLineWidth(0.3);
        doc.roundedRect(X0, y, AN, h, 2.4, 2.4, 'FD');
        foto(X0 + 3.5, y + (h - 22) / 2, 22, 22, it.foto);
        fuenteA('bold', 9, tema.texto);
        const nombre = lineas(it.desc, anchoTexto);
        const l9 = alto(9, 1.28), l7 = alto(7.6, 1.5);
        const metas = filaMeta(it);
        // dos datos por línea para que la tarjeta no crezca de más
        const pares = [];
        for (let i = 0; i < metas.length; i += 2) pares.push(metas.slice(i, i + 2));
        const total = nombre.length * l9 + (pares.length ? 2 + pares.length * l7 : 0);
        let ty = y + (h - total) / 2 + l9 * 0.78;
        nombre.forEach((t, i) => doc.text(t, xTexto, ty + i * l9));
        ty += nombre.length * l9 + 2 - l9 * 0.78 + l7 * 0.78 + (nombre.length ? 0 : 0);
        pares.forEach((par, i) => {
            let x = xTexto;
            for (const { c, v } of par) {
                const etiqueta = (c.etiquetaLarga || c.etiqueta) + ': ';
                fuenteA('normal', 7.6, [110, 118, 125]);
                doc.text(etiqueta, x, ty + i * l7);
                const ew = doc.getTextWidth(etiqueta);
                fuenteA('bold', 7.6, tema.texto);
                doc.text(v, x + ew, ty + i * l7);
                x += ew + doc.getTextWidth(v) + 6;
            }
        });
        if (conPrecios) {
            fuenteA('bold', 14, tema.precio);
            const py = tema.notaPrecio ? y + h / 2 + 0.6 : y + h / 2 + 2.2;
            doc.text(textoPrecio(it), X1 - 4, py, { align: 'right' });
            if (tema.notaPrecio) {
                fuenteA('normal', 7, [140, 128, 100]);
                doc.text(tema.notaPrecio, X1 - 4, py + 4.6, { align: 'right' });
            }
        }
        y += h + GAP_TARJ;
    }

    // ---------- recorrido ----------
    cabeceraPrimera();
    const esLista = formato !== 'tarjetas';
    categorias.forEach((cat, ci) => {
        const medir = esLista ? medirFilaLista : medirTarjeta;
        const primera = cat.items.length ? medir(cat.items[0]) : 0;
        const encabezado = ALTO_BANDA + 2.5 + (esLista ? ALTO_ENCAB : 0);
        if (ci > 0) y += esLista ? 6 : 3;
        if (y + encabezado + primera > LIM) nuevaPagina();
        banda(cat.nombre, cat.items.length, false);
        if (esLista) encabezadoTabla();
        cat.items.forEach((it, i) => {
            const h = medir(it);
            if (y + h > LIM) {
                nuevaPagina();
                banda(cat.nombre, cat.items.length, true);
                if (esLista) encabezadoTabla();
            }
            if (esLista) filaLista(it, h, i % 2 === 1);
            else tarjeta(it, h);
            dibujados++;
        });
    });

    // ---------- contacto al final ----------
    if (o.contacto) {
        const necesario = (o.alturaContacto || 45) + 10;
        if (y + necesario > LIM) nuevaPagina();
        o.contacto(doc, y + 8, { X0, X1, W, fuente });
    }

    // ---------- pie en todas las hojas ----------
    const paginas = doc.internal.getNumberOfPages();
    for (let p = 1; p <= paginas; p++) {
        doc.setPage(p);
        doc.setDrawColor(...tema.primario);
        doc.setLineWidth(0.5);
        doc.line(X0, H - 15, X1, H - 15);
        let x = X0;
        if (o.pie.icono) {
            doc.addImage(o.pie.icono.data, 'PNG', x, H - 12.6, 5, 5);
            x += 7;
        }
        fuenteA(o.pie.icono ? 'bold' : 'normal', 8.5, [70, 70, 70]);
        doc.text(o.pie.texto, x, H - 8.9);
        if (o.pie.centro) {
            fuenteA('normal', 8, [110, 118, 125]);
            doc.text(o.pie.centro, W / 2, H - 8.9, { align: 'center' });
        }
        fuenteA('normal', 8, [110, 118, 125]);
        doc.text(`Página ${p} de ${paginas}`, X1, H - 8.9, { align: 'right' });
    }
    return { paginas, dibujados };
}

// ---------- carga de fotos ----------
// Devuelve { data, w, h } (JPEG con fondo blanco) o null si la foto no se pudo leer.
export function imagenParaPdf(url, { logo = false, maxDim = 420, espera = 15000 } = {}) {
    return new Promise(resolve => {
        if (!url) return resolve(null);
        const img = new Image();
        let listo = false;
        const fin = v => { if (!listo) { listo = true; clearTimeout(t); resolve(v); } };
        const t = setTimeout(() => fin(null), espera);
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
            try {
                const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
                if (!w0 || !h0) return fin(null);
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                if (logo) {
                    canvas.width = w0; canvas.height = h0;
                    ctx.drawImage(img, 0, 0);
                    return fin({ data: canvas.toDataURL('image/png'), w: w0, h: h0 });
                }
                const k = Math.min(1, maxDim / Math.max(w0, h0));
                canvas.width = Math.max(1, Math.round(w0 * k));
                canvas.height = Math.max(1, Math.round(h0 * k));
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                fin({ data: canvas.toDataURL('image/jpeg', 0.8), w: canvas.width, h: canvas.height });
            } catch (e) {
                console.warn('No se pudo leer la foto:', url, e);
                fin(null);
            }
        };
        img.onerror = () => fin(null);
        img.src = url;
    });
}

// Baja las fotos de varios en varios, con una segunda dirección y un reintento si falla.
// Pone `item.foto` en cada producto. Devuelve cuántos quedaron sin foto.
export async function cargarFotos(items, progreso, { simultaneas = 8 } = {}) {
    const cache = new Map();
    const una = url => {
        if (!cache.has(url)) cache.set(url, imagenParaPdf(url));
        return cache.get(url);
    };
    const cola = items.slice();
    let hechas = 0, sinFoto = 0;
    const trabajar = async () => {
        while (cola.length) {
            const it = cola.shift();
            const urls = [it.fotoUrl, it.fotoRespaldo].filter(Boolean);
            let r = null;
            for (const u of urls) { r = await una(u); if (r) break; }
            if (!r && urls.length) { // un reintento por si fue una falla momentánea
                cache.delete(urls[0]);
                await new Promise(res => setTimeout(res, 400));
                r = await una(urls[0]);
            }
            it.foto = r;
            if (!r) sinFoto++;
            progreso?.(++hechas, items.length);
        }
    };
    await Promise.all(Array.from({ length: Math.min(simultaneas, items.length) || 1 }, trabajar));
    return sinFoto;
}
