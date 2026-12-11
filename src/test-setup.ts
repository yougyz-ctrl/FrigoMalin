// Filet anti-réseau de Vitest (lab 4.3, lot 0 ; skill openfoodfacts-api, « Filet Vitest ») :
// aucun test n'appelle le réseau. Le client Open Food Facts reçoit un faux fetch par injection ;
// un appel oublié au fetch global échoue donc ici au lieu de partir sur Internet.
const networkBlocked: typeof globalThis.fetch = () => {
  throw new Error('réseau interdit en test : injectez un faux fetch')
}

globalThis.fetch = networkBlocked
