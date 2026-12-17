import { collection, getDocs, query, doc, getDoc } from "firebase/firestore";
import { db } from "./firebase-config.js";
import jsPDF from "jspdf";
import { usarPoppins } from "./pdfFuente.js";
import { armarPdf, imagenParaPdf, cargarFotos } from "./pdfLista.js";
import { BACKUP_FIELDS, currentBackup, installImageFallback } from "./image-backup.js";

installImageFallback();
// lista-productos.html reuses this script for the same list without prices (<body data-no-prices>)
const NO_PRICES = document.body.hasAttribute('data-no-prices');
const TABLE_COLUMNS = NO_PRICES ? 4 : 5;
const PHOTO_FIELD = BACKUP_FIELDS.find(f => f.key === 'photo');

let allProducts = [];
let categoryOrder = [];
let collapsedCategories = new Set(); // Track collapsed state

// Configuración integrada en fetchProducts
async function fetchConfig() {
    return;
}

async function fetchProducts() {
    try {
        const q = query(collection(db, "productos_sielu"));
        const querySnapshot = await getDocs(q);

        allProducts = [];
        querySnapshot.forEach((doc) => {
            if (doc.id === "--category-config--") {
                categoryOrder = doc.data().order || [];
                return;
            }

            const data = doc.data();
            allProducts.push({
                id: doc.id,
                nombre: data.Nombre || '',
                cat: data.Categoria || 'Sin Categoría',
                img: data.Imagen || '',
                imgRespaldo: currentBackup(data, PHOTO_FIELD),
                codigo: data.CodigoFacturacion || '',
                precio: data.PrecioAntesIVA || 0,
                ficha: data.FichaTecnica || '',
                orden: Number(data.Orden ?? data.orden ?? 0),
                estado: data.Estado || 'Disponible',
                material: data.Material || '',
                ip: data.IP || '',
                color: data.Color || '',
                temp: data.Temp || '',
                especificaciones: data.Especificaciones || ''
            });
        });

        // Auto-collapse categories by default on mobile (only on initial load)
        if (window.innerWidth <= 992 && collapsedCategories.size === 0) {
            const uniqueCats = new Set(allProducts.map(p => p.cat));
            uniqueCats.forEach(cat => collapsedCategories.add(cat));
        }

        renderTable();
    } catch (error) {
        console.error("Error fetching products: ", error);
        showEmptyState();
    }
}

function showEmptyState() {
    const tbody = document.querySelector('#priceTable tbody');
    tbody.innerHTML = `<tr><td colspan="${TABLE_COLUMNS}" style="text-align: center; padding: 5rem;">No se pudieron cargar los datos. Verifica la configuración de Firebase.</td></tr>`;
}

let currentFilter = '';

function renderTable(filter = currentFilter) {
    currentFilter = filter;
    const tbody = document.querySelector('#priceTable tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    let items = [...allProducts];
    items = items.filter(item => item.estado !== 'No disponible');

    if (currentFilter) {
        const lowerFilter = currentFilter.toLowerCase();
        items = items.filter(item =>
            item.nombre.toLowerCase().includes(lowerFilter) ||
            item.codigo.toLowerCase().includes(lowerFilter) ||
            item.cat.toLowerCase().includes(lowerFilter)
        );
    }

    const grouped = {};
    items.forEach(item => {
        const cat = item.cat;
        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push(item);
    });

    Object.keys(grouped).forEach(cat => {
        grouped[cat].sort((a, b) => {
            const ordA = Number(a.orden) || 0;
            const ordB = Number(b.orden) || 0;
            if (ordA !== ordB) return ordA - ordB;
            return (a.nombre || "").localeCompare(b.nombre || "");
        });
    });

    const sortedCategories = categoryOrder.filter(cat => grouped[cat]);
    Object.keys(grouped).forEach(cat => {
        if (!sortedCategories.includes(cat)) sortedCategories.push(cat);
    });

    if (items.length === 0 && allProducts.length > 0) {
        tbody.innerHTML = `<tr><td colspan="${TABLE_COLUMNS}" style="text-align: center; padding: 5rem;">No se encontraron resultados.</td></tr>`;
        return;
    }

    sortedCategories.forEach(cat => {
        const isCollapsed = collapsedCategories.has(cat);

        const catRow = document.createElement('tr');
        catRow.className = `category-row ${isCollapsed ? 'collapsed' : ''}`;
        catRow.innerHTML = `
            <td colspan="${TABLE_COLUMNS}">
                <div class="category-header-main">
                    <div class="cat-title-group" style="cursor: pointer;">
                        <i data-lucide="${isCollapsed ? 'plus-circle' : 'minus-circle'}" class="cat-toggle-icon"></i>
                        <span class="cat-name">${cat}</span>
                    </div>
                    <button class="cat-download-btn" title="Descargar Categoría" aria-label="Descargar ${cat}">
                        <i data-lucide="download"></i>
                    </button>
                </div>
            </td>
        `;

        catRow.querySelector('.cat-title-group').onclick = () => {
            if (collapsedCategories.has(cat)) collapsedCategories.delete(cat);
            else collapsedCategories.add(cat);
            renderTable(currentFilter);
        };

        catRow.querySelector('.cat-download-btn').onclick = (e) => {
            e.stopPropagation();
            generatePDF(!NO_PRICES, cat);
        };

        tbody.appendChild(catRow);

        if (!isCollapsed) {
            grouped[cat].forEach(item => {
                const tr = document.createElement('tr');
                tr.className = 'product-row';

                tr.innerHTML = `
                    <td class="cell-img" data-label="Imagen">
                        <div class="img-container">
                            <img src="${item.img || ''}" ${item.imgRespaldo ? `data-alt="${item.imgRespaldo}"` : ''} alt="${item.nombre}" loading="lazy" onerror="sieluImgFallback(this)">
                        </div>
                    </td>
                    <td class="cell-name" data-label="Nombre">
                        <div class="name-group">
                            <span class="product-name"><a class="enlace-producto" href="producto.html?id=${encodeURIComponent(item.id)}" target="_blank">${item.nombre}</a></span>
                        </div>
                    </td>
                    <td class="cell-code" data-label="Código">${item.codigo}</td>
                    ${NO_PRICES ? '' : `<td class="cell-price" data-label="Precio Unitario">
                        <div class="price-group">
                            <span class="price-val">$${Math.round(item.precio * (1 + getGlobalAdjustment() / 100)).toLocaleString('es-CO')}</span>
                            <span class="price-label">COP (Antes de IVA)</span>
                        </div>
                    </td>`}
                    <td class="cell-ficha${item.ficha ? '' : ' sin-ficha'}" data-label="Ficha">
                        ${item.ficha ? `<a href="${item.ficha}" target="_blank" class="ficha-link"><i data-lucide="file-text"></i></a>` : '-'}
                    </td>
                `;
                tbody.appendChild(tr);
            });
        }
    });

    // Re-initialize Lucide Icons after table render
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

// Get global adjustment value
function getGlobalAdjustment() {
    const el = document.getElementById('globalAdjustment');
    return el ? parseFloat(el.value) || 0 : 0;
}

// Search handler
document.getElementById('searchInput').addEventListener('input', e => {
    renderTable(e.target.value);
});

// Adjustment handler
document.getElementById('globalAdjustment')?.addEventListener('input', () => {
    renderTable();
});

// PDF Export Logic
// Formato elegido en el menú junto a los botones de descargar: "lista" (por defecto) o "tarjetas".
const selFormato = document.getElementById('pdfFormato');
if (selFormato) {
    selFormato.value = localStorage.getItem('pdf.formato') === 'tarjetas' ? 'tarjetas' : 'lista';
    selFormato.addEventListener('change', () => localStorage.setItem('pdf.formato', selFormato.value));
}
const formatoPdf = () => (selFormato?.value === 'tarjetas' ? 'tarjetas' : 'lista');

function formatCurrency(number) {
    return new Intl.NumberFormat('es-CO').format(Math.round(number));
}

const TEMA_PDF = {
    primario: [219, 207, 172], oscuro: [85, 85, 85], suave: [249, 245, 234], catColor: [26, 26, 26],
    catMayusculas: false, barraLateral: false, bordeBanda: [236, 227, 200], linea: [236, 227, 200],
    zebra: [252, 250, 244], texto: [26, 26, 26], precio: [26, 26, 26], cabeceraTabla: [249, 245, 234],
    textoCabeceraTabla: [107, 90, 48], notaPrecio: 'antes de IVA', etiquetaPrecio: 'PRECIO (ANTES DE IVA)',
    anchoPrecio: 34, tituloPt: 10, charSpace: 1.6, lineaCabecera: 0.3
};
const CAMPOS_PDF = [{ clave: 'code', etiqueta: 'Código', ancho: 50 }];

// Bloque de contacto del final del PDF
function dibujarContacto(doc, y0, { X0, X1, W, fuente }) {
    let y = y0;
    doc.setDrawColor(219, 207, 172);
    doc.setLineWidth(0.6);
    doc.line(X0, y, X1, y);
    y += 10;
    doc.setFont(fuente, 'bold');
    doc.setFontSize(13);
    doc.setTextColor(168, 135, 79);
    doc.text('CONTACTO', W / 2, y, { align: 'center' });
    y += 9;
    doc.setFontSize(9);
    doc.text('WhatsApp', W / 3, y, { align: 'center' });
    doc.text('Instagram', (W / 3) * 2, y, { align: 'center' });
    y += 5.5;
    doc.setFont(fuente, 'normal');
    doc.setTextColor(26, 26, 26);
    doc.text('+57 314 2188971', W / 3, y, { align: 'center' });
    doc.text('@sielu.design', (W / 3) * 2, y, { align: 'center' });
    y += 8;
    doc.setDrawColor(219, 207, 172);
    doc.line(X0, y, X1, y);
}

async function generatePDF(includePrices = true, categoryFilter = null) {
    const mainBtn = document.getElementById('btnDownload');
    const noPriceBtn = document.getElementById('btnDownloadNoPrices');
    const botonActivo = includePrices ? mainBtn : (noPriceBtn || mainBtn);
    const textoBoton = botonActivo.innerHTML;

    mainBtn.disabled = true;
    if (noPriceBtn) noPriceBtn.disabled = true;
    botonActivo.setAttribute('aria-busy', 'true');
    const estado = t => { botonActivo.textContent = t; };
    estado('Generando PDF…');
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 60)));

    let itemsToExport = [];
    try {
        const doc = new jsPDF();
        const fuente = await usarPoppins(doc);
        const now = new Date();
        const fecha = now.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
        const monthNames = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
        const fullDate = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;

        const logo = await imagenParaPdf('logo-negro.png', { logo: true });

        // Productos que salen (los mismos de siempre: los que no están "No disponible")
        itemsToExport = [...allProducts].filter(item => item.estado !== 'No disponible');
        if (categoryFilter) itemsToExport = itemsToExport.filter(item => item.cat === categoryFilter);
        if (!itemsToExport.length) throw new Error('No hay productos para exportar');

        // Fotos (de a pocas, con reintento y la copia de respaldo cuando la principal no baja)
        itemsToExport.forEach(it => { it.fotoUrl = it.img || it.imgRespaldo; it.fotoRespaldo = it.img ? it.imgRespaldo : ''; });
        const sinFoto = await cargarFotos(itemsToExport, (n, total) => estado(`Preparando fotos ${Math.round(n * 100 / total)}%`));
        estado('Armando el PDF…');
        await new Promise(r => setTimeout(r, 30));

        const grouped = {};
        itemsToExport.forEach(item => {
            if (!grouped[item.cat]) grouped[item.cat] = [];
            grouped[item.cat].push(item);
        });
        Object.keys(grouped).forEach(cat => {
            grouped[cat].sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0));
        });
        const sortedCategories = categoryFilter ? [categoryFilter] : categoryOrder.filter(cat => grouped[cat]);
        if (!categoryFilter) {
            Object.keys(grouped).forEach(cat => {
                if (!sortedCategories.includes(cat)) sortedCategories.push(cat);
            });
        }

        const adjustment = getGlobalAdjustment() / 100;
        const categorias = sortedCategories.map(cat => ({
            nombre: cat,
            items: grouped[cat].map(item => ({
                desc: (item.nombre || '').toUpperCase(),
                campos: { code: item.codigo },
                precio: includePrices ? '$' + formatCurrency(item.precio * (1 + adjustment)) : '',
                foto: item.foto
            }))
        }));

        const resultado = armarPdf(doc, {
            fuente, tema: TEMA_PDF, campos: CAMPOS_PDF, logo,
            titulo: categoryFilter ? categoryFilter : (NO_PRICES || !includePrices ? 'Lista de productos' : 'Lista de precios'),
            fecha, formato: formatoPdf(), conPrecios: includePrices, categorias,
            pie: { icono: null, texto: '+57 314 2188971', centro: includePrices ? 'Precios antes de IVA' : '' },
            contacto: (d, yy, ctx) => dibujarContacto(d, yy, ctx), alturaContacto: 32
        });

        // Comprobación: tiene que haber salido cada producto
        if (resultado.dibujados !== itemsToExport.length) {
            throw new Error(`Salieron ${resultado.dibujados} de ${itemsToExport.length} productos`);
        }

        const fileName = categoryFilter ? `Sielu_${categoryFilter.replace(/\s+/g, '_')}` : `${NO_PRICES ? 'Lista_Productos_Sielu' : 'Lista_Precios_Sielu'}_${fullDate.replace(/\s+/g, '_')}`;
        doc.save(`${fileName}${includePrices ? '' : '_Sin_Precios'}.pdf`);
        if (sinFoto) {
            alert(`El PDF se descargó con los ${itemsToExport.length} productos. ${sinFoto === 1 ? 'Un producto salió' : sinFoto + ' productos salieron'} con el logo en lugar de la foto porque la imagen no cargó.`);
        }
    } catch (e) {
        console.error("Error generating PDF:", e);
        alert('No se pudo generar el PDF completo, así que no se descargó para que no falten productos. Revisa tu conexión e intenta de nuevo.');
    } finally {
        itemsToExport.forEach(it => { delete it.foto; delete it.fotoUrl; delete it.fotoRespaldo; });
        botonActivo.innerHTML = textoBoton;
        botonActivo.removeAttribute('aria-busy');
        mainBtn.disabled = false;
        if (noPriceBtn) noPriceBtn.disabled = false;
        window.lucide?.createIcons?.();
    }
}

document.getElementById('btnDownload').addEventListener('click', () => generatePDF(!NO_PRICES));
document.getElementById('btnDownloadNoPrices')?.addEventListener('click', () => generatePDF(false));

// Initialize
fetchProducts();
