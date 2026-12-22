import interLatinVariableFont from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';

const FONT_STACK = "'Inter Variable', 'InterVariable', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif";

export const standalonePrintTypography = `@font-face{font-family:'Inter Variable';font-style:normal;font-display:swap;font-weight:100 900;src:url('${interLatinVariableFont}') format('woff2-variations')}body{font-family:${FONT_STACK};font-size:14px;font-weight:420;line-height:1.5}`;
