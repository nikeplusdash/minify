const LocalLanguageModel = {
    isApiAvailable() {
        return typeof window !== 'undefined' && typeof window.LanguageModel !== 'undefined';
    },
    async availability() {
        if (!this.isApiAvailable()) throw new Error('Prompt API not available');
        return await window.LanguageModel.availability();
    },
    async createSession(options = {}) {
        if (!this.isApiAvailable()) throw new Error('Prompt API not available');
        return await window.LanguageModel.create(options);
    },
    async prompt(session, input, options = {}) {
        if (!session) throw new Error('Session required');
        return await session.prompt(input, options);
    },
    promptStreaming(session, input, options = {}) {
        if (!session) throw new Error('Session required');
        return session.promptStreaming(input, options);
    },
    destroy(session) {
        try {
            if (!session) return;
            if (typeof session.destroy === 'function') session.destroy();
            if (session.signal && typeof session.signal.abort === 'function') session.signal.abort();
        } catch (e) {
            console.error(e);
        }
    }
};

export default LocalLanguageModel;
