chrome.runtime.onInstalled.addListener(details => {
    try {
        chrome.storage.local.set({ ghci_start_download: true }, () => {
            console.log('ghci: marked first install to trigger model download on next page load');
        });
    } catch (e) {
        console.error('ghci: error setting install flag', e);
    }
});