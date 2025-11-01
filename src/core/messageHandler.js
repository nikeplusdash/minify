import LocalLanguageModel from '../llm/LocalLanguageModel.js';
import Handlers from './handlers.js';

function registerMessageHandlers() {
    if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.onMessage) return;

    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
        if (!msg || !msg.type) return;

        if (msg.type === 'CHECK_LLM_STATUS') {
            (async () => {
                try {
                    if (!LocalLanguageModel.isApiAvailable()) {
                        sendResponse({ status: 'api-unavailable' });
                        return;
                    }
                    const availability = await LocalLanguageModel.availability();
                    sendResponse({ status: availability });
                } catch (e) {
                    console.error('messageHandler CHECK_LLM_STATUS error', e);
                    sendResponse({ status: 'error', error: String(e) });
                }
            })();
            return true; // indicate async response
        }

        if (msg.type === 'PERFORM_X') {
            try {
                // Minify
                Handlers.handleMinify();
                sendResponse({ ok: true });
            } catch (e) {
                sendResponse({ ok: false, error: String(e) });
            }
            return false;
        }

        if (msg.type === 'PERFORM_Y') {
            try {
                // Get selection or active input for initial prompt
                const selection = (window.getSelection && window.getSelection().toString()) || '';
                const active = document.activeElement;
                let activeValue = '';
                if (active && (active.tagName === 'TEXTAREA' || (active.tagName === 'INPUT' && /text|search|url|tel|email/i.test(active.type)))) {
                    activeValue = active.value || '';
                }
                const initial = selection || activeValue || '';

                // Fallback: copy initial prompt to clipboard
                try {
                    if (initial && initial.length > 0) {
                        navigator.clipboard.writeText(initial).then(() => {
                            sendResponse({ ok: true, applied: 'clipboard' });
                        }).catch((err) => {
                            sendResponse({ ok: false, error: String(err) });
                        });
                        return true; // async response
                    } else {
                        sendResponse({ ok: true, applied: 'none' });
                    }
                } catch (e) {
                    sendResponse({ ok: false, error: String(e) });
                }
            } catch (e) {
                sendResponse({ ok: false, error: String(e) });
            }
            return false;
        }

        if (msg.type === 'APPLY_FINAL_PROMPT') {
            try {
                const finalPrompt = msg.prompt;
                if (!finalPrompt) {
                    sendResponse({ ok: false, error: 'No prompt provided' });
                    return false;
                }

                // Try to apply to selection first
                const selection = window.getSelection && window.getSelection();
                if (selection && selection.toString() && selection.rangeCount > 0) {
                    const range = selection.getRangeAt(0);
                    range.deleteContents();
                    range.insertNode(document.createTextNode(finalPrompt));
                    selection.removeAllRanges();
                    sendResponse({ ok: true, applied: 'selection' });
                    return false;
                }

                // Try to apply to active input
                const active = document.activeElement;
                if (active && (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT')) {
                    active.value = finalPrompt;
                    // Dispatch input event for frameworks
                    const inputEvent = new Event('input', { bubbles: true });
                    active.dispatchEvent(inputEvent);
                    sendResponse({ ok: true, applied: 'input' });
                    return false;
                }

                // Fallback to clipboard
                navigator.clipboard.writeText(finalPrompt).then(() => {
                    sendResponse({ ok: true, applied: 'clipboard' });
                }).catch(() => {
                    sendResponse({ ok: false, error: 'Failed to apply prompt' });
                });
                return true; // async response
            } catch (e) {
                sendResponse({ ok: false, error: String(e) });
            }
            return false;
        }
    });
}

export default registerMessageHandlers;
