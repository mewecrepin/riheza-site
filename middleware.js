// Site public rihezastore.com : aucune page n'est protégée.
// Ce fichier remplace un middleware.js envoyé ici par erreur (celui de l'espace commerciaux).
// Il ne s'applique à aucune adresse réelle du site : tout reste public.
export const config = { matcher: ['/__aucune-page__'] };
export default function middleware() {}
