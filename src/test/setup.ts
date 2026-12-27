import '@testing-library/jest-dom/vitest';

// jsdom no lo implementa; las listas desplegables lo usan al moverse con el teclado.
if (typeof Element !== 'undefined') Element.prototype.scrollIntoView ??= () => {};
