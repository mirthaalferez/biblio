/* Funciones generales de R-Read */
function obtenerSesion() {
    try { return JSON.parse(sessionStorage.getItem('sesionActiva')); }
    catch (_) { return null; }
}

function iniciarSesion(e) {
    e.preventDefault();
    const inputRole = document.getElementById('inputRole')?.value;
    const inputUser = document.getElementById('inputUser')?.value.trim();
    const inputPass = document.getElementById('inputPass')?.value.trim();
    let usuarioAutenticado;

    if (!inputUser || !inputRole || !inputPass) return;
    if (inputRole === 'admin' && inputPass === '12345') {
        usuarioAutenticado = { user: inputUser, rol: 'Administrador', url: 'principalAdmin.html' };
    } else if (inputRole === 'usuario' && inputPass === '12345') {
        usuarioAutenticado = { user: inputUser, rol: 'Usuario', url: 'principalUsuario.html' };
    }

    if (usuarioAutenticado) {
        sessionStorage.setItem('sesionActiva', JSON.stringify(usuarioAutenticado));
        registrarAcceso(usuarioAutenticado);
        window.location.href = usuarioAutenticado.url;
    } else {
        document.getElementById('errorMsg')?.classList.remove('d-none');
    }
}

function cerrarSesion(e) {
    if (e) {
        e.preventDefault();
    }

    if (confirm('¿Estás seguro de que deseas cerrar sesión?')) {

        sessionStorage.removeItem('sesionActiva');

        window.location.replace('./index.html');
    }
}

function saltarLoginSiAutenticado() {
    const sesion = obtenerSesion();
    if (sesion) window.location.href = sesion.url;
}

function verificarAcceso(rolRequerido) {
    const sesion = obtenerSesion();
    if (!sesion) { window.location.href = 'index.html'; return; }
    if (sesion.rol !== rolRequerido) { window.location.href = sesion.url; return; }
    const info = document.getElementById('infoUsuario');
    if (info) info.textContent = `${sesion.user} (${sesion.rol})`;
}

function registrarAcceso(usuario) {
    const accesos = JSON.parse(sessionStorage.getItem('accesos') || '[]');
    accesos.push({ numero: accesos.length + 1, user: usuario.user, rol: usuario.rol, fecha: new Date().toLocaleString() });
    sessionStorage.setItem('accesos', JSON.stringify(accesos));
}

function leerLibrosNuevos() {
    try { return JSON.parse(localStorage.getItem('rread_libros') || '[]'); }
    catch (_) { return []; }
}
function guardarLibrosNuevos(libros) {
    localStorage.setItem('rread_libros', JSON.stringify(libros));
}

function inicializarBuscadores() {
    document.querySelectorAll('form').forEach(form => {
        const input = form.querySelector('input[type="search"], input[name="buscar"]');
        if (!input) return;
        form.addEventListener('submit', e => {
            e.preventDefault();
            const termino = input.value.trim().toLocaleLowerCase('es');
            const tarjetas = [...document.querySelectorAll('#libros .card-libro, main .card-libro')];
            if (!tarjetas.length) {
                const destino = obtenerSesion()?.url || 'principalUsuario.html';
                window.location.href = `${destino}?buscar=${encodeURIComponent(input.value.trim())}#libros`;
                return;
            }
            let visibles = 0;
            tarjetas.forEach(card => {
                const coincide = !termino || card.textContent.toLocaleLowerCase('es').includes(termino);
                card.closest('.col')?.classList.toggle('d-none', !coincide);
                if (coincide) visibles++;
            });
            let aviso = document.getElementById('avisoBusquedaRread');
            if (!aviso) {
                aviso = document.createElement('p');
                aviso.id = 'avisoBusquedaRread';
                aviso.className = 'text-center my-3';
                document.querySelector('#libros')?.prepend(aviso);
            }
            if (aviso) aviso.textContent = visibles ? `Se encontraron ${visibles} libro(s).` : 'No se encontraron libros con ese título.';
        });
    });

    const params = new URLSearchParams(location.search);
    const buscar = params.get('buscar');
    if (buscar) {
        const input = document.querySelector('input[type="search"], input[name="buscar"]');
        if (input) { input.value = buscar; input.closest('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }
    }
}

function inicializarEdicionLibro() {
    const barra = document.querySelector('.botones-edicion');
    if (!barra || [...barra.querySelectorAll('button')].some(b => /guardar libro/i.test(b.textContent))) return;
    const botones = barra.querySelectorAll('button');
    const campos = [...document.querySelectorAll('#sinopsis, #ubicacion, #autor, #editorial, #edicion, #genero, #formato, #idioma')];
    const clave = 'rread_edicion_' + location.pathname.split('/').pop();
    const titulo = document.querySelector('.portada-libro h6');
    const portada = document.querySelector('.portada-libro img');
    const cargar = () => {
        try {
            const datos = JSON.parse(localStorage.getItem(clave) || 'null');
            if (!datos) return;
            campos.forEach(c => { if (datos[c.id] !== undefined) c.value = datos[c.id]; });
            if (datos.titulo && titulo) titulo.textContent = datos.titulo;
            if (datos.portada && portada) portada.src = datos.portada;
        } catch (_) {}
    };
    cargar();
    if (botones[0]) botones[0].addEventListener('click', () => {
        campos.forEach(c => c.disabled = false);
        alert('Ahora puedes editar la información del libro.');
    });
    if (botones[1]) botones[1].addEventListener('click', () => {
        const datos = {};
        campos.forEach(c => { datos[c.id] = c.value; });
        if (titulo) datos.titulo = titulo.textContent;
        if (portada && !portada.src.startsWith('http')) datos.portada = portada.getAttribute('src');
        localStorage.setItem(clave, JSON.stringify(datos));
        campos.forEach(c => c.disabled = true);
        alert('Los cambios del libro se guardaron correctamente en este navegador.');
    });
}

function inicializarAgregarLibro() {
    const guardar = [...document.querySelectorAll('.botones-edicion button')].find(b => /guardar libro/i.test(b.textContent));
    if (!guardar) return;
    const archivo = document.getElementById('archivo-portada');
    const vista = document.getElementById('vistaPortada');
    let portadaBase64 = '';
    if (archivo) archivo.addEventListener('change', () => {
        const file = archivo.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) { alert('Selecciona un archivo de imagen válido.'); return; }
        const reader = new FileReader();
        reader.onload = () => { portadaBase64 = reader.result; vista.src = portadaBase64; vista.classList.remove('d-none'); };
        reader.readAsDataURL(file);
    });
    guardar.addEventListener('click', () => {
        const ids = ['titulo','sinopsis','ubicacion','autor','editorial','edicion','genero','formato','idioma'];
        const libro = {};
        ids.forEach(id => libro[id] = document.getElementById(id)?.value.trim() || '');
        if (!libro.titulo) { alert('Escribe el título del libro antes de guardarlo.'); document.getElementById('titulo')?.focus(); return; }
        libro.portada = portadaBase64 || 'images/logo.png';
        libro.id = Date.now();
        const libros = leerLibrosNuevos();
        libros.push(libro);
        guardarLibrosNuevos(libros);
        alert('El libro se guardó correctamente. Ya aparecerá en el catálogo.');
        window.location.href = 'principalAdmin.html';
    });
}

function mostrarLibrosNuevos() {
    const contenedor = document.querySelector('#libros .row');
    if (!contenedor) return;
    leerLibrosNuevos().forEach(libro => {
        if (contenedor.querySelector(`[data-rread-id="${libro.id}"]`)) return;
        const col = document.createElement('div');
        col.className = 'col';
        col.dataset.rreadId = libro.id;
        const card = document.createElement('div');
        card.className = 'card-libro text-center p-3 h-100';
        const enlace = document.createElement('a');
        enlace.href = `detallesLibroNuevo.html?id=${encodeURIComponent(libro.id)}`;
        const img = document.createElement('img');
        img.src = libro.portada || 'images/logo.png'; img.alt = libro.titulo; img.className = 'img-fluid mb-2';
        const h = document.createElement('h6'); h.className = 'libro-titulo'; h.textContent = libro.titulo;
        enlace.append(img, h); card.append(enlace); col.append(card); contenedor.append(col);
    });
}

function cargarDetalleNuevo() {
    const id = new URLSearchParams(location.search).get('id');
    const libro = leerLibrosNuevos().find(l => String(l.id) === String(id));
    if (!libro) return;
    const titulo = document.querySelector('.portada-libro h6');
    if (titulo) titulo.textContent = libro.titulo;
    const img = document.querySelector('.portada-libro img');
    if (img) img.src = libro.portada || 'images/logo.png';
    Object.entries({sinopsis:libro.sinopsis, ubicacion:libro.ubicacion, autor:libro.autor, editorial:libro.editorial, edicion:libro.edicion, genero:libro.genero, formato:libro.formato, idioma:libro.idioma}).forEach(([id,v]) => {
        const campo = document.getElementById(id); if (campo) campo.value = v || '';
    });
}

document.addEventListener('DOMContentLoaded', () => {
    inicializarBuscadores();
    inicializarEdicionLibro();
    inicializarAgregarLibro();
    mostrarLibrosNuevos();
    if (document.getElementById('titulo') && new URLSearchParams(location.search).has('id')) cargarDetalleNuevo();
});
