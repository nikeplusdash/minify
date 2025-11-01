/**
 * Button Injector for ChatGPT and Gemini
 * Injects custom buttons into the input areas of supported AI chat platforms
 */

import UIButton from './ui/UIButton.js';
import Handlers from './core/handlers.js';

class ButtonInjector {
    constructor() {
        this.injectedButtons = new Map();
        this.observer = null;
        this.platform = this.detectPlatform();
    }

    /**
     * Detect which platform we're on
     */
    detectPlatform() {
        const hostname = window.location.hostname;
        if (hostname.includes('chatgpt.com') || hostname.includes('openai.com')) {
            return 'chatgpt';
        } else if (hostname.includes('gemini.google.com')) {
            return 'gemini';
        }
        return null;
    }

    /**
     * Initialize the injector
     */
    init() {
        if (!this.platform) {
            console.log('ButtonInjector: Not on a supported platform');
            return;
        }

        console.log(`ButtonInjector: Detected platform - ${this.platform}`);

        // Initial injection attempt
        this.injectButtons();

        // Watch for DOM changes to handle dynamic content
        this.startObserver();
    }

    /**
     * Find the textarea based on platform-specific selectors
     */
    findTextarea() {
        if (this.platform === 'chatgpt') {
            return this.findChatGPTTextarea();
        } else if (this.platform === 'gemini') {
            return this.findGeminiTextarea();
        }
        return null;
    }

    /**
     * Find ChatGPT textarea
     * Structure: form element's non-hidden div child > div > div, then find textarea
     */
    findChatGPTTextarea() {
        const forms = document.querySelectorAll('form');

        for (const form of forms) {
            // Find non-hidden div children
            const divs = Array.from(form.children).filter(
                child => child.tagName === 'DIV' &&
                    child.style.display !== 'none' &&
                    !child.hidden
            );

            for (const div of divs) {
                // Navigate through div > div structure
                const innerDiv = div.querySelector('div > div');
                if (innerDiv) {
                    const textarea = innerDiv.querySelector('textarea');
                    if (textarea) {
                        return textarea;
                    }
                }
            }
        }

        return null;
    }

    /**
     * Find Gemini textarea
     * Structure: <input-area-v2> tag -> div > div
     * The actual editable content may be a <textarea>, a contenteditable element, or
     * a Quill-style editor where the text lives in a <p class="ql-editor ...">.
     * We return the most appropriate element to focus/apply text to.
     */
    findGeminiTextarea() {
        const inputAreas = document.querySelectorAll('input-area-v2');

        for (const inputArea of inputAreas) {
            // Prefer a native textarea if present
            const ta = inputArea.querySelector('div > div > div textarea');
            if (ta) return ta;

            // Prefer a contenteditable element (Quill/editor root)
            const ce = inputArea.querySelector('div > div [contenteditable="true"]');
            if (ce) return ce;

            // Fallback: Quill sometimes places text inside a p.ql-editor element
            const ql = inputArea.querySelector('div > div .ql-editor, div > div p.ql-editor, div > div p.new-input-ui');
            if (ql) return ql;
        }

        return null;
    }

    /**
     * Find or create button container near textarea
     */
    getButtonContainer(textarea) {
        const containerId = 'ghci-injected-buttons';

        // Check if container already exists
        let container = document.getElementById(containerId);
        if (container) {
            return container;
        }

        // Create new container
        container = document.createElement('div');
        container.id = containerId;
        container.style.cssText = `
            display: flex;
            gap: 8px;
            padding: 8px;
            flex-wrap: wrap;
            align-items: center;
        `;

        // Insert container near the textarea.
        // For Gemini we want it inside the input-area-v2 -> div > div element if possible.
        const inputArea = textarea.closest && textarea.closest('input-area-v2');
        if (inputArea) {
            const target = inputArea.querySelector('div > div');
            if (target) {
                target.appendChild(container);
                return container;
            }
        }

        const parent = textarea.closest('form') || textarea.parentElement;
        if (parent) {
            // Try to insert before the textarea's container
            const textareaContainer = textarea.parentElement;
            if (textareaContainer) {
                textareaContainer.insertAdjacentElement('beforebegin', container);
            } else {
                parent.appendChild(container);
            }
        }

        return container;
    }

    /**
     * Inject buttons into the platform
     */
    injectButtons() {
        const textarea = this.findTextarea();

        if (!textarea) {
            console.log('ButtonInjector: Textarea not found yet');
            return;
        }

        // Check if we already injected for this textarea
        if (this.injectedButtons.has(textarea)) {
            return;
        }

        console.log('ButtonInjector: Found textarea, injecting buttons');

        const container = this.getButtonContainer(textarea);

        // Create buttons
        const minifyButton = new UIButton('Minify', (e) => {
            // Prevent form submission
            if (e) {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
            }

            // Focus the textarea/contenteditable and ensure it's the active element
            try {
                const focusTarget = textarea.closest && (textarea.closest('[contenteditable="true"]') || textarea.closest('.ql-editor')) || textarea;
                try { focusTarget.focus && focusTarget.focus(); } catch (e) { }
                try { focusTarget.click && focusTarget.click(); } catch (e) { }
                // if element is not natively focusable, try to set selection
                try {
                    if (focusTarget && focusTarget.isContentEditable) {
                        const range = document.createRange();
                        range.selectNodeContents(focusTarget);
                        range.collapse(false);
                        const sel = window.getSelection();
                        sel.removeAllRanges();
                        sel.addRange(range);
                    }
                } catch (err) { /* ignore */ }
            } catch (err) {
                console.error('Failed to focus textarea/contenteditable:', err);
            }

            // Small delay to ensure focus/selection takes effect
            setTimeout(() => {
                Handlers.handleMinify();
            }, 60);

            return false;
        });

        // Render buttons
        const minifyEl = minifyButton.render();

        // Additional attributes to prevent form submission
        minifyEl.setAttribute('type', 'button');
        minifyEl.setAttribute('onclick', 'return false;');

        // Style buttons for inline display
        [minifyEl].forEach(btn => {
            btn.style.cssText = `
                padding: 6px 12px;
                border-radius: 6px;
                border: 1px solid #d1d5db;
                background: white;
                color: #374151;
                font-size: 14px;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.2s;
            `;
            btn.addEventListener('mouseenter', () => {
                btn.style.background = '#f3f4f6';
                btn.style.borderColor = '#9ca3af';
            });
            btn.addEventListener('mouseleave', () => {
                btn.style.background = 'white';
                btn.style.borderColor = '#d1d5db';
            });
        });

        // Add to container
        container.appendChild(minifyEl);

        // Store buttons
        this.injectedButtons.set(textarea, [minifyButton]);

        console.log('ButtonInjector: Buttons injected successfully');
    }

    /**
     * Start observing DOM changes
     */
    startObserver() {
        if (this.observer) {
            return;
        }

        this.observer = new MutationObserver((mutations) => {
            // Throttle injection attempts
            if (!this._injectionTimeout) {
                this._injectionTimeout = setTimeout(() => {
                    this.injectButtons();
                    this._injectionTimeout = null;
                }, 500);
            }
        });

        this.observer.observe(document.body, {
            childList: true,
            subtree: true
        });

        console.log('ButtonInjector: Started DOM observer');
    }

    /**
     * Stop observing and cleanup
     */
    destroy() {
        if (this.observer) {
            this.observer.disconnect();
            this.observer = null;
        }

        // Cleanup injected buttons
        this.injectedButtons.forEach((buttons) => {
            buttons.forEach(button => button.destroy());
        });
        this.injectedButtons.clear();

        // Remove container
        const container = document.getElementById('ghci-injected-buttons');
        if (container) {
            container.remove();
        }
    }
}

// Auto-initialize if on supported platform
let injector = null;

function initInjector() {
    const platform = window.location.hostname;
    if (platform.includes('chatgpt.com') ||
        platform.includes('openai.com') ||
        platform.includes('gemini.google.com')) {

        injector = new ButtonInjector();

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => injector.init());
        } else {
            injector.init();
        }
    }
}

initInjector();

export default ButtonInjector;
