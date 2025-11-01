import { ELEMENT_IDS, DESIGN_TOKENS } from './styles.js';

class UIButton {
    constructor(label, onClick) {
        this.label = label;
        this.onClick = onClick;
        this.element = null;
    }

    render() {
        const button = document.createElement('button');
        button.type = 'button'; // Explicitly set type to prevent form submission
        button.textContent = this.label;
        button.addEventListener('click', (e) => this.onClick(e));
        this.element = button;
        return button;
    }

    destroy() {
        if (this.element) {
            this.element.removeEventListener('click', this.onClick);
            this.element.remove();
            this.element = null;
        }
    }

    setDisabled(value) {
        if (!this.element) return;
        this.element.disabled = !!value;
    }
}

export default UIButton;
