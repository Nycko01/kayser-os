# Décisions d'architecture

| # | Décision | Raison |
|---|---|---|
| 1 | Serveur local sur le Mac, interface web (React + Vite) | Le Mac est allumé 90 % du temps ; zéro coût |
| 2 | iPhone : web app installée (PWA), copie hors ligne | Consultation sans le Mac ; pas de compte Apple Developer |
| 3 | Synchronisation par le Wi-Fi maison, à la demande (fenêtre de 5 min, code d'appairage) | Serveur invisible sur les autres réseaux |
| 4 | HTTPS local (certificat mkcert installé sur l'iPhone) | Obligatoire pour le mode hors ligne sur iOS |
| 5 | SQLite (`node:sqlite`, natif) | Un seul utilisateur, un seul fichier, aucune dépendance |
| 6 | Python pour les exports xlsx / pptx / pdf | Réutilise le pipeline de reporting existant |
| 7 | Modifications iPhone = propositions validées une à une sur le Mac | Le Mac reste maître ; conflits signalés |
| 8 | Allergènes et identifiants plateforme : non modifiables depuis l'iPhone | Dimension légale / clé des rapports |
| 9 | Codes SIM/PIN/PUK chiffrés (AES-256-GCM, clé dans le Trousseau), jamais sur l'iPhone | Données d'accès |
| 10 | Journal en lecture seule ; suppression interdite (archivage) | Traçabilité |
| 11 | GitHub (privé) = code uniquement ; données sur le Mac + sauvegarde chiffrée sur clé USB | Données conservées exclusivement par l'utilisateur |

## Feuille de route
0. Fondations ← *en cours*
1. Référentiel boutiques + recherche
2. iPhone + synchronisation
3. Produits et fiches techniques
4. Reporting Deliveroo intégré
5. Justifications, contrats, photos, partenaires B2B, contacts
