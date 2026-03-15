// Ejemplo de inventario disponible
const inventarioDisponible = {
    "swx": 50, // Sandías
    "srx": 5,  // Aspersores
    "fgx": 10  // Fertilizantes
};

function generarMapaAleatorio(filas, columnas, inventario) {
    let mapa = Array(filas).fill().map(() => Array(columnas).fill("000"));
    let itemsAColocar = [];

    // 1. Convertir el inventario en una lista plana
    // Ej: {"swx": 2, "srx": 1} -> ["swx", "swx", "srx"]
    for (const [clave, cantidad] of Object.entries(inventario)) {
        for (let i = 0; i < cantidad; i++) {
            itemsAColocar.push(clave);
        }
    }

    // 2. Mezclar el orden de los objetos para mayor aleatoriedad
    itemsAColocar.sort(() => Math.random() - 0.5);

    // 3. Posicionar cada objeto en coordenadas aleatorias
    for (const clave of itemsAColocar) {
        const item = itemLookup[clave];
        if (!item) continue;

        const ancho = item.dimensiones ? item.dimensiones[0] : 1;
        const alto = item.dimensiones ? item.dimensiones[1] : 1;

        let colocado = false;
        let intentos = 0;
        const maxIntentos = 50; // Evita bucles infinitos si el mapa se llena

        while (!colocado && intentos < maxIntentos) {
            // Generar coordenada aleatoria que no se salga de los límites
            const r = Math.floor(Math.random() * (filas - alto + 1));
            const c = Math.floor(Math.random() * (columnas - ancho + 1));

            // Verificar si el espacio y las sombras están libres
            let espacioLibre = true;
            for (let i = 0; i < alto; i++) {
                for (let j = 0; j < ancho; j++) {
                    if (mapa[r + i][c + j] !== "000") {
                        espacioLibre = false;
                        break;
                    }
                }
                if (!espacioLibre) break;
            }

            // Colocar objeto
            if (espacioLibre) {
                for (let i = 0; i < alto; i++) {
                    for (let j = 0; j < ancho; j++) {
                        if (i === 0 && j === 0) {
                            mapa[r + i][c + j] = clave; // Raíz
                        } else {
                            mapa[r + i][c + j] = clave.substring(0, 2) + "0"; // Sombra
                        }
                    }
                }
                colocado = true;
            }
            intentos++;
        }
    }
    
    return mapa;
}

function repararMapa(mapa, inventarioMaximo) {
    const filas = mapa.length;
    const columnas = mapa[0].length;
    let conteoUso = {};

    // BARRIDO 1: Reparar colisiones y dimensiones
    for (let r = 0; r < filas; r++) {
        for (let c = 0; c < columnas; c++) {
            const clave = mapa[r][c];
            
            // Ignorar vacíos y sombras puras en este escaneo inicial
            if (!clave || clave === "000" || clave.endsWith('0')) continue;

            const item = itemLookup[clave];
            if (!item) {
                mapa[r][c] = "000"; // Clave inválida, limpiar
                continue;
            }

            const ancho = item.dimensiones ? item.dimensiones[0] : 1;
            const alto = item.dimensiones ? item.dimensiones[1] : 1;

            let colision = false;

            // Verificar si se sale de los límites
            if (r + alto > filas || c + ancho > columnas) {
                colision = true;
            } else {
                // Verificar que sus sombras correspondientes estén intactas
                for (let i = 0; i < alto; i++) {
                    for (let j = 0; j < ancho; j++) {
                        if (i === 0 && j === 0) continue; // Es la raíz
                        
                        const celdaEsperada = mapa[r + i][c + j];
                        if (celdaEsperada !== clave + "0") {
                            colision = true; // Alguien sobreescribió la sombra
                        }
                    }
                }
            }

            if (colision) {
                // Borrar la raíz. Las sombras huérfanas se limpiarán después
                mapa[r][c] = "000"; 
            } else {
                // Registrar para el inventario
                conteoUso[clave] = (conteoUso[clave] || 0) + 1;
            }
        }
    }

    // BARRIDO 2: Limpiar sombras huérfanas y aplicar límites de inventario
    for (let r = 0; r < filas; r++) {
        for (let c = 0; c < columnas; c++) {
            const celda = mapa[r][c];

            if (celda.endsWith('0') && celda !== "000") {
                const claveRaiz = celda.replace(/0+$/, ''); // Quitar los ceros finales
                
                // Si la celda es una sombra, buscar hacia arriba/izquierda su raíz
                // En una implementación rápida, si la raíz fue borrada en el paso 1, borramos la sombra
                // (Para mayor precisión se debe mapear exactamente dónde está su raíz).
                // Por ahora, asumimos que el barrido 1 ya dejó solo raíces válidas.
            }

            // Exceso de inventario
            if (celda !== "000" && !celda.endsWith('0')) {
                const limite = inventarioMaximo[celda] || 0;
                
                // Si superamos el límite, eliminamos este objeto y sus sombras
                if (conteoUso[celda] > limite) {
                    const item = itemLookup[celda];
                    const ancho = item.dimensiones ? item.dimensiones[0] : 1;
                    const alto = item.dimensiones ? item.dimensiones[1] : 1;

                    for (let i = 0; i < alto; i++) {
                        for (let j = 0; j < ancho; j++) {
                            if (r + i < filas && c + j < columnas) {
                                mapa[r + i][c + j] = "000";
                            }
                        }
                    }
                    conteoUso[celda]--;
                }
            }
        }
    }

    // Un último escaneo rápido para quitar cualquier sombra huérfana que haya quedado
    for (let r = 0; r < filas; r++) {
        for (let c = 0; c < columnas; c++) {
            if (mapa[r][c].endsWith('0') && mapa[r][c] !== "000") {
                 // Si no logramos validar la raíz (lógica compleja de buscar la cabeza), 
                 // una limpieza profunda puede requerirse aquí.
                 // (Se puede omitir si el AG respeta los cruces de bloques completos).
            }
        }
    }

    return mapa;
}


class AlgoritmoGenetico {
    //constructor(filas, columnas, inventario, config = {}) {
    //    this.filas = filas;
    //    this.columnas = columnas;
    //    this.inventario = inventario;
    //    this.tamanoPoblacion = config.tamanoPoblacion || 50;
    //    this.generaciones = config.generaciones || 100;
    //    this.tasaMutacion = config.tasaMutacion || 0.1;
    //    this.elitismo = config.elitismo || 0.1; // 10% de los mejores pasan directo
    //    this.poblacion = [];
    //    this.limiteEstancamiento = config.limiteEstancamiento || 100;
    //}

    constructor(filas, columnas, inventario, config = {}) {
        this.filas = filas;
        this.columnas = columnas;
        this.inventario = { ...inventario };
        this.agruparCentro = true;

        let totalItems = 0;
        const totalCeldas = filas * columnas;

        for (const cant of Object.values(this.inventario)) {
            totalItems += cant;
        }

        const factorComplejidad = Math.min(totalItems / totalCeldas, 10); 

        this.tamanoPoblacion = config.tamanoPoblacion || Math.floor(150 + (200 * factorComplejidad)); 
        this.generaciones = config.generaciones || Math.floor(300 + (300 * factorComplejidad));
        this.limiteEstancamiento = config.limiteEstancamiento || Math.floor(50 + (200 * factorComplejidad));
        
        this.tasaMutacion = config.tasaMutacion || 0.10;
        this.elitismo = config.elitismo || 0.20;
        this.poblacion = [];
    }

    obtenerCeldasLibresOrdenadas(mapa) {
        let libres = [];
        for (let r = 0; r < this.filas; r++) {
            for (let c = 0; c < this.columnas; c++) {
                if (mapa[r][c] === "000") libres.push({ r, c });
            }
        }

        if (this.agruparCentro) {
            const centroR = this.filas / 2;
            const centroC = this.columnas / 2;
            const dispersion = 6; // Ajusta este valor (4 a 8 es ideal)

            libres.sort((a, b) => {
                const distA = Math.abs(a.r - centroR) + Math.abs(a.c - centroC);
                const distB = Math.abs(b.r - centroR) + Math.abs(b.c - centroC);
                
                // Mayor dispersión = menos cohesión estricta
                return (distA - distB) + (Math.random() * dispersion - (dispersion / 2));
            });
        } else {
            libres.sort(() => Math.random() - 0.5);
        }

        return libres;
    }

    inicializar() {
        this.poblacion = [];
        let invPlantas = [];
        let invModsConCosto = [];
        let invModsSinCosto = [];
        let totalPlantas = 0;

        // 1. Clasificar el inventario
        for (const [clave, cant] of Object.entries(this.inventario)) {
            if (clave === "000") continue;
            let item = itemLookup[clave];
            if (!item) continue;

            if (item.reacciones !== undefined) {
                // Es una semilla/planta
                for (let i = 0; i < cant; i++) invPlantas.push(clave);
                totalPlantas += cant;
            } else if ((item.stats && item.stats.consumo > 0) || item.costo > 0) {
                // Es un modificador que cuesta (Fertilizantes)
                for (let i = 0; i < cant; i++) invModsConCosto.push(clave);
            } else {
                // Es un modificador gratuito (Aspersores, UV, Tréboles)
                for (let i = 0; i < cant; i++) invModsSinCosto.push(clave);
            }
        }

        // 2. Tope Lógico solo para mods con costo
        const maxModsPermitidos = Math.min(invModsConCosto.length, totalPlantas * 8);
        const tamanoSuperPoblacion = this.tamanoPoblacion * 10; 

        console.log(`🌱 Gen 0 | Plantas: ${totalPlantas} | Mods Costo: ${invModsConCosto.length} (Tope: ${maxModsPermitidos}) | Mods Gratis: ${invModsSinCosto.length}`);

        let poblacionTemporal = [];

        // 3. Generación Masiva
        for (let i = 0; i < tamanoSuperPoblacion; i++) {
            let mapa = Array.from({ length: this.filas }, () => Array(this.columnas).fill("000"));
            
            // Incluir siempre plantas y mods gratuitos
            let bolsa = [...invPlantas, ...invModsSinCosto]; 

            // Asignación aleatoria sesgada SOLO para mods con costo
            let cantidadModsAsignar = Math.floor(Math.pow(Math.random(), 2) * (maxModsPermitidos + 1));
            let modsMezclados = [...invModsConCosto].sort(() => Math.random() - 0.5);
            bolsa = bolsa.concat(modsMezclados.slice(0, cantidadModsAsignar));

            bolsa.sort(() => Math.random() - 0.5);

            let celdasLibres = this.obtenerCeldasLibresOrdenadas(mapa);
            
            for (let pos of celdasLibres) {
                if (bolsa.length === 0) break;
                if (mapa[pos.r][pos.c] !== "000") continue;

                for (let j = 0; j < bolsa.length; j++) {
                    let claveInv = bolsa[j];
                    let item = itemLookup[claveInv];
                    if (!item) continue;

                    let orientacion = 'x';
                    if (item.rotable) {
                        const direcciones = ['n', 'e', 's', 'w'];
                        orientacion = direcciones[Math.floor(Math.random() * direcciones.length)];
                    }
                    
                    let claveUsar = claveInv.slice(0, -1) + orientacion;
                    let itemUsar = itemLookup[claveUsar] || item;
                    if (!itemUsar) continue;

                    const alto = itemUsar.dimensiones ? itemUsar.dimensiones[1] : 1;
                    const ancho = itemUsar.dimensiones ? itemUsar.dimensiones[0] : 1;

                    if (pos.r + alto <= this.filas && pos.c + ancho <= this.columnas) {
                        let espacioLibre = true;
                        for (let dr = 0; dr < alto; dr++) {
                            for (let dc = 0; dc < ancho; dc++) {
                                if (mapa[pos.r + dr][pos.c + dc] !== "000") espacioLibre = false;
                            }
                        }

                        if (espacioLibre) {
                            for (let dr = 0; dr < alto; dr++) {
                                for (let dc = 0; dc < ancho; dc++) {
                                    mapa[pos.r + dr][pos.c + dc] = (dr === 0 && dc === 0) ? claveUsar : claveUsar.substring(0, 2) + "0";
                                }
                            }
                            bolsa.splice(j, 1);
                            break;
                        }
                    }
                }
            }
            
            poblacionTemporal.push(mapa);
        }

        // 4. Deduplicación
        let mapasUnicos = new Set();
        this.poblacion = [];

        for (let mapa of poblacionTemporal) {
            let hash = mapa.flat().join(',');
            if (!mapasUnicos.has(hash)) {
                mapasUnicos.add(hash);
                this.poblacion.push(mapa);
            }
        }

        if (this.poblacion.length > tamanoSuperPoblacion) {
            this.poblacion = this.poblacion.slice(0, tamanoSuperPoblacion);
        }
        console.log(`🧹 Filtro Gen 0 completado. Super Población Única: ${this.poblacion.length} (de ${tamanoSuperPoblacion} generados).`);
    }

    evaluar() {
        // Retorna la población ordenada por mejor UPH
        return this.poblacion.map(mapa => {
            return {
                mapa: mapa,
                fitness: calculateFitnessV1(mapa)
            };
        }).sort((a, b) => b.fitness - a.fitness);
    }

    cruzar(padreA, padreB) {
        let hijo = Array.from({ length: this.filas }, () => Array(this.columnas).fill("000"));
        let inventarioPendiente = { ...this.inventario };

        const corteVertical = Math.random() > 0.5;
        const lineaCorte = corteVertical
            ? Math.floor(Math.random() * (this.columnas - 2)) + 1
            : Math.floor(Math.random() * (this.filas - 2)) + 1;

        const intentarHeredar = (mapaPadre, r, c, clave, esLadoA) => {
            let baseKey = clave.substring(0, clave.length - 1);
            let invKey = inventarioPendiente[baseKey + 'x'] !== undefined ? baseKey + 'x' :
                        (inventarioPendiente[baseKey + 'n'] !== undefined ? baseKey + 'n' : null);

            if (!invKey || inventarioPendiente[invKey] <= 0) return;

            let item = itemLookup[clave];
            if (!item) return;

            const alto = item.dimensiones ? item.dimensiones[1] : 1;
            const ancho = item.dimensiones ? item.dimensiones[0] : 1;

            if (corteVertical) {
                if (esLadoA && c + ancho - 1 >= lineaCorte) return; 
                if (!esLadoA && c < lineaCorte) return;             
            } else {
                if (esLadoA && r + alto - 1 >= lineaCorte) return;  
                if (!esLadoA && r < lineaCorte) return;             
            }

            let libre = true;
            for (let i = 0; i < alto; i++) {
                for (let j = 0; j < ancho; j++) {
                    if (hijo[r + i][c + j] !== "000") libre = false;
                }
            }

            if (libre) {
                for (let i = 0; i < alto; i++) {
                    for (let j = 0; j < ancho; j++) {
                        hijo[r + i][c + j] = (i === 0 && j === 0) ? clave : clave.substring(0, 2) + "0";
                    }
                }
                inventarioPendiente[invKey]--;
            }
        };

        // 1. Heredar ADN
        for (let r = 0; r < this.filas; r++) {
            for (let c = 0; c < this.columnas; c++) {
                let clave = padreA[r][c];
                if (clave !== "000" && !clave.endsWith('0')) intentarHeredar(padreA, r, c, clave, true);
            }
        }

        for (let r = 0; r < this.filas; r++) {
            for (let c = 0; c < this.columnas; c++) {
                let clave = padreB[r][c];
                if (clave !== "000" && !clave.endsWith('0')) intentarHeredar(padreB, r, c, clave, false);
            }
        }

        // 2. Rellenar SOLO objetos obligatorios perdidos en el corte (Plantas y Mods sin costo)
        let bolsaObligatoria = [];
        for (const [clave, cant] of Object.entries(inventarioPendiente)) {
            if (cant > 0 && clave !== "000") {
                let item = itemLookup[clave];
                if (!item) continue;
                
                let esObligatorio = item.reacciones !== undefined || !((item.stats && item.stats.consumo > 0) || item.costo > 0);
                if (esObligatorio) {
                    for (let i = 0; i < cant; i++) bolsaObligatoria.push(clave);
                }
            }
        }

        if (bolsaObligatoria.length > 0) {
            bolsaObligatoria.sort(() => Math.random() - 0.5);
            let celdasLibres = this.obtenerCeldasLibresOrdenadas(hijo);

            for (let pos of celdasLibres) {
                if (hijo[pos.r][pos.c] !== "000") continue;
                if (bolsaObligatoria.length === 0) break;

                for (let i = 0; i < bolsaObligatoria.length; i++) {
                    let claveInv = bolsaObligatoria[i];
                    let item = itemLookup[claveInv];
                    if (!item) continue;

                    let orientacion = 'x';
                    if (item.rotable) {
                        const direcciones = ['n', 'e', 's', 'w'];
                        orientacion = direcciones[Math.floor(Math.random() * direcciones.length)];
                    }
                    
                    let claveUsar = claveInv.slice(0, -1) + orientacion;
                    let itemUsar = itemLookup[claveUsar] || item;
                    if (!itemUsar) continue;

                    const alto = itemUsar.dimensiones ? itemUsar.dimensiones[1] : 1;
                    const ancho = itemUsar.dimensiones ? itemUsar.dimensiones[0] : 1;

                    if (pos.r + alto <= this.filas && pos.c + ancho <= this.columnas) {
                        let espacioLibre = true;
                        for (let dr = 0; dr < alto; dr++) {
                            for (let dc = 0; dc < ancho; dc++) {
                                if (hijo[pos.r + dr][pos.c + dc] !== "000") espacioLibre = false;
                            }
                        }

                        if (espacioLibre) {
                            for (let dr = 0; dr < alto; dr++) {
                                for (let dc = 0; dc < ancho; dc++) {
                                    hijo[pos.r + dr][pos.c + dc] = (dr === 0 && dc === 0) ? claveUsar : claveUsar.substring(0, 2) + "0";
                                }
                            }
                            bolsaObligatoria.splice(i, 1);
                            break;
                        }
                    }
                }
            }
        }

        return hijo;
    }

    mutar(mapa) {
    let hijo = mapa.map(fila => [...fila]);
    
    // Definimos cuántas micro-mutaciones haremos en este ciclo (1 a 3)
    const intensidad = Math.floor(Math.random() * 10) + 1;

    for (let i = 0; i < intensidad; i++) {
        let inventarioPendiente = { ...this.inventario };
        let objetosEnMapa = [];

        // 1. Escaneo del estado actual del mapa para esta micro-mutación
        for (let r = 0; r < this.filas; r++) {
            for (let c = 0; c < this.columnas; c++) {
                let clave = hijo[r][c];
                if (clave !== "000" && !clave.endsWith('0')) {
                    let baseKey = clave.substring(0, clave.length - 1);
                    let invKey = inventarioPendiente[baseKey + 'x'] !== undefined ? baseKey + 'x' : 
                                 (inventarioPendiente[baseKey + 'n'] !== undefined ? baseKey + 'n' : 
                                 (inventarioPendiente[clave] !== undefined ? clave : null));
                    
                    if (invKey && inventarioPendiente[invKey] > 0) inventarioPendiente[invKey]--;
                    
                    let item = itemLookup[clave];
                    let esCosto = item && item.reacciones === undefined && ((item.stats && item.stats.consumo > 0) || item.costo > 0);
                    objetosEnMapa.push({ r, c, clave, esCosto });
                }
            }
        }

        if (objetosEnMapa.length === 0) break;

        // 2. Clasificar qué podemos agregar (pendientes) o quitar (en mapa)
        let pendientesCosto = [];
        for (const [clave, cant] of Object.entries(inventarioPendiente)) {
            if (cant > 0 && clave !== "000") {
                let item = itemLookup[clave];
                if (item && item.reacciones === undefined && ((item.stats && item.stats.consumo > 0) || item.costo > 0)) {
                    for (let n = 0; n < cant; n++) pendientesCosto.push(clave);
                }
            }
        }

        let costososEnMapa = objetosEnMapa.filter(obj => obj.esCosto);
        let accion = Math.random();

        // 3. Selección de acción (Probabilidades ajustadas para ser más dinámicas)
        // Si no hay nada que poner pero salió "Inserción", forzamos a "Swap"
        if (pendientesCosto.length === 0 && accion >= 0.5 && accion < 0.75) accion = 0.25; 
        // Si no hay nada que quitar pero salió "Eliminación", forzamos a "Swap"
        if (costososEnMapa.length === 0 && accion >= 0.75) accion = 0.25; 

        if (accion < 0.50) {
            // SWAP: Mover cualquier objeto
            let objBorrar = objetosEnMapa[Math.floor(Math.random() * objetosEnMapa.length)];
            this.borrarObjetoDeMapa(hijo, objBorrar);
            this.insertarEnMapa(hijo, objBorrar.clave);
        } else if (accion < 0.75) {
            // INSERCIÓN: +1 Fertilizante/Modificador con costo
            let claveElegida = pendientesCosto[Math.floor(Math.random() * pendientesCosto.length)];
            this.insertarEnMapa(hijo, claveElegida);
        } else {
            // ELIMINACIÓN: -1 Fertilizante/Modificador con costo
            let objBorrar = costososEnMapa[Math.floor(Math.random() * costososEnMapa.length)];
            this.borrarObjetoDeMapa(hijo, objBorrar);
        }
    }

    return hijo;
}

    borrarObjetoDeMapa(mapa, obj) {
        let itemBase = itemLookup[obj.clave];
        if (!itemBase) return;
        const alto = itemBase.dimensiones ? itemBase.dimensiones[1] : 1;
        const ancho = itemBase.dimensiones ? itemBase.dimensiones[0] : 1;
        for (let dr = 0; dr < alto; dr++) {
            for (let dc = 0; dc < ancho; dc++) {
                mapa[obj.r + dr][obj.c + dc] = "000";
            }
        }
    }

    insertarEnMapa(mapa, claveElegida) {
        let item = itemLookup[claveElegida];
        if (!item) return;

        let celdasLibres = this.obtenerCeldasLibresOrdenadas(mapa);
        for (let pos of celdasLibres) {
            if (mapa[pos.r][pos.c] !== "000") continue;

            let orientacion = 'x';
            if (item.rotable) {
                const direcciones = ['n', 'e', 's', 'w'];
                orientacion = direcciones[Math.floor(Math.random() * direcciones.length)];
            }
            
            let claveUsar = claveElegida.slice(0, -1) + orientacion;
            let itemUsar = itemLookup[claveUsar] || item;
            if (!itemUsar) continue;

            const alto = itemUsar.dimensiones ? itemUsar.dimensiones[1] : 1;
            const ancho = itemUsar.dimensiones ? itemUsar.dimensiones[0] : 1;

            if (pos.r + alto <= this.filas && pos.c + ancho <= this.columnas) {
                let espacioLibre = true;
                for (let dr = 0; dr < alto; dr++) {
                    for (let dc = 0; dc < ancho; dc++) {
                        if (mapa[pos.r + dr][pos.c + dc] !== "000") espacioLibre = false;
                    }
                }

                if (espacioLibre) {
                    for (let dr = 0; dr < alto; dr++) {
                        for (let dc = 0; dc < ancho; dc++) {
                            mapa[pos.r + dr][pos.c + dc] = (dr === 0 && dc === 0) ? claveUsar : claveUsar.substring(0, 2) + "0";
                        }
                    }
                    break;
                }
            }
        }
    }

    torneo(poblacionEvaluada, k = 3) {
        let mejor = null;
        for (let i = 0; i < k; i++) {
            const candidato = poblacionEvaluada[Math.floor(Math.random() * poblacionEvaluada.length)];
            if (!mejor || candidato.fitness > mejor.fitness) {
                mejor = candidato;
            }
        }
        return mejor.mapa;
    }

    ejecutar() {
        this.inicializar();
        let mejorGlobal = null;

        for (let gen = 0; gen < this.generaciones; gen++) {
            const poblacionEvaluada = this.evaluar();
            
            // Registrar el mejor individuo global
            if (!mejorGlobal || poblacionEvaluada[0].fitness > mejorGlobal.fitness) {
                mejorGlobal = poblacionEvaluada[0];
            }

            // --- NUEVO: Registro en consola ---
            if (gen === 0) {
                console.log(`🌱 Gen 0 (Aleatoria) - Mejor UPH: $${poblacionEvaluada[0].fitness.toFixed(2)}`);
            }
            if (gen === this.generaciones - 1) {
                console.log(`🌳 Gen ${gen} (Mutada) - Mejor UPH: $${mejorGlobal.fitness.toFixed(2)}`);
            }
            // ----------------------------------

            const nuevaGeneracion = [];
            const cantidadElites = Math.max(1, Math.floor(this.tamanoPoblacion * this.elitismo));

            // 1. Elitismo: Los mejores pasan sin cambios
            for (let i = 0; i < cantidadElites; i++) {
                nuevaGeneracion.push(poblacionEvaluada[i].mapa);
            }

            // 2. Reproducción: Llenar el resto de la población
            while (nuevaGeneracion.length < this.tamanoPoblacion) {
                // Selección por Torneo (k=3 por defecto)
                const padreA = this.torneo(poblacionEvaluada, 3);
                const padreB = this.torneo(poblacionEvaluada, 3);

                let hijo = this.cruzar(padreA, padreB);

                if (Math.random() < this.tasaMutacion) {
                    hijo = this.mutar(hijo);
                }

                nuevaGeneracion.push(hijo);
            }

            this.poblacion = nuevaGeneracion;
        }

        return mejorGlobal;
    }












    ////////////////////////////////////////////////////


    rellenarConPrioridad(mapa, celdasLibres, bolsa) {
    for (let pos of celdasLibres) {
        if (bolsa.length === 0) break;
        if (mapa[pos.r][pos.c] !== "000") continue;

        for (let j = 0; j < bolsa.length; j++) {
            let claveInv = bolsa[j];
            let item = itemLookup[claveInv];
            if (!item) continue;

            // Determinar rotación y dimensiones... (manten tu lógica actual)
            // Si el objeto cabe y se coloca:
            // mapa[r][c] = claveUsar;
            // bolsa.splice(j, 1);
            // break;
        }
        }
    }

    async ejecutarAsync(onProgress) {
        this.inicializar();
        let mejorGlobal = null;
        let estancamiento = 0;
        let estancamientoMutacion = 0;
        let historialUPH = [];
        let motivoDetencion = "Completo";
        
        // Configuración de mutación adaptativa
        const tasaMutacionBase = this.tasaMutacion || 0.15;
        let tasaMutacionActual = tasaMutacionBase;

        for (let gen = 0; gen < this.generaciones; gen++) {
            const poblacionEvaluada = this.evaluar();
            const mejorActual = poblacionEvaluada[0];
            
            if (!mejorGlobal || mejorActual.fitness > mejorGlobal.fitness) {
                mejorGlobal = mejorActual;
                estancamiento = 0; 
                estancamientoMutacion = 0;
                tasaMutacionActual = tasaMutacionBase; // Enfriamiento al encontrar mejora
            } else {
                estancamiento++; 
                estancamientoMutacion++;
            }

            // Calentamiento: Si se estanca 15 generaciones, la mutación sube escalonadamente
            if (estancamientoMutacion >= 15) {
                tasaMutacionActual = Math.min(0.80, tasaMutacionActual + 0.10);
                estancamientoMutacion = 0; 
            }

            // Telemetría: Contar fertilizantes físicos en el mapa de la élite
            let cantidadModsElite = 0;
            for (let r = 0; r < this.filas; r++) {
                for (let c = 0; c < this.columnas; c++) {
                    let clave = mejorGlobal.mapa[r][c];
                    if (clave !== "000" && !clave.endsWith('0')) {
                        //let item = itemLookup[clave];
                        let baseKey = clave.substring(0, clave.length - 1);
                        let item = itemLookup[baseKey] || itemLookup[clave];
                        if (item && item.reacciones === undefined && ((item.stats && item.stats.consumo > 0) || item.costo > 0)) {
                            cantidadModsElite++;
                        }
                    }
                }
            }

            historialUPH.push(mejorGlobal.fitness);

            await new Promise(resolve => setTimeout(resolve, 0));
            
            if (onProgress) {
                // Se envían 2 parámetros nuevos: tasa actual y cantidad de mods usados
                onProgress(gen + 1, this.generaciones, mejorGlobal, historialUPH, tasaMutacionActual, cantidadModsElite);
            }

            if (estancamiento >= this.limiteEstancamiento) {
                motivoDetencion = `Detención anticipada en la gen ${gen} (sin mejora por ${this.limiteEstancamiento} iteraciones).`;
                break;
            }

            const nuevaGeneracion = [];
            const cantidadElites = Math.max(1, Math.floor(this.tamanoPoblacion * this.elitismo));

            for (let i = 0; i < cantidadElites; i++) {
                nuevaGeneracion.push(poblacionEvaluada[i].mapa);
            }

            while (nuevaGeneracion.length < this.tamanoPoblacion) {
                const padreA = this.torneo(poblacionEvaluada);
                const padreB = this.torneo(poblacionEvaluada);

                let hijo = this.cruzar(padreA, padreB);

                // Aplicar la tasa dinámica
                if (Math.random() < tasaMutacionActual) {
                    hijo = this.mutar(hijo);
                }

                nuevaGeneracion.push(hijo);
            }

            this.poblacion = nuevaGeneracion;
        }

        return { mejorGlobal, historialUPH, motivoDetencion };
    }
}