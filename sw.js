// Service worker mínimo: no cachea nada todavía, solo habilita que el
// navegador ofrezca "Instalar app". Se puede sumar cache offline más adelante.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", () => self.clients.claim());
self.addEventListener("fetch", () => {});
