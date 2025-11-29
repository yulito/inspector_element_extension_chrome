// =========================================================
// VARIABLES GLOBALES
// =========================================================
const FLOATING_WINDOW_ID = 'floating-window-container'; 
let typeSelector = ""; // Almacena el tipo de selector activo ("xpath", "css", "id", o "")
let isPrintingModeActive = false; // Indica si el modo de escucha de clics está activo


// =========================================================
// 1. LÓGICA DE INYECCIÓN Y GESTIÓN DE LA VENTANA
// =========================================================

async function injectFloatingWindow() {
    // Evita la doble inyección
    if (document.getElementById('floating-window-container')) {
        console.log("La ventana flotante ya está inyectada.");
        return;
    }

    try {
        // 1.1. Cargar el HTML de floating_window.html
        const url = chrome.runtime.getURL('floating_window/floating_window.html');
        const response = await fetch(url);
        const htmlContent = await response.text();

        // 1.2. Inyectar el HTML en el body
        const container = document.createElement('div');
        container.innerHTML = htmlContent;
        document.body.appendChild(container.firstElementChild); 
        console.log("Ventana flotante inyectada con éxito.");

        // 1.3. Cargar el CSS de floating_window.css
        const cssUrl = chrome.runtime.getURL('css/floating_window.css');
        const style = document.createElement('link');
        style.rel = 'stylesheet';
        style.type = 'text/css';
        style.href = cssUrl;
        style.id = 'floating-window-css';
        document.head.appendChild(style);
        
        // 1.4. Inicializar eventos de la UI flotante
        initializeFloatingUIEvents();

    } catch (error) {
        console.error("Error al inyectar la ventana flotante:", error);
    }
}

function removeFloatingWindow() {
    const windowContainer = document.getElementById('floating-window-container');
    const cssLink = document.getElementById('floating-window-css');

    // Desactivar el modo de escucha de clics antes de remover
    if (isPrintingModeActive) {
        togglePrintingMode(false);
    }

    // Remover la ventana y los estilos
    if (windowContainer) {
        windowContainer.remove();
        console.log("Ventana flotante removida.");
    }
    if (cssLink) {
        cssLink.remove();
    }
}

// =========================================================
// 2. ESCUCHA DE MENSAJES DESDE BACKGROUND.JS
// =========================================================

chrome.runtime.onMessage.addListener(
    (request, sender, sendResponse) => {
        if (request.action === "toggleFloatingUI") {
            if (request.isEnabled) {
                injectFloatingWindow();
            } else {
                removeFloatingWindow();
            }
            sendResponse({ status: "UI Toggled", isEnabled: request.isEnabled });
        }
        return true; 
    }
);


// =========================================================
// 3. LÓGICA DE DRAG AND DROP (Ventana Movible)
// =========================================================

function makeDraggable(element, header) {
    let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;

    if (header) {
        header.onmousedown = dragMouseDown;
    } else {
        element.onmousedown = dragMouseDown;
    }

    function dragMouseDown(e) {
        e = e || window.event;
        e.preventDefault(); 
        
        pos3 = e.clientX;
        pos4 = e.clientY;
        
        document.onmouseup = closeDragElement;
        document.onmousemove = elementDrag;
    }

    function elementDrag(e) {
        e = e || window.event;
        e.preventDefault();
        
        pos1 = pos3 - e.clientX;
        pos2 = pos4 - e.clientY;
        pos3 = e.clientX;
        pos4 = e.clientY;
        
        element.style.top = (element.offsetTop - pos2) + "px";
        element.style.left = (element.offsetLeft - pos1) + "px";
    }

    function closeDragElement() {
        document.onmouseup = null;
        document.onmousemove = null;
    }
}


// =========================================================
// 4. LÓGICA DE MANEJO DE MODOS DE SELECCIÓN (CORE)
// =========================================================

// Esta lista DEBE coincidir con los IDs reales en floating_window.html
const BUTTON_IDS = ['print-dom-button', 'css-action-button', 'id-action-button', 'clear-action-button']; 

/**
 * Remueve la clase 'is-active' de todos los botones del selector.
 */
function deactivateAllButtons() {
    BUTTON_IDS.forEach(id => {
        const button = document.getElementById(id);
        if (button) {
            button.classList.remove('is-active');
        }
    });
}

/**
 * Activa/desactiva el modo de escucha de clics y maneja el estado visual de los botones.
 * @param {boolean} activate - true para activar el modo, false para desactivar.
 * @param {string} [activeButtonId] - ID del botón que debe activarse visualmente (solo si activate es true).
 */
function togglePrintingMode(activate, activeButtonId) {
    isPrintingModeActive = activate;
    const body = document.body;
    
    // Limpiamos cualquier estado activo visualmente
    deactivateAllButtons(); 

    if (activate) {
        body.addEventListener('click', domClickListener, true);
        body.style.cursor = 'crosshair'; 
        console.log(`>>> MODO ${activeButtonId} ACTIVADO. Haz clic en un elemento.`);
        
        // Aplicar resaltado visual al botón actual
        if (activeButtonId) {
            const currentButton = document.getElementById(activeButtonId);
            if (currentButton) {
                currentButton.classList.add('is-active'); 
            }
        }
    } else {
        body.removeEventListener('click', domClickListener, true);
        body.style.cursor = 'default';
        console.log("<<< MODO DESACTIVADO.");
    }
}


/**
 * Lógica central para manejar el clic en un botón de selector.
 * * Esto resuelve el problema de que el modo se apaga al cambiar de botón.
 * Forzamos la activación si el botón es diferente al que ya está activo.
 * * @param {string} selectorType - Tipo de selector a usar ("xpath", "css", "id").
 * @param {string} buttonId - ID del botón HTML asociado.
 */
function handleSelectorClick(selectorType, buttonId) {
    // 1. Condición de apagado: Si el modo está activo Y es el MISMO selector
    const currentlyActive = isPrintingModeActive && (typeSelector === selectorType);

    if (currentlyActive) {
        // APAGAR: El usuario presionó el mismo botón por segunda vez
        typeSelector = ""; 
        togglePrintingMode(false, buttonId); 
    } else {
        // ACTIVAR O CAMBIAR: El modo está apagado O se eligió un selector diferente
        typeSelector = selectorType;
        togglePrintingMode(true, buttonId); // Forzamos la activación
    }
}


// =========================================================
// 5. LÓGICA DE CLIC EN EL DOM (DESPUÉS DE LA ACTIVACIÓN)
// =========================================================

function domClickListener(event) {
    const clickedElement = event.target;
    
    // 1. Ignorar clics en la propia ventana flotante
    if (clickedElement.closest(`#${FLOATING_WINDOW_ID}`)) {
        console.log("Clic ignorado: Se originó dentro de la ventana flotante.");
        return; 
    }
    
    // 2. Procesar el clic en la página
    event.preventDefault(); 
    event.stopPropagation(); 
    
    // El elemento clicado es lo que pasamos a la función de procesamiento
    const selectedElement = event.target; 
    
    // Llamamos a la función externa para generar y pintar el selector
    // Esta función está en components/buttons.js
    displayHtmlTagInInput(selectedElement, typeSelector);
    
    console.log("======================================");
    console.log(`Elemento DOM Clicado (Tipo: ${typeSelector}):`);
    console.log(selectedElement); 
    console.log("======================================");
}


// =========================================================
// 6. INICIALIZACIÓN DE EVENTOS
// =========================================================

function initializeFloatingUIEvents() {
    // 1. Obtención de referencias
    const container = document.getElementById('floating-window-container');
    const header = document.getElementById('floating-header');
    const closeButton = document.getElementById('close-button');
    
    // Referencias de los botones selectores
    const printButton = document.getElementById('print-dom-button'); // XPATH
    const cssButton = document.getElementById('css-action-button');   // CSS
    const idButton = document.getElementById('id-action-button');       // ID
    const clearButton = document.getElementById('clear-action-button'); // CLEAR

    // 2. Verificación de existencia de todos los elementos principales
    if (container && header && closeButton && printButton && cssButton && idButton) { 
        
        // 6.1. Inicializar la función de arrastre
        makeDraggable(container, header);

        // 6.2. Manejar el botón de cerrar
        closeButton.addEventListener('click', removeFloatingWindow);
        
        // =========================================================
        // 3. LISTENERS DE SELECTORES (Usando la lógica corregida)
        // =========================================================
        
        // XPATH
        printButton.addEventListener('click', () => {
            handleSelectorClick("xpath", 'print-dom-button');
        });
        
        // CSS
        cssButton.addEventListener('click', () => {
            handleSelectorClick("css", 'css-action-button');
        });

        // ID
        idButton.addEventListener('click', () => {
            handleSelectorClick("id", 'id-action-button');
        });

        // CLEAR
        if (clearButton) {
            clearButton.addEventListener('click', () => {
                // Lógica de limpieza: Desactivar modo (si está activo) y limpiar input
                
                // 1. Desactivar el modo de selección, lo que también limpia el resaltado visual
                togglePrintingMode(false); 
                
                // 2. Llamar a la función de limpieza para vaciar los campos de texto
                clearUIContent(); 
            });
        }


    } else {
        console.error("Faltan elementos HTML de la ventana flotante para inicializar eventos. Asegúrate que todos los botones selectores existen.");
    }
}