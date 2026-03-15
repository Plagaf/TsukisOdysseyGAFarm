
let gameData = {};      // El JSON crudo
let itemLookup = {};    // Diccionario rápido: ID -> Objeto (Img, Stats)
let farmMatrix = [];    // La matriz lógica actual (11x11 por defecto)
const GRID_SIZE = 7;   // Tamaño estándar de Tsuki (ajustable)
let farmDataMap = [];
let debugSnapshot = {};
let evolutionChart = null;

// const inventarioDebug = {
//     "sz": 0, // zanahorias
//     "so": 0, // cebollas
//     "sp": 0, // papa
//     "sf": 0, // fresas
//     "su": 0, // uvas
//     "sw": 10, // Sandías
//     "st": 0, // Sandías
//     "sr": 0,  // Aspersores
//     "fg": 10   // Fertilizantes
// };

let lvl_actual = 25;

const inventarioDebug = {
    "sz": 50, // zanahorias
    "so": lvl_actual, // cebollas
    "sp": lvl_actual, // papa
    "sf": lvl_actual, // fresas
    "su": lvl_actual, // uvas
    "sw": 0, // Sandías
    "st": 0, // Rabano
    "sr": 7,  // Aspersores
    "mg": 17,  // MG
    "fg": 50   // Fertilizantes
};


const EMOJI_MAP = {
    "agua": "💧",
    "uv": "☀️", // Para lámparas UV / Velocidad
    "fertilizante": "💩"
};


document.addEventListener('DOMContentLoaded', async () => {
    // Agregar 'await' aquí
    await loadGameData(); 

    document.getElementById('btn-load-map').addEventListener('click', () => {
    const inputStr = document.getElementById('map-input').value;
    
    // 1. Validar solo el JSON
    try {
        farmMatrix = JSON.parse(inputStr);
    } catch (e) {
        console.error("JSON Inválido:", e);
        alert("Error de formato JSON en el mapa.");
        return; // Detener ejecución si el JSON está mal
    }
    
    // 2. Ejecutar las funciones fuera del try...catch
    // Esto obligará a la consola (F12) a mostrar el error real en rojo
    reconstruirGridDOM(farmMatrix);
    actualizarEstadisticas();
    renderVisuals();
    
    });
});



async function loadGameData() {
    try {
        const response = await fetch('data/data.json');
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        
        // Guardamos la respuesta en la variable global
        gameData = await response.json(); 
        
        // Ahora sí, construimos el diccionario
        buildLookupTable();
        
        // Generamos el resto
        renderSidebar();
        generateGrid(GRID_SIZE);

        

    } catch (error) {
        console.error("Error cargando o procesando el JSON:", error);
    }
}


function buildLookupTable() {
    itemLookup = {};
    const orientaciones = ['n', 'e', 's', 'w']; // n:0°, e:90°, s:180°, w:270°

    /**
     * Rota un array de coordenadas [fila, col] alrededor del punto [0,0]
     */
    const rotarCoordenadas = (coords, grados) => {
        if (!Array.isArray(coords)) return [];
        return coords.map(([r, c]) => {
            if (grados === 90)  return [c, -r];  // Derecha -> Abajo
            if (grados === 180) return [-r, -c]; // Derecha -> Izquierda
            if (grados === 270) return [-c, r];  // Derecha -> Arriba
            return [r, c]; // 0° (Norte)
        });
    };

    const procesarCategorias = (obj) => {
        if (Array.isArray(obj)) {
            obj.forEach(item => {
                if (!item.clave) return;

                if (item.rotable) {
                    orientaciones.forEach((ori, index) => {
                        let variante = JSON.parse(JSON.stringify(item));
                        const grados = index * 90;
                        variante.clave = `${item.clave}${ori}`;
                        variante.grados = grados;

                        // 1. CÁLCULO FÍSICO DE SOMBRAS (Cuerpo del objeto)
                        const [ancho, alto] = item.dimensiones || [1, 1];
                        let sombras = [];
                        for (let y = 0; y < alto; y++) {
                            for (let x = 0; x < ancho; x++) {
                                if (x === 0 && y === 0) continue; // La raíz no es sombra
                                
                                // Rotar la posición de la celda de sombra respecto a la raíz
                                let nx, ny;
                                if (grados === 0)   { nx = x; ny = y; }
                                if (grados === 90)  { nx = -y; ny = x; }
                                if (grados === 180) { nx = -x; ny = -y; }
                                if (grados === 270) { nx = y; ny = -x; }
                                sombras.push([ny, nx]); 
                            }
                        }
                        variante.offsetSombras = sombras;

                        // 2. PROCESAR EFECTOS Y ROTAR ALCANCE
                        if (variante.efectos) {
                            variante.efectos.forEach(efo => {
                                // Convertir nombre de área (ej: "cruz") a coordenadas reales
                                if (typeof efo.alcance === 'string') {
                                    const areaBase = gameData.areas_efecto[efo.alcance] || [];
                                    efo.alcance = JSON.parse(JSON.stringify(areaBase));
                                }
                                // Aplicar rotación matemática
                                efo.alcance = rotarCoordenadas(efo.alcance, grados);
                            });
                        }
                        itemLookup[variante.clave] = variante;
                    });
                } else {
                    // ELEMENTOS FIJOS (No rotables)
                    let fijo = JSON.parse(JSON.stringify(item));
                    fijo.clave = `${item.clave}x`;
                    
                    // Sombras fijas (crecen a la derecha/abajo)
                    let sombras = [];
                    const [ancho, alto] = item.dimensiones || [1, 1];
                    for (let y = 0; y < alto; y++) {
                        for (let x = 0; x < ancho; x++) {
                            if (x === 0 && y === 0) continue;
                            sombras.push([y, x]);
                        }
                    }
                    fijo.offsetSombras = sombras;

                    if (fijo.efectos) {
                        fijo.efectos.forEach(efo => {
                            if (typeof efo.alcance === 'string') {
                                const areaBase = gameData.areas_efecto[efo.alcance] || [];
                                efo.alcance = JSON.parse(JSON.stringify(areaBase));
                            }
                        });
                    }
                    itemLookup[fijo.clave] = fijo;
                }
            });
        } else if (typeof obj === 'object' && obj !== null) {
            Object.values(obj).forEach(val => procesarCategorias(val));
        }
    };

    if (gameData) {
        procesarCategorias(gameData);
        console.log("LookupTable Construida con Offsets Físicos:", itemLookup);
    }
}

function buildDataMapFromMatrix() {
    // Creamos una nueva matriz del mismo tamaño que farmMatrix
    farmDataMap = farmMatrix.map((row, rIndex) => {
        return row.map((clave, cIndex) => {
            const itemBase = itemLookup[clave];
            
            // Si la celda está vacía (0), devolvemos un objeto neutro
            if (!itemBase) return { clave: 0, vacia: true };

            // Retornamos un objeto con "memoria" de sus stats y efectos
            // Usamos estructuración profunda para no modificar el itemLookup original
            return {
                clave: clave,
                r: rIndex,
                c: cIndex,
                //nombre: itemBase.nombre,
                stats: JSON.parse(JSON.stringify(itemBase.stats)), // Copia profunda
                efectos: JSON.parse(JSON.stringify(itemBase.efectos || [])),
                modificadoresActivos: [] // Aquí guardaremos qué le afecta
            };
        });
    });

    console.log("Mapa de objetos lógicos generado para el motor de cálculo.");
}

function renderSidebar(){
    // Renderizar cada sección buscando el ID del HTML y la data del JSON
        renderItems(gameData.semillas.no_consumibles, 'container-seeds-nc');
        renderItems(gameData.semillas.consumibles, 'container-seeds-c');
        renderItems(gameData.modificadores.aspersores, 'container-mods-agua');
        renderItems(gameData.modificadores.luces_uv, 'container-mods-uv');
        renderItems(gameData.modificadores.fertilizantes, 'container-mods-fert');
        renderItems(gameData.treboles.tipos, 'container-clovers');
        renderItems(gameData.macetas.tipos, 'container-pots');

}

function renderItems(items, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = '';

    items.forEach(item => {
        const row = document.createElement('div');
        row.className = 'item-row';
        
        // Toma el valor de inventarioDebug, si no existe usa 0
        const valorInicial = inventarioDebug[item.clave] !== undefined ? inventarioDebug[item.clave] : 0;
        console.log (item.clave ,  valorInicial);

        row.innerHTML = `
            <div class="item-info">
                <img src="${item.img}" alt="${item.nombre}" class="item-icon">
                <span class="item-name">${item.nombre}</span>
            </div>
            <input type="number" 
                   class="item-qty" 
                   id="qty-${item.clave}" 
                   min="0" 
                   value="${valorInicial}" 
                   placeholder="Max">
        `;

        container.appendChild(row);
    });
}

function generateGrid(n) {
    const gridContainer = document.getElementById('farm-grid');
    if (!gridContainer) return;

    gridContainer.innerHTML = '';
    
    // Define dinámicamente las columnas y filas según N
    gridContainer.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
    gridContainer.style.gridTemplateRows = `repeat(${n}, 1fr)`;

    for (let row = 0; row < n; row++) {
        for (let col = 0; col < n; col++) {
            const cell = document.createElement('div');
            cell.className = 'grid-cell';
            
            cell.dataset.row = row;
            cell.dataset.col = col;

            // Crear y añadir el identificador visual
            const idSpan = document.createElement('span');
            idSpan.className = 'cell-id';
            idSpan.textContent = `${row},${col}`;
            cell.appendChild(idSpan);

            // currentTarget asegura que el clic se registre en la celda y no en el texto/imagen interna
            cell.addEventListener('click', (e) => handleCellClick(e.currentTarget));

            gridContainer.appendChild(cell);
        }
    }
}

function reconstruirGridDOM(matriz) {
    const filas = matriz.length;
    const columnas = matriz[0] ? matriz[0].length : 0;
    const gridContainer = document.getElementById('farm-grid');
    
    // Limpiar el grid actual
    gridContainer.innerHTML = '';
    
    // Ajustar las columnas y filas en CSS para que mantenga la proporción
    gridContainer.style.gridTemplateColumns = `repeat(${columnas}, 1fr)`;
    gridContainer.style.gridTemplateRows = `repeat(${filas}, 1fr)`;

    // Crear las nuevas celdas
    for (let r = 0; r < filas; r++) {
        for (let c = 0; c < columnas; c++) {
            const cell = document.createElement('div');
            cell.className = 'grid-cell';
            cell.dataset.row = r;
            cell.dataset.col = c;
            
            // Reconectar la inspección de celda
            cell.addEventListener('click', function() {
                handleCellClick(this);
            });
            
            gridContainer.appendChild(cell);
        }
    }
}

function handleCellClick(cell) {
    const r = parseInt(cell.dataset.row);
    const c = parseInt(cell.dataset.col);
    const clave = farmMatrix[r][c];

    //console.clear();
    console.log(`📍 INSPECCIÓN DE CELDA [${r}, ${c}]`);

    if (!clave || clave === "000") return console.log("Estado: Vacía");
    if (clave.endsWith('0')) return console.log(`Estado: Sombra del objeto ${clave.substring(0,2)}`);

    const item = itemLookup[clave];
    if (!item) return console.error("Clave no encontrada:", clave);

    // 1. Modificadores recibidos
    const tagsRecibidos = debugSnapshot[`${r},${c}`] || {};
    console.log("⚡ MODIFICADORES EN ESTA CELDA:");
    console.table(Object.keys(tagsRecibidos).length > 0 ? tagsRecibidos : { estado: "Ninguno" });

    // 2. Si es productora, desglosar la matemática
    if (item.stats && item.stats.rendimiento_base !== undefined) {
        const precio = item.stats.precio_venta;
        const base = item.stats.rendimiento_base;
        const costo = item.costo || 0;
        const consumible = item.consumible || false;
        const tiempoBaseHoras = item.stats.tiempo_base / 60;

        let multRendimiento = 1;
        let multVelocidad = 1;

        const uv = tagsRecibidos['uv'] || 0;
        const agua = tagsRecibidos['agua'] || 0;
        const fert = tagsRecibidos['fertilizante'] || 0;

        if (consumible) {
            if (uv > 0) multVelocidad *= (1 + uv);
            if (agua > 0) multVelocidad *= (1 + agua);
            if (fert > 0) multVelocidad *= (1 + fert);
        } else {
            if (agua > 0) multVelocidad *= (1 + agua);
            multRendimiento += (uv + fert);
        }

        const produccionNeta = base * multRendimiento;
        const ingresoBruto = produccionNeta * precio;
        const ingresoNeto = consumible ? (ingresoBruto - costo) : ingresoBruto;
        const deduccionCosto = consumible ? costo : 0;
        const tiempoBaseMinutos = item.stats.tiempo_base;
        
        let tiempoRealHoras = tiempoBaseHoras / multVelocidad;

        const bonoFresa = (item.id !== "s_fresa") ? (tagsRecibidos['bono_fresa'] || 0) : 0;
        if (bonoFresa > 0) {
            tiempoRealHoras = tiempoRealHoras / (1 + bonoFresa);
        }

        const uph = ingresoNeto / tiempoRealHoras;

        console.log("\n🧮 DESGLOSE MATEMÁTICO:");
        console.log(`1. Tipo: ${consumible ? "Consumible (Se resta costo de semilla)" : "Fijo (No se resta costo)"}`);
        console.log(`2. Frutos generados: ${base} (base) * ${multRendimiento.toFixed(2)} (multiplicador) = ${produccionNeta.toFixed(2)}`);
        console.log(`3. Ingreso Bruto: ${produccionNeta.toFixed(2)} frutos * $${precio} = $${ingresoBruto.toFixed(2)}`);
        console.log(`4. Ingreso Neto: $${ingresoBruto.toFixed(2)} - $${deduccionCosto} (costo semilla) = $${ingresoNeto.toFixed(2)}`);
        console.log(`5. Tiempo Original: ${tiempoBaseHoras.toFixed(2)} hrs (${tiempoBaseMinutos} min)`);
        console.log(`6. Multiplicador estático (Agua/UV/Fert): ${(multVelocidad * 100).toFixed(0)}% (${multVelocidad.toFixed(2)}x)`);
        
        if (bonoFresa > 0) {
            console.log(`7. Acelerador dinámico (Fresa): +${(bonoFresa * 100).toFixed(2)}% de progreso/hr`);
        } else {
            console.log(`7. Acelerador dinámico (Fresa): 0%`);
        }
        
        console.log(`8. Tiempo Real de Cosecha: ${tiempoRealHoras.toFixed(3)} hrs`);
        console.log(`9. RESULTADO UPH: $${ingresoNeto.toFixed(2)} / ${tiempoRealHoras.toFixed(3)} hrs = $${uph.toFixed(2)} / hora`);
        
    } else if (item.stats && item.stats.duracion) {
        const costo = item.costo || 0;
        const duracionHoras = item.stats.duracion / 60;
        const gastoPorHora = costo / duracionHoras;

        console.log("💰 Lógica de Modificador (Gasto):");
        console.log(`Costo total: $${costo}`);
        console.log(`Duración: ${item.stats.duracion} min (${duracionHoras} hrs)`);
        console.log(`Gasto amortizado: -$${gastoPorHora.toFixed(2)}/h`);
    }
}



function parseAndLoadMap() {
    const inputStr = document.getElementById('map-input').value;
    
    try {
        const matrix = JSON.parse(inputStr);
        
        if (!Array.isArray(matrix) || !Array.isArray(matrix[0])) {
            alert("El formato debe ser una matriz JSON (Array de Arrays).");
            return;
        }

        farmMatrix = matrix;
        
        const newSize = matrix.length;
        // Ajusta el grid visual al tamaño de la matriz cargada
        generateGrid(newSize); 

        buildDataMapFromMatrix();

        // Imprime la matriz en la consola del navegador
        console.table(farmMatrix);

        renderVisuals();

        actualizarEstadisticas();

    } catch (e) {
        alert("Error de sintaxis en el código del mapa.");
        console.error(e);
    }
}

function obtenerInventarioDinamico() {
    const inventario = {};
    const inputs = document.querySelectorAll('.item-qty');

    inputs.forEach(input => {
        const cantidad = parseInt(input.value) || 0;
        if (cantidad > 0) {
            const claveBase = input.id.replace('qty-', '');
            let claveReal = claveBase + "x";
            
            if (!itemLookup[claveReal]) claveReal = claveBase + "n";

            if (itemLookup[claveReal]) {
                inventario[claveReal] = cantidad;
            }
        }
    });

    return inventario;
}

/**
 * Renderiza el estado actual del mapa, gestionando:
 * 1. Validación de colisiones.
 * 2. Cálculo de influencias (emojis).
 * 3. Dibujo de objetos raíz e ignorado de sombras.
 */
function renderVisuals() {
    // 1. Ejecutar Validación de Integridad
    const validation = MapValidator.validate(farmMatrix);

    // 2. Pintado en el Grid del DOM
    farmMatrix.forEach((row, rIndex) => {
        row.forEach((itemClave, cIndex) => {
            const cellDiv = document.querySelector(`.grid-cell[data-row='${rIndex}'][data-col='${cIndex}']`);
            if (!cellDiv) return;

            // Limpieza de la celda
            const coordSpan = cellDiv.querySelector('.cell-id');
            cellDiv.innerHTML = '';
            if (coordSpan) cellDiv.appendChild(coordSpan);
            
            cellDiv.classList.remove('cell-occupied', 'collision-error');
            cellDiv.style.backgroundColor = "";

            // A. Capa de Emojis (Indicadores de Efecto leídos del Motor)
            const tags = debugSnapshot[`${rIndex},${cIndex}`];
            if (tags && Object.keys(tags).length > 0) {
                const indicatorCont = document.createElement('div');
                indicatorCont.className = 'cell-indicators';
                
                // Usamos Set para evitar emojis duplicados si dos aspersores le dan agua
                const emojisMostrados = new Set(); 
                
                for (const tag in tags) {
                    if (EMOJI_MAP[tag] && !emojisMostrados.has(EMOJI_MAP[tag])) {
                        const span = document.createElement('span');
                        span.className = 'indicator';
                        span.textContent = EMOJI_MAP[tag];
                        indicatorCont.appendChild(span);
                        emojisMostrados.add(EMOJI_MAP[tag]);
                    }
                }
                if (indicatorCont.hasChildNodes()) {
                    cellDiv.appendChild(indicatorCont);
                }
            }
            // C. Capa de Acumulación (Top-Right)
            const esFresa = itemClave !== "000" && itemLookup[itemClave] && itemLookup[itemClave].id === "s_fresa";
            
            if (tags?.fresas_count > 0 && !esFresa) {
                const badge = document.createElement('div');
                badge.className = 'stack-badge';
                badge.textContent = `🍓x${tags['fresas_count']}`;
                cellDiv.appendChild(badge);
            }

            // B. Capa de Objeto (Raíz vs Sombra)
            if (itemClave !== "000") {
                if (itemClave.endsWith('0')) {
                    // Es una sombra: solo marcamos visualmente que está ocupada
                    cellDiv.classList.add('cell-occupied');
                } else {
                    // Es un objeto raíz: buscamos imagen en el diccionario
                    const item = itemLookup[itemClave];
                    if (item) {
                        const img = document.createElement('img');
                        img.src = item.img;
                        img.alt = item.nombre;
                        
                        // Si el mapa global tiene errores, aplicamos feedback visual
                        if (!validation.isValid) {
                            img.style.filter = "grayscale(100%) opacity(0.6)";
                        }
                        
                        cellDiv.appendChild(img);
                    } else {
                        // Error real: la clave no existe y no es sombra
                        cellDiv.style.backgroundColor = "rgba(255, 0, 0, 0.4)";
                        console.error(`Clave no encontrada en diccionario: ${itemClave}`);
                    }
                }
            }
        });
    });

    // Mostrar resumen de errores si existen
    if (!validation.isValid) {
        console.warn("Conflictos en el mapa:", validation.errors);
    }
}

const MapValidator = {
    validate(matrix) {
        let errors = [];
        const rows = matrix.length;
        const cols = matrix[0].length;
        
        // Celdas que han sido "reclamadas" por un objeto raíz
        let claimedByRoot = new Set(); 
        // Celdas que contienen una sombra ('..0')
        let shadowCells = new Set();

        // 1. Primer paso: Mapear todas las raíces y sus sombras esperadas
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const clave = matrix[r][c];
                if (!clave || clave === "000") continue;

                const coord = `${r},${c}`;

                // Si es una sombra, la registramos para verificarla después
                if (clave.endsWith('0')) {
                    shadowCells.add(coord);
                    continue;
                }

                // Es un Objeto Raíz
                const item = itemLookup[clave];
                if (!item) {
                    errors.push(`Clave desconocida en [${r},${c}]: ${clave}`);
                    continue;
                }

                // Verificar si la celda raíz ya fue reclamada por otro objeto
                if (claimedByRoot.has(coord)) {
                    errors.push(`Colisión: ${clave} en [${r},${c}] intenta ocupar un espacio ya usado.`);
                }
                claimedByRoot.add(coord);

                // Validar que sus sombras existan en la posición correcta
                if (item.offsetSombras) {
                    item.offsetSombras.forEach(([dr, dc]) => {
                        const targetR = r + dr;
                        const targetC = c + dc;
                        const targetCoord = `${targetR},${targetC}`;

                        if (targetR >= 0 && targetR < rows && targetC >= 0 && targetC < cols) {
                            const expectedShadow = item.clave.substring(0, 2) + "0";
                            const actualValue = matrix[targetR][targetC];

                            if (actualValue !== expectedShadow) {
                                errors.push(`Error estructural: El objeto ${clave} en [${r},${c}] requiere una sombra ${expectedShadow} en [${targetR},${targetC}]. Encontrado: ${actualValue}`);
                            }
                            
                            if (claimedByRoot.has(targetCoord)) {
                                errors.push(`Colisión: La sombra de ${clave} en [${targetR},${targetC}] choca con otro objeto.`);
                            }
                            claimedByRoot.add(targetCoord);
                        } else {
                            errors.push(`Fuera de límites: El objeto ${clave} en [${r},${c}] se sale del mapa.`);
                        }
                    });
                }
            }
        }

        // 2. Segundo paso: Verificar sombras huérfanas
        // (Sombras que existen en el mapa pero no fueron reclamadas por ninguna raíz)
        shadowCells.forEach(coord => {
            if (!claimedByRoot.has(coord)) {
                errors.push(`Sombra huérfana en [${coord.split(',').join(':')}]: No pertenece a ningún objeto raíz.`);
            }
        });

        return {
            isValid: errors.length === 0,
            errors: errors
        };
    }
};




function placeObject(matrix, r, c, claveRaiz) {
    const item = itemLookup[claveRaiz];
    const [ancho, alto] = item.dimensiones || [1, 1];
    
    // 1. Escribir Raíz
    matrix[r][c] = claveRaiz;
    
    // 2. Escribir Sombras
    const shadowID = claveRaiz.substring(0, 2) + "0";
    for (let i = 0; i < alto; i++) {
        for (let j = 0; j < ancho; j++) {
            if (i === 0 && j === 0) continue;
            matrix[r + i][c + j] = shadowID;
        }
    }
}











function calculateFitnessV1(matrix) {
    let utilidadTotalPorHora = 0;
    const tagsEnCelda = {}; 

    // FASE 1: Registrar proyectores
    matrix.forEach((row, r) => {
        row.forEach((clave, c) => {
            if (!clave || clave === "000" || clave.endsWith('0')) return;
            const item = itemLookup[clave];
            
            if (item && item.efectos) {
                item.efectos.forEach(efo => {
                    if (efo.tag === "bono_fresa") return;
                    if (efo.alcance) {
                        efo.alcance.forEach(([dr, dc]) => {
                            const tr = r + dr, tc = c + dc;
                            if (tr >= 0 && tr < matrix.length && tc >= 0 && tc < row.length) {
                                const key = `${tr},${tc}`;
                                if (!tagsEnCelda[key]) tagsEnCelda[key] = {};
                                //tagsEnCelda[key][efo.tag] = parseFloat(efo.potencia);
                                //tagsEnCelda[key][efo.tag] = (tagsEnCelda[key][efo.tag] || 0) + parseFloat(efo.potencia);
                                tagsEnCelda[key][efo.tag] = Math.max((tagsEnCelda[key][efo.tag] || 0), parseFloat(efo.potencia));
                            }
                        });
                    }
                });
            }
        });
    });

    // FASE 1.5: Registrar proyectores dinámicos (Fresa)
    matrix.forEach((row, r) => {
        row.forEach((clave, c) => {
            if (!clave || clave === "000" || clave.endsWith('0')) return;
            const item = itemLookup[clave];
            
            if (item && item.id === "s_fresa") {
                const tags = tagsEnCelda[`${r},${c}`] || {};
                const agua = tags['agua'] || 0;
                const tiempoBaseHoras = item.stats.tiempo_base / 60;
                
                // La fresa solo acelera su tiempo con agua
                const tiempoRealHorasFresa = tiempoBaseHoras / (1 + agua);
                
                // Calcula cuánto progreso aporta por hora a sus vecinos
                const aporteProgreso = (item.efectos[0].potencia / 60) / tiempoRealHorasFresa;

                item.efectos[0].alcance.forEach(([dr, dc]) => {
                    const tr = r + dr, tc = c + dc;
                    if (tr >= 0 && tr < matrix.length && tc >= 0 && tc < row.length) {
                        const key = `${tr},${tc}`;
                        if (!tagsEnCelda[key]) tagsEnCelda[key] = {};
                        tagsEnCelda[key]['bono_fresa'] = (tagsEnCelda[key]['bono_fresa'] || 0) + aporteProgreso;
                        tagsEnCelda[key]['fresas_count'] = (tagsEnCelda[key]['fresas_count'] || 0) + 1;
                    }
                });
            }
        });
    });

    debugSnapshot = tagsEnCelda;

    // FASE 2: Calcular UPH
    matrix.forEach((row, r) => {
        row.forEach((clave, c) => {
            if (!clave || clave === "000" || clave.endsWith('0')) return;
            const item = itemLookup[clave];
            if (!item) return;

            if (item.stats && item.stats.rendimiento_base !== undefined) {
                const precio = item.stats.precio_venta || 1;
                const base = item.stats.rendimiento_base;
                const consumible = item.consumible || false;
                const costoSemilla = item.costo || 0;
                
                const tiempoBaseHoras = item.stats.tiempo_base / 60;

                let multRendimiento = 1;
                let multVelocidad = 1;

                const tags = tagsEnCelda[`${r},${c}`] || {};
                if (tags) {
                    const uv = tags['uv'] || 0;
                    const agua = tags['agua'] || 0;
                    const fert = tags['fertilizante'] || 0;

                    if (consumible) {
                        if (uv > 0) multVelocidad *= (1 + uv);
                        if (agua > 0) multVelocidad *= (1 + agua);
                        if (fert > 0) multVelocidad *= (1 + fert);
                    } else {
                        if (agua > 0) multVelocidad *= (1 + agua);
                        multRendimiento += (uv + fert);
                    }
                }
                
                let tiempoRealHoras = tiempoBaseHoras / multVelocidad;

                // Aplicar aceleración de la fresa (si no es una fresa)
                const bonoFresa = (item.id !== "s_fresa") ? (tags['bono_fresa'] || 0) : 0;
                if (bonoFresa > 0) {
                    tiempoRealHoras = tiempoRealHoras / (1 + bonoFresa);
                }


                const produccionNeta = base * multRendimiento;
                const ingresoBruto = produccionNeta * precio;
                const ingresoNeto = consumible ? (ingresoBruto - costoSemilla) : ingresoBruto;
                
                utilidadTotalPorHora += (ingresoNeto / tiempoRealHoras);

            } else if (item.costo && item.stats && item.stats.duracion) {
                const duracionHoras = item.stats.duracion / 60;
                // Si duracion es 0, evitamos el NaN
                if (duracionHoras > 0) {
                    utilidadTotalPorHora -= (item.costo / duracionHoras);
                }
            }
        });
    });

    return utilidadTotalPorHora;
}



function actualizarEstadisticas() {
    // 1. Calcular el fitness actual
    const utilidadBase = calculateFitnessV1(farmMatrix);

    let conteo = {
        plantas: 0,
        flores: 0, // Si en el futuro tienes flores
        uv: 0,
        agua: 0,
        fert: 0
    };

    // 2. Mostrar en consola para depuración rápida
    //console.log(`[Fitness V1] Utilidad Base calculada: $${utilidadBase}`);

    farmMatrix.forEach(row => {
        row.forEach(clave => {
            if (!clave || clave === "000" || clave.endsWith('0')) return;
            const item = itemLookup[clave];
            if (!item) return;

            // Corrección: Leer desde item.stats
            if (item.stats && item.stats.rendimiento_base !== undefined) {
                conteo.plantas++;
            } else if (item.efectos && item.efectos.length > 0) {
                // Corrección: Lectura segura del tag
                const primerTag = item.efectos[0].tag || "";
                
                if (primerTag === 'uv') conteo.uv++;
                if (primerTag === 'agua') conteo.agua++;
                if (primerTag.includes('fertilizante')) conteo.fert++;
            }
        });
    });

    // 3. Actualizar el DOM
    const setValue = (id, valor) => {
        const el = document.getElementById(id);
        if (el) el.textContent = valor;
    };

    setValue('stat-uph', `$${utilidadBase.toFixed(2)}`);
    setValue('stat-total', `---`);
    setValue('stat-plantas', conteo.plantas);
    setValue('stat-uv', conteo.uv);
    setValue('stat-agua', conteo.agua);
    setValue('stat-fert', conteo.fert);
    setValue('stat-mods', conteo.uv + conteo.agua + conteo.fert);
    
    // Dejo en 0 los campos que aún no hemos definido su lógica (UPH, SR, etc.)
}





function generarSnapshotEfectos(matrix) {
    debugSnapshot = {};
    matrix.forEach((row, r) => {
        row.forEach((clave, c) => {
            if (!clave || clave === "000" || clave.endsWith('0')) return;
            const item = itemLookup[clave];
            if (!item || !item.efectos) return;

            item.efectos.forEach(efo => {
                if (!efo.alcance) return;
                efo.alcance.forEach(([dr, dc]) => {
                    const tr = r + dr, tc = c + dc;
                    if (tr >= 0 && tr < matrix.length && tc >= 0 && tc < row.length) {
                        const key = `${tr},${tc}`;
                        if (!debugSnapshot[key]) debugSnapshot[key] = {};
                        
                        // Acumular la potencia del tag en esa celda
                        debugSnapshot[key][efo.tag] = (debugSnapshot[key][efo.tag] || 0) + efo.potencia;
                    }
                });
            });
        });
    });
}


document.getElementById('btn-generar').addEventListener('click', () => {

    const inventarioDinamico = obtenerInventarioDinamico();

    // Generar mapa (asegúrate de que 10, 10 coincida con el tamaño de renderVisuals)
    farmMatrix = generarMapaAleatorio(10, 10, inventarioDinamico);

    renderVisuals();
    actualizarEstadisticas();
});


document.getElementById('btn-generar-ga').addEventListener('click', async () => {
    const btn = document.getElementById('btn-generar');
    const btnGa = document.getElementById('btn-generar-ga');
    const container = document.getElementById('ga-progress-container');
    const genText = document.getElementById('ga-gen');
    const totalText = document.getElementById('ga-total');
    const uphText = document.getElementById('ga-uph');
    const bar = document.getElementById('ga-bar');
    const msgCont = document.getElementById('ga-message');

    const inventarioDinamico = obtenerInventarioDinamico();
    const ga = new AlgoritmoGenetico(10, 10, inventarioDinamico, {
        tasaMutacion: 0.15
    });

    btn.disabled = true;
    btnGa.disabled = true;
    container.style.display = 'block';
    totalText.textContent = ga.generaciones;
    msgCont.textContent = ""; 

    // Destruir gráfica anterior si existe
    if (evolutionChart) evolutionChart.destroy();
    
    const ctx = document.getElementById('evolutionChart').getContext('2d');
    evolutionChart = new Chart(ctx, {
        type: 'line',
        data: { labels: [], datasets: [{ label: 'Mejor UPH', data: [], borderColor: '#4CAF50', tension: 0.1, pointRadius: 0 }] },
        options: { animation: false, responsive: true } 
    });

    const resultado = await ga.ejecutarAsync((gen, total, mejor, historial, tasaMutacion, modsUsados) => {
        genText.textContent = gen;
        uphText.textContent = mejor.fitness.toFixed(2);
        bar.value = (gen / total) * 100;

        // Actualizar gráfica cada 50 generaciones por rendimiento
        if (gen % 50 === 0) {
            evolutionChart.data.labels = Array.from({length: historial.length}, (_, i) => i + 1);
            evolutionChart.data.datasets[0].data = historial;
            evolutionChart.update();
            console.log(`[Gen ${gen}] UPH: ${mejor.fitness.toFixed(2)} | Mutación: ${(tasaMutacion * 100).toFixed(0)}% | Fertilizantes usados: ${modsUsados}`);
        }

        farmMatrix = mejor.mapa;
        reconstruirGridDOM(farmMatrix);
        actualizarEstadisticas();
        renderVisuals();
    });

    // Actualización final
    evolutionChart.data.labels = Array.from({length: resultado.historialUPH.length}, (_, i) => i + 1);
    evolutionChart.data.datasets[0].data = resultado.historialUPH;
    evolutionChart.update();

    if (resultado.motivoDetencion !== "Completo") {
        msgCont.textContent = resultado.motivoDetencion;
    }

    btn.disabled = false;
    btnGa.disabled = false;

    if (resultado && resultado.mejorGlobal) {
    const mapaFinal = resultado.mejorGlobal.mapa;
    
    // Convertimos la matriz a un formato limpio para el textarea
    // Usamos JSON.stringify con espacio '2' para que sea legible (pretty print)
    const mapaJSON = JSON.stringify(mapaFinal, null, 2);
    
    // Lo colocamos en el textarea
    const textArea = document.getElementById("map-input");
    if (textArea) {
        textArea.value = mapaJSON;
    }
}
});













