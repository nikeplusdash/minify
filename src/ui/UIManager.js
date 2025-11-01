import { ELEMENT_IDS, injectStyles } from './styles.js';
import UIButton from './UIButton.js';
import Handlers from '../core/handlers.js';
import LocalLanguageModel from '../llm/LocalLanguageModel.js';

class UIManager {
    constructor() {
        this.container = null;
        this.buttons = [];
        this.isInitialized = false;
    }

    init() {
        // Prevent injecting any global buttons at the top of <body>.
        // We still load styles (for overlays) and kick off any model warmup.
        if (this.isInitialized) return;

        injectStyles();
        this.maybeStartModelDownload();

        // Do NOT create or insert a global container with buttons here.
        // Page-specific injection is handled by src/injector.js for supported sites.
        this.isInitialized = true;
    }

    createContainer() {
        this.container = document.createElement('div');
        this.container.id = ELEMENT_IDS.container;
    }

    createButtons() {
        const buttonMinify = new UIButton('Minify', () => {
            Handlers.handleMinify();
        });

        this.buttons.push(buttonMinify);

        this.buttons.forEach(button => {
            this.container.appendChild(button.render());
        });

        // start with buttons disabled until model is available
        this.setButtonsDisabled(true);
        this.startAvailabilityWatcher();
    }

    insertContainer() {
        const body = document.body;
        if (body) {
            body.insertBefore(this.container, body.firstChild);
        } else {
            document.documentElement.appendChild(this.container);
        }
    }

    // Sidebar functionality removed as part of cleanup

    setButtonsDisabled(value) {
        this.buttons.forEach(b => {
            if (typeof b.setDisabled === 'function') b.setDisabled(value);
        });
    }

    startAvailabilityWatcher() {
        // poll availability every 2s until available
        const check = async () => {
            try {
                if (!LocalLanguageModel.isApiAvailable()) {
                    this.setButtonsDisabled(true);
                    return;
                }
                const availability = await LocalLanguageModel.availability();
                if (availability === 'available') {
                    this.setButtonsDisabled(false);
                    return;
                }
                this.setButtonsDisabled(true);
            } catch (e) {
                this.setButtonsDisabled(true);
            }
            this._availabilityTimer = setTimeout(check, 2000);
        };
        check();
    }

    destroy() {
        this.buttons.forEach(button => button.destroy());
        this.buttons = [];

        if (this.container) {
            this.container.remove();
            this.container = null;
        }

        this.isInitialized = false;
    }

    async maybeStartModelDownload() {
        try {
            if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;

            chrome.storage.local.get(['ghci_start_download'], async (items) => {
                if (!items || !items.ghci_start_download) return;

                try {
                    if (!LocalLanguageModel.isApiAvailable()) {
                        console.warn('ghci: Prompt API not available; cannot start model download now');
                        return;
                    }

                    const availability = await LocalLanguageModel.availability();

                    if (availability === 'unavailable') {
                        console.warn('ghci: model unavailable on this device');
                    } else if (availability === 'downloadable' || availability === 'downloading' || availability === 'available') {
                        try {
                            const session = await LocalLanguageModel.createSession({
                                monitor: m => {
                                    m.addEventListener('downloadprogress', event => {
                                        if (event && event.total) {
                                            const percentageComplete = Math.round((event.loaded / event.total) * 100);
                                            console.log('ghci: model download', percentageComplete + '%');
                                        }
                                    });
                                }
                            });
                            LocalLanguageModel.destroy(session);
                        } catch (e) {
                            console.error('ghci: failed to create model session', e);
                        }
                    }
                } finally {
                    try {
                        chrome.storage.local.set({ ghci_start_download: false }, () => {
                            console.log('ghci: cleared start download flag');
                        });
                    } catch (e) {
                        console.error('ghci: failed to clear flag', e);
                    }
                }
            });
        } catch (e) {
            console.error('ghci: maybeStartModelDownload error', e);
        }
    }
}

export default UIManager;
