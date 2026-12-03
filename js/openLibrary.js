const OL_BASE = 'https://openlibrary.org';
const OL_COVERS = 'https://covers.openlibrary.org';
const OL_CAMPOS = 'key,title,author_name,first_publish_year,publisher,language,subject,cover_i';
const OL_SIN_PORTADA = 'images/logo.png';

const OL_IDIOMAS = {
    spa: 'Español', eng: 'Inglés', fre: 'Francés', ger: 'Alemán',
    ita: 'Italiano', por: 'Portugués', lat: 'Latín', rus: 'Ruso',
    jpn: 'Japonés', chi: 'Chino', cat: 'Catalán'
};

/*acceso open library*/

async function buscarLibros(texto, limite = 20) {
    const params = new URLSearchParams({ q: texto, limit: limite, fields: OL_CAMPOS });
    const resp = await fetch(`${OL_BASE}/search.json?${params}`);
    if (!resp.ok) throw new Error(`Open Library respondió ${resp.status}`);
    const data = await resp.json();
    return data.docs || [];
}

function urlPortada(coverId, tam = 'M') {
    return coverId ? `${OL_COVERS}/b/id/${Number(coverId)}-${tam}.jpg` : OL_SIN_PORTADA;
}

async function obtenerObra(workKey) {
    const resp = await fetch(`${OL_BASE}${workKey}.json`);
    if (!resp.ok) throw new Error(`Open Library respondió ${resp.status}`);
    return resp.json();
}

function extraerSinopsis(obra) {
    if (!obra || !obra.description) return '';
    return typeof obra.description === 'string' ? obra.description : (obra.description.value || '');
}

async function obtenerSinopsis(workKey) {
    try {
        return extraerSinopsis(await obtenerObra(workKey));
    } catch (err) {
        console.error(err);
        return '';
    }
}

function nombresIdiomas(codigos = []) {
    return [...new Set(codigos.map(c => OL_IDIOMAS[c] || c))].slice(0, 3).join(', ');
}


function claveCache(workKey) {
    return 'libroOL_' + workKey;
}

function guardarEnCache(libro) {
    try {
        sessionStorage.setItem(claveCache(libro.key), JSON.stringify(libro));
    } catch (err) {
        console.warn('No se pudo guardar en caché', err);
    }
}

function leerDeCache(workKey) {
    try {
        return JSON.parse(sessionStorage.getItem(claveCache(workKey)));
    } catch (err) {
        return null;
    }
}


function crearTarjeta(libro) {
    const col = document.createElement('div');
    col.className = 'col';

    const card = document.createElement('div');
    card.className = 'card-libro text-center p-3 h-100';

    const enlace = document.createElement('a');
    enlace.href = `detallesLibro.html?obra=${encodeURIComponent(libro.key)}`;
    enlace.addEventListener('click', () => guardarEnCache(libro));

    const img = document.createElement('img');
    img.src = urlPortada(libro.cover_i);
    img.alt = libro.title;
    img.className = 'img-fluid mb-2';

    const titulo = document.createElement('h6');
    titulo.className = 'libro-titulo';
    titulo.textContent = libro.title;

    enlace.append(img, titulo);
    card.appendChild(enlace);
    col.appendChild(card);
    return col;
}

function activarBuscadorCatalogo() {
    const form = document.getElementById('formBuscar');
    const input = document.getElementById('inputBuscar');
    const contenedor = document.querySelector('#libros .row');
    if (!form || !input || !contenedor) return;

    const catalogoOriginal = contenedor.innerHTML;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const texto = input.value.trim();

        if (!texto) {
            contenedor.innerHTML = catalogoOriginal;
            return;
        }

        contenedor.textContent = 'Buscando en Open Library...';

        try {
            const libros = await buscarLibros(texto);
            contenedor.textContent = '';
            if (libros.length === 0) {
                contenedor.textContent = 'No se encontraron resultados.';
                return;
            }
            libros.forEach(libro => contenedor.appendChild(crearTarjeta(libro)));
        } catch (err) {
            console.error(err);
            contenedor.textContent = 'No se pudo conectar con Open Library. Intenta de nuevo.';
        }
    });
}


function rellenarCampo(id, valor) {
    const campo = document.getElementById(id);
    if (campo) campo.value = valor || '';
}

async function nombresDeAutores(obra) {
    const claves = (obra.authors || []).map(a => a.author && a.author.key).filter(Boolean);
    const autores = await Promise.all(claves.map(async (k) => {
        try {
            const r = await fetch(`${OL_BASE}${k}.json`);
            return r.ok ? (await r.json()).name : '';
        } catch (err) {
            return '';
        }
    }));
    return autores.filter(Boolean).join(', ');
}

async function cargarDetalle() {
    try {
        const sesion = JSON.parse(sessionStorage.getItem('sesionActiva'));
        if (sesion && sesion.url) {
            document.querySelectorAll('.btn-regresar, .navbar-brand').forEach(a => {
                a.href = sesion.url;
            });
        }
    } catch (err) { }

    const workKey = new URLSearchParams(location.search).get('obra');
    if (!workKey || !workKey.startsWith('/works/')) return; 

    let libro = leerDeCache(workKey);

    try {
        if (!libro) {
            const obra = await obtenerObra(workKey);
            libro = {
                key: workKey,
                title: obra.title,
                author_name: [await nombresDeAutores(obra)].filter(Boolean),
                subject: obra.subjects || [],
                cover_i: (obra.covers || [])[0],
                _sinopsis: extraerSinopsis(obra)
            };
        }

        const titulo = document.querySelector('.portada-libro h6');
        const portada = document.querySelector('.portada-libro img');
        if (titulo) titulo.textContent = libro.title || '';
        if (portada) {
            portada.src = urlPortada(libro.cover_i, 'L');
            portada.alt = libro.title || '';
        }

        rellenarCampo('autor', (libro.author_name || []).join(', '));
        rellenarCampo('editorial', (libro.publisher || [])[0]);
        rellenarCampo('edicion', libro.first_publish_year);
        rellenarCampo('genero', (libro.subject || []).slice(0, 3).join(', '));
        rellenarCampo('idioma', nombresIdiomas(libro.language));
        rellenarCampo('sinopsis', libro._sinopsis || await obtenerSinopsis(workKey));
    } catch (err) {
        console.error(err);
        alert('No se pudieron cargar los datos del libro desde Open Library.');
    }
}

async function autocompletarFormulario() {
    const inputTitulo = document.getElementById('titulo');
    const estado = document.getElementById('estadoBusqueda');
    const texto = inputTitulo.value.trim();

    if (!texto) {
        estado.textContent = 'Escribe primero el título del libro.';
        return;
    }

    estado.textContent = 'Buscando...';

    try {
        const [libro] = await buscarLibros(texto, 1);
        if (!libro) {
            estado.textContent = 'No se encontró ese libro en Open Library.';
            return;
        }

        inputTitulo.value = libro.title || texto;
        rellenarCampo('autor', (libro.author_name || []).join(', '));
        rellenarCampo('editorial', (libro.publisher || [])[0]);
        rellenarCampo('edicion', libro.first_publish_year);
        rellenarCampo('genero', (libro.subject || []).slice(0, 3).join(', '));
        rellenarCampo('idioma', nombresIdiomas(libro.language));
        rellenarCampo('sinopsis', await obtenerSinopsis(libro.key));

        const vista = document.getElementById('vistaPortada');
        if (vista && libro.cover_i) {
            vista.src = urlPortada(libro.cover_i, 'M');
            vista.classList.remove('d-none');
        }

        estado.textContent = 'Datos cargados. Revisa y corrige lo que haga falta.';
    } catch (err) {
        console.error(err);
        estado.textContent = 'No se pudo conectar con Open Library.';
    }
}