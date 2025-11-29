// Espera a que todo el HTML se cargue antes de ejecutar el script.
document.addEventListener('DOMContentLoaded', () => {
    const toggleSwitch = document.getElementById('toggle-switch');
    const statusText = document.getElementById('status-text');

    // =========================================================
    // 1. OBTENER EL ESTADO INICIAL AL ABRIR EL POPUP
    // =========================================================
    // Recupera el estado guardado del interruptor.
    chrome.storage.local.get(['isEnabled'], (result) => {
        const isEnabled = result.isEnabled || false; // Por defecto es false
        toggleSwitch.checked = isEnabled;
        updateStatusText(isEnabled);
    });

    // Función auxiliar para actualizar el texto del estado
    function updateStatusText(isEnabled) {
        if (isEnabled) {
            statusText.textContent = 'Activado';
            statusText.style.color = '#2ecc71'; // Verde
        } else {
            statusText.textContent = 'Apagado';
            statusText.style.color = '#e74c3c'; // Rojo
        }
    }

    // =========================================================
    // 2. ESCUCHAR LOS CAMBIOS DEL INTERRUPTOR
    // =========================================================
    toggleSwitch.addEventListener('change', () => {
        const newState = toggleSwitch.checked;
        updateStatusText(newState);

        // Envía el nuevo estado al Service Worker (background.js)
        chrome.runtime.sendMessage({ 
            action: "updateSwitchState", 
            isEnabled: newState 
        }, (response) => {
            if (chrome.runtime.lastError) {
                console.error("Error al enviar mensaje a background:", chrome.runtime.lastError.message);
                return;
            }
            console.log("Respuesta de background.js:", response);
        });
    });
});