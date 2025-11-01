function queryActiveTab(callback) {
    try {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (!tabs || !tabs.length) return callback(new Error('No active tab'));
            return callback(null, tabs[0]);
        });
    } catch (e) {
        callback(e);
    }
}

function sendToActiveTab(message, callback) {
    queryActiveTab((err, tab) => {
        if (err) return callback(err);
        chrome.tabs.sendMessage(tab.id, message, (resp) => {
            const lastErr = chrome.runtime.lastError;
            if (lastErr) return callback(lastErr);
            callback(null, resp);
        });
    });
}

function updateStatusText(text) {
    const el = document.getElementById('ghci-status-text');
    if (el) el.textContent = text;
}

function setButtonsEnabled(enabled) {
    document.getElementById('ghci-btn-x').disabled = !enabled;
}

function setButtonDisabled(buttonId, disabled) {
    const btn = document.getElementById(buttonId);
    if (btn) {
        btn.disabled = disabled;
        if (disabled) {
            btn.style.opacity = '0.5';
            btn.style.cursor = 'not-allowed';
        } else {
            btn.style.opacity = '1';
            btn.style.cursor = 'pointer';
        }
    }
}

// Track open windows
let minifyWindowOpen = false;

function checkStatus() {
    updateStatusText('Checking...');
    setButtonsEnabled(false);
    sendToActiveTab({ type: 'CHECK_LLM_STATUS' }, (err, resp) => {
        if (err) {
            updateStatusText('No content script or error');
            console.warn('popup checkStatus error', err);
            return;
        }

        if (!resp || !resp.status) {
            updateStatusText('unknown');
            return;
        }

        const s = resp.status;
        if (s === 'api-unavailable') {
            updateStatusText('Prompt API not available');
            setButtonsEnabled(false);
        } else if (s === 'unavailable') {
            updateStatusText('Model unavailable on device');
            setButtonsEnabled(false);
        } else if (s === 'downloadable' || s === 'downloading') {
            updateStatusText('Downloading...');
            setButtonsEnabled(false);
        } else if (s === 'available') {
            updateStatusText('Available');
            setButtonsEnabled(true);
        } else if (s === 'error') {
            updateStatusText('Error');
            setButtonsEnabled(false);
        } else {
            updateStatusText(String(s));
            setButtonsEnabled(false);
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const btnX = document.getElementById('ghci-btn-x');

    btnX.addEventListener('click', () => {
        setButtonsEnabled(false);
        sendToActiveTab({ type: 'PERFORM_X' }, (err) => {
            if (err) console.warn('PERFORM_X failed', err);
            checkStatus();
        });
    });

    // Brainstorm button removed

    checkStatus();

    // Poll for status while popup open
    const interval = setInterval(checkStatus, 2000);
    window.addEventListener('unload', () => clearInterval(interval));

    // Listen for messages from content script about window state
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
        if (msg.type === 'MINIFY_WINDOW_OPENED') {
            minifyWindowOpen = true;
            setButtonDisabled('ghci-btn-x', true);
        } else if (msg.type === 'MINIFY_WINDOW_CLOSED') {
            minifyWindowOpen = false;
            setButtonDisabled('ghci-btn-x', false);
        }
    });
});
