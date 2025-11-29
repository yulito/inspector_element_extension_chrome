// =========================================================
// 1. GESTIÓN DEL ESTADO INICIAL
// =========================================================

// Escucha el evento de instalación para inicializar el estado.
chrome.runtime.onInstalled.addListener(() => {
    // Inicializa el estado 'isEnabled' a 'false' (Apagado) si aún no existe.
    chrome.storage.local.get(['isEnabled'], (result) => {
        if (typeof result.isEnabled === 'undefined') {
            chrome.storage.local.set({ isEnabled: false });
            console.log("Estado inicial 'isEnabled' establecido a false.");
        }
    });
});

// Función auxiliar para enviar el mensaje a content.js
function sendMessageToContent(tabId, newState) {
    chrome.tabs.sendMessage(tabId, { 
        action: "toggleFloatingUI", 
        isEnabled: newState 
    }, (response) => {
        // Manejo de errores/advertencias si content.js no responde.
        if (chrome.runtime.lastError) {
            console.warn("Advertencia: No se pudo obtener respuesta de content.js. Podría ser un error esperado si la página no permite Content Scripts:", chrome.runtime.lastError.message);
            return;
        }
        console.log(`Mensaje enviado a content.js (Tab ID: ${tabId}). Respuesta:`, response);
    });
}

// =========================================================
// 2. ESCUCHA DE MENSAJES DESDE POPUP.JS Y COORDINACIÓN
// =========================================================

// Escucha los mensajes enviados desde popup.js
chrome.runtime.onMessage.addListener(
    (request, sender, sendResponse) => {
        
        if (request.action === "updateSwitchState") {
            const newState = request.isEnabled;
            
            // 2.1. Guardar el nuevo estado en chrome.storage
            chrome.storage.local.set({ isEnabled: newState }, () => {
                console.log(`Estado guardado: ${newState ? 'Activado' : 'Apagado'}`);
                
                // 2.2. Enviar la orden a content.js para inyectar/remover la UI
                
                // Obtenemos la pestaña activa para enviar el mensaje.
                chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                    if (tabs.length > 0) {
                        const tabId = tabs[0].id;
                        
                        // Si el interruptor se ENCIENDE, nos aseguramos de que content.js esté inyectado.
                        if (newState === true) {
                            
                            // Inyección programática de content.js (la forma más robusta en MV3)
                            chrome.scripting.executeScript({
                                target: { tabId: tabId },
                                files: [
                                        'components/buttons.js',  
                                        'floating_window/content.js'
                                    ]
                            }, () => {
                                // Una vez inyectado (o si ya lo estaba), enviamos el mensaje.
                                sendMessageToContent(tabId, newState);
                            });
                        } else {
                            // Si el interruptor se APAGA, enviamos el mensaje directamente 
                            // para que content.js remueva la UI.
                            sendMessageToContent(tabId, newState);
                        }
                    }
                });

                // Respondemos al popup.js que el proceso de guardado y envío ha comenzado.
                sendResponse({ status: "State updated and message sending process started." });
            });

            // Es fundamental retornar 'true' para indicar que 'sendResponse' 
            // será llamada de forma asíncrona (después de chrome.storage.local.set).
            return true; 
        }
    }
);