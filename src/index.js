import UIManager from './ui/UIManager.js';
import registerMessageHandlers from './core/messageHandler.js';
import './injector.js'; // Import injector to auto-initialize on supported platforms

(function () {
    const uiManager = new UIManager();

    // expose for message handler access
    try {
        window.__ghci_ui_manager = uiManager;
    } catch (e) { }

    registerMessageHandlers();

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => uiManager.init());
    } else {
        uiManager.init();
    }
})();
