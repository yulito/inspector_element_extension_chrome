/**
 * Genera una expresión XPath única para un elemento DOM dado.
 * @param {HTMLElement} element - El elemento DOM clicado.
 * @returns {string} La expresión XPath del elemento.
 */
function generateXPath(element) {
    if (element.id) {
        // Opción 1: Si tiene ID, es la ruta más corta y única
        return `//*[@id="${element.id}"]`;
    }
    
    // Si llegamos a la raíz del documento, detenemos el proceso
    if (element === document.body) {
        return '/html/body';
    }

    let ix = 0; // Contador para elementos del mismo tipo
    const siblings = element.parentNode.childNodes;
    
    for (let i = 0; i < siblings.length; i++) {
        const sibling = siblings[i];
        
        if (sibling === element) {
            // Cuando encontramos el elemento, construimos la ruta y salimos del bucle
            const tagName = element.tagName.toLowerCase();
            const path = generateXPath(element.parentNode) + `/${tagName}[${ix + 1}]`;
            return path;
        }

        if (sibling.nodeType === 1 && sibling.tagName === element.tagName) {
            // Solo contamos los nodos que son elementos (nodeType 1) y del mismo tipo de etiqueta
            ix++;
        }
    }
}

// funcion que devuelve el selector id del elemento seleccionado
function generateIdSelector(element) {
    if (element.id) {        
        return `#${element.id}`; 
    }
    return "ERROR: El elemento seleccionado no tiene ID.";
}

// Genera un selector CSS único y conciso para un elemento DOM dado.
function generateCSSSelector(element) {
    if (element.id) {
        // Caso Base 1: Si tiene ID, es la ruta más corta
        return `#${element.id}`;
    }
    
    // Caso Base 2: Si llegamos al <body>, detenemos el proceso
    if (element.tagName === 'BODY') {
        return 'body';
    }

    let selector = element.tagName.toLowerCase();
    
    // Si tiene clases, podemos usarlas para hacerlo más específico,
    // pero para evitar selectores muy largos, solo tomamos la primera clase.
    if (element.className) {
        // Usamos .clase.clase2 si hay varias, o simplemente .clase
        const classes = element.className.trim().split(/\s+/).filter(c => c.length > 0);
        if (classes.length > 0) {
            selector += `.${classes.join('.')}`;
        }
    }

    // Si el selector aún no es único (no tiene ID ni clases fuertes),
    // intentamos hacerlo más específico con el índice.
    // Esto es más simple y robusto que calcular el nth-child exacto.
    if (!element.id && !element.className) {
        // Calculamos el índice del elemento entre sus hermanos del mismo tipo
        let index = 1;
        let sibling = element.previousElementSibling;
        while (sibling) {
            if (sibling.tagName === element.tagName) {
                index++;
            }
            sibling = sibling.previousElementSibling;
        }
        // Agregamos el índice si es necesario para distinguirlo
        if (index > 1) {
             // Usamos nth-of-type para mayor robustez
             selector += `:nth-of-type(${index})`; 
        }
    }

    // Llamada recursiva: Obtener el selector del padre y concatenar
    const parentSelector = generateCSSSelector(element.parentNode);
    
    // Concatenamos usando el operador de descendencia (espacio)
    // O si quieres un selector de "hijo directo" (como en tu ejemplo), usamos >
    // Usaremos > ya que suele ser más rápido y más explícito.
    return `${parentSelector} > ${selector}`;
}

/**
 * Limpia el contenido del input principal y del textarea del historial.
 * Esta función se llama desde content.js cuando se presiona el botón CLEAR.
 */
function clearUIContent() {
    const inputElement = document.getElementById('content-selected');
    const historyArea = document.getElementById('area-story');

    if (inputElement) {
        inputElement.value = ''; // Vaciar el input
    }
    if (historyArea) {
        historyArea.value = ''; // Vaciar el textarea
    }
    
    // Opcional: Mostrar un mensaje en la consola
    console.log("Contenido del input y del historial limpiado.");
}

// funcion que recibe el elemento desde content.js
function displayHtmlTagInInput(element, param) { 
    const inputElement = document.getElementById('content-selected');
    const historyArea = document.getElementById('area-story');
    
    if (inputElement && historyArea) {
        // Generar el XPath a partir del elemento
        let result = "" 
        
        switch (param) {
            case "xpath":
                result = generateXPath(element);
                break;
            case "css":                
                result = generateCSSSelector(element); 
                break;
            case "id":
                // Llamada a la función de ID
                 result = generateIdSelector(element);
                break;
            default:
                result = "Tipo de selector desconocido.";
        }
        // Pero mantenemos una seguridad por si acaso.
        let displayValue = result;
        
        // Asignamos el XPath al valor del input
        inputElement.value = displayValue;

        // Se añade una etiqueta simple para identificar el tipo de selector en el historial
        const historyEntry = `[${param.toUpperCase()}] ${displayValue}`;
        
        historyArea.value = historyEntry + '\n\n' + historyArea.value;

        // Copiamos automaticamente el valor al porta papeles CTRL + C
        copyToClipboard(displayValue);
    }
}

// funcion para copiar al portapapeles usando navigator.clipboard
async function copyToClipboard(text) {
    if (!text || text === "") return;

    try {
        // Opción moderna y preferida (Asíncrona)
        await navigator.clipboard.writeText(text);
        console.log(`Valor copiado al portapapeles: ${text}`);

    } catch (err) {
        // Fallback para navegadores o entornos donde writeText falla (Síncrono)
        console.warn('Fallo al usar navigator.clipboard.writeText. Intentando fallback...');
        
        // 1. Asignar el valor al input
        const input = document.getElementById('content-selected');
        if (input) {
            // 2. Seleccionar el texto en el input
            input.select();
            input.setSelectionRange(0, 99999); // Para móviles
            
            // 3. Ejecutar el comando de copiado
            try {
                document.execCommand('copy');
                console.log('Copiado exitoso usando document.execCommand.');
            } catch (execErr) {
                console.error('Fallo al copiar con execCommand:', execErr);
            }
        }
    }
}