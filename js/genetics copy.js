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
    constructor(filas, columnas, inventario, config = {}) {
        this.filas = filas;
        this.columnas = columnas;
        this.inventario = inventario;
        this.tamanoPoblacion = config.tamanoPoblacion || 50;
        this.generaciones = config.generaciones || 100;
        this.tasaMutacion = config.tasaMutacion || 0.1;
        this.elitismo = config.elitismo || 0.1; // 10% de los mejores pasan directo
        this.poblacion = [];
        this.limiteEstancamiento = config.limiteEstancamiento || 100;
    }

    inicializar() {
        this.poblacion = [];
        for (let i = 0; i < this.tamanoPoblacion; i++) {
            const mapa = generarMapaAleatorio(this.filas, this.columnas, this.inventario);
            this.poblacion.push(mapa);
            
        }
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

    // Placeholders para las siguientes fases
    cruzar(padreA, padreB) {
        let hijo = Array.from({ length: this.filas }, () => Array(this.columnas).fill("000"));
        let inventarioPendiente = { ...this.inventario };

        // 1. Decidir tipo de corte: 0 = horizontal, 1 = vertical
        const corteVertical = Math.random() > 0.5;
        const lineaCorte = corteVertical
            ? Math.floor(Math.random() * (this.columnas - 2)) + 1
            : Math.floor(Math.random() * (this.filas - 2)) + 1;

        // Función auxiliar para heredar objetos respetando el lado del corte
        const intentarHeredar = (mapaPadre, r, c, clave, esLadoA) => {
            let baseKey = clave.substring(0, clave.length - 1);
            let invKey = inventarioPendiente[baseKey + 'x'] !== undefined ? baseKey + 'x' :
                        (inventarioPendiente[baseKey + 'n'] !== undefined ? baseKey + 'n' : null);

            if (!invKey || inventarioPendiente[invKey] <= 0) return;

            let item = itemLookup[clave];
            if (!item) return;

            const alto = item.dimensiones ? item.dimensiones[1] : 1;
            const ancho = item.dimensiones ? item.dimensiones[0] : 1;

            // Validar que el objeto completo no cruce la línea hacia el lado prohibido
            if (corteVertical) {
                if (esLadoA && c + ancho - 1 >= lineaCorte) return; // Lado izquierdo no debe cruzar a la derecha
                if (!esLadoA && c < lineaCorte) return;             // Lado derecho no debe cruzar a la izquierda
            } else {
                if (esLadoA && r + alto - 1 >= lineaCorte) return;  // Arriba no debe cruzar hacia abajo
                if (!esLadoA && r < lineaCorte) return;             // Abajo no debe cruzar hacia arriba
            }

            // Plasmar en el hijo y descontar del inventario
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

        // 2. Heredar Padre A (Lado Izquierdo o Superior)
        for (let r = 0; r < this.filas; r++) {
            for (let c = 0; c < this.columnas; c++) {
                let clave = padreA[r][c];
                if (clave !== "000" && !clave.endsWith('0')) {
                    intentarHeredar(padreA, r, c, clave, true);
                }
            }
        }

        // 3. Heredar Padre B (Lado Derecho o Inferior)
        for (let r = 0; r < this.filas; r++) {
            for (let c = 0; c < this.columnas; c++) {
                let clave = padreB[r][c];
                if (clave !== "000" && !clave.endsWith('0')) {
                    intentarHeredar(padreB, r, c, clave, false);
                }
            }
        }

        // 4. Crear bolsa con el resto y rellenar celdas libres
        let bolsa = [];
        for (const [clave, cant] of Object.entries(inventarioPendiente)) {
            for (let i = 0; i < cant; i++) bolsa.push(clave);
        }
        bolsa.sort(() => Math.random() - 0.5);

        let celdasLibres = [];
        for (let r = 0; r < this.filas; r++) {
            for (let c = 0; c < this.columnas; c++) {
                if (hijo[r][c] === "000") celdasLibres.push({ r, c });
            }
        }
        celdasLibres.sort(() => Math.random() - 0.5);

        for (let pos of celdasLibres) {
            if (hijo[pos.r][pos.c] !== "000") continue;
            if (bolsa.length === 0) break;

            for (let i = 0; i < bolsa.length; i++) {
                let claveInv = bolsa[i];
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
                        bolsa.splice(i, 1);
                        break;
                    }
                }
            }
        }

        return hijo;
    }

    mutar(mapa) {
        let hijo = JSON.parse(JSON.stringify(mapa));
        let raices = [];

        // 1. Identificar todos los objetos en el mapa
        for (let r = 0; r < this.filas; r++) {
            for (let c = 0; c < this.columnas; c++) {
                let clave = hijo[r][c];
                if (clave !== "000" && !clave.endsWith('0')) {
                    raices.push({ r, c, clave });
                }
            }
        }

        if (raices.length === 0) return hijo;

        // 2. EFECTO TORNADO: Destruir entre el 15% y 30% de los objetos al azar
        raices.sort(() => Math.random() - 0.5);
        let cantidadBorrar = Math.floor(Math.random() * 2) + 1;

        for (let i = 0; i < cantidadBorrar; i++) {
            let obj = raices[i];
            let itemBase = itemLookup[obj.clave];
            if (!itemBase) continue;

            const alto = itemBase.dimensiones ? itemBase.dimensiones[1] : 1;
            const ancho = itemBase.dimensiones ? itemBase.dimensiones[0] : 1;
            
            // Borrar el objeto y sus sombras
            for (let dr = 0; dr < alto; dr++) {
                for (let dc = 0; dc < ancho; dc++) {
                    hijo[obj.r + dr][obj.c + dc] = "000";
                }
            }
        }

        // 3. Calcular inventario restante real en la bolsa tras la destrucción
        let inventarioPendiente = { ...this.inventario };
        for (let r = 0; r < this.filas; r++) {
            for (let c = 0; c < this.columnas; c++) {
                let clave = hijo[r][c];
                if (clave !== "000" && !clave.endsWith('0')) {
                    let baseKey = clave.substring(0, clave.length - 1);
                    let invKey = inventarioPendiente[baseKey + 'x'] !== undefined ? baseKey + 'x' : 
                                (inventarioPendiente[baseKey + 'n'] !== undefined ? baseKey + 'n' : null);
                    if (invKey) inventarioPendiente[invKey]--;
                }
            }
        }
        
        // Crear la bolsa plana
        let bolsa = [];
        for (const [clave, cant] of Object.entries(inventarioPendiente)) {
            for(let i = 0; i < cant; i++) bolsa.push(clave);
        }
        bolsa.sort(() => Math.random() - 0.5);

        // 4. Rellenar los huecos generados con elementos de la bolsa
        let celdasLibres = [];
        for (let r = 0; r < this.filas; r++) {
            for (let c = 0; c < this.columnas; c++) {
                if (hijo[r][c] === "000") celdasLibres.push({r, c});
            }
        }
        celdasLibres.sort(() => Math.random() - 0.5);

        for (let pos of celdasLibres) {
            if (hijo[pos.r][pos.c] !== "000") continue;
            if (bolsa.length === 0) break;

            for (let i = 0; i < bolsa.length; i++) {
                let claveInv = bolsa[i];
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
                        bolsa.splice(i, 1); // Lo quitamos de la bolsa
                        break; // Pasamos a la siguiente celda vacía
                    }
                }
            }
        }

        return hijo;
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


    async ejecutarAsync(onProgress) {
        this.inicializar();
        let mejorGlobal = null;
        let estancamiento = 0;

        for (let gen = 0; gen < this.generaciones; gen++) {
            const poblacionEvaluada = this.evaluar();
            const mejorActual = poblacionEvaluada[0];
            
            // Evaluar si hubo mejora
            if (!mejorGlobal || mejorActual.fitness > mejorGlobal.fitness) {
                mejorGlobal = mejorActual;
                estancamiento = 0; // Se resetea si hay nuevo récord
            } else {
                estancamiento++; // Se acumula si el UPH es igual o menor
            }

            // Liberar el hilo para actualizar UI
            await new Promise(resolve => setTimeout(resolve, 0));
            
            if (onProgress) {
                onProgress(gen + 1, this.generaciones, mejorGlobal);
            }

            // Detención anticipada
            if (estancamiento >= this.limiteEstancamiento) {
                console.log(`🛑 Detención anticipada en la generación ${gen}: sin mejora durante ${this.limiteEstancamiento} iteraciones.`);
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

                if (Math.random() < this.tasaMutacion) {
                    hijo = this.mutar(hijo);
                }

                nuevaGeneracion.push(hijo);
            }

            this.poblacion = nuevaGeneracion;
        }

        return mejorGlobal;
    }
}