import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
    build: {
        rollupOptions: {
            input: {
                main: resolve(__dirname, 'index.html'),
                view: resolve(__dirname, 'view.html'),
                producto: resolve(__dirname, 'producto.html'),
                listaProductos: resolve(__dirname, 'lista-productos.html'),
                admin: resolve(__dirname, 'admin.html'),
                configuradorCatalogo: resolve(__dirname, 'configurador-catalogo.html'),
                catalogo: resolve(__dirname, 'catalogo.html'),
                cotizador: resolve(__dirname, 'cotizador.html'),
            },
        },
    },
});
