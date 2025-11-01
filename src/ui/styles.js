const DESIGN_TOKENS = {
  colors: {
    primary: '#0b1020',
    secondary: '#0f1724',
    surface: '#0b1220',
    border: 'rgba(255, 255, 255, 0.06)',
    shadow: 'rgba(2,6,23,0.6)',
    text: '#e6eef8',
    muted: '#98a0b3',
    accent: '#7c5cff',
    hover: 'rgba(255,255,255,0.03)',
  },
  spacing: {
    xs: '4px',
    sm: '6px',
    md: '8px',
    lg: '12px',
    xl: '16px',
  },
  borderRadius: '8px',
  fontFamily: 'Gabarito, Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial',
  zIndex: {
    container: 2147483647,
  },
};

const ELEMENT_IDS = {
  container: 'ghci-btn-container',
  styleTag: 'ghci-injected-styles',
};

const CSS_RULES = {
  fontImport: `@import url('https://fonts.googleapis.com/css2?family=Gabarito:wght@400;700&display=swap');`,
  container: `
    #${ELEMENT_IDS.container} {
      display: flex;
      gap: ${DESIGN_TOKENS.spacing.md};
      align-items: center;
      padding: ${DESIGN_TOKENS.spacing.sm};
      z-index: ${DESIGN_TOKENS.zIndex.container};
      background: linear-gradient(180deg, ${DESIGN_TOKENS.colors.surface}, ${DESIGN_TOKENS.colors.secondary});
      border-radius: ${DESIGN_TOKENS.borderRadius};
      margin: ${DESIGN_TOKENS.spacing.sm};
      box-shadow: 0 6px 18px ${DESIGN_TOKENS.colors.shadow};
      font-family: ${DESIGN_TOKENS.fontFamily};
      color: ${DESIGN_TOKENS.colors.text};
    }
  `,
  button: `
    #${ELEMENT_IDS.container} button {
      padding: ${DESIGN_TOKENS.spacing.sm} ${DESIGN_TOKENS.spacing.md};
      border: 1px solid transparent;
      border-radius: ${DESIGN_TOKENS.borderRadius};
      background: linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0.01));
      color: ${DESIGN_TOKENS.colors.text};
      cursor: pointer;
      font-family: ${DESIGN_TOKENS.fontFamily};
      font-size: 14px;
      transition: background 0.12s ease, transform 0.06s ease;
      box-shadow: 0 1px 0 rgba(255,255,255,0.02) inset;
      backdrop-filter: blur(6px);
    }
    #${ELEMENT_IDS.container} button:hover {
      background: ${DESIGN_TOKENS.colors.hover};
      transform: translateY(-1px);
    }
    #${ELEMENT_IDS.container} button:disabled {
      opacity: 0.45;
      cursor: not-allowed;
      transform: none;
    }
  `,
  iconButton: `
    /* Icon button */
    #${ELEMENT_IDS.container} .icon-button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      background: transparent;
      border: none;
      color: ${DESIGN_TOKENS.colors.text};
      cursor: pointer;
      padding: 6px 8px;
      border-radius: 8px;
    }
    #${ELEMENT_IDS.container} .icon-button svg { width: 16px; height: 16px; stroke: currentColor; }
    #${ELEMENT_IDS.container} .icon-button:hover { background: rgba(255,255,255,0.02); }
  `,
};

function injectStyles() {
  if (document.getElementById(ELEMENT_IDS.styleTag)) return;

  const styleElement = document.createElement('style');
  styleElement.id = ELEMENT_IDS.styleTag;
  styleElement.textContent = Object.values(CSS_RULES).join('\n');

  (document.head || document.documentElement).appendChild(styleElement);
}

export { DESIGN_TOKENS, ELEMENT_IDS, CSS_RULES, injectStyles };
