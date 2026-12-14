# Règles du projet Kayser-OS (pour Claude)

- Langue : français partout (code commenté en français, messages, interface).
- Ne jamais lire, afficher ou copier le contenu de `data/` sans demande explicite de l'utilisateur.
- Ne jamais ajouter une dépendance npm ou pip sans l'avoir proposée et fait valider.
- Ne jamais rien envoyer sur le réseau ; aucun service en ligne, aucune dépense.
- Toute écriture en base passe par `avecSource()` (scripts/lib/db.mjs) pour que le journal soit correct.
- Ne jamais désactiver un déclencheur de garde-fou (journal, suppression, identifiants, secrets).
- Codes postaux et téléphones : toujours du texte, jamais des nombres.
- Avant de livrer : `npm run db:check` doit afficher « Tout est conforme ».
