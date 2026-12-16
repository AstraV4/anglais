# Phrasé

Appli pour apprendre l'anglais avec de vraies phrases, du niveau A1 au C2.

## Ce qu'il y a dedans

- `public/index.html` : toute l'appli (une seule page)
- `public/words.json` : les 5 533 mots les plus fréquents, avec traduction et niveau
- `public/grammar.json` : 36 leçons de grammaire
- `public/extras.json` : verbes irréguliers, phrasal verbs, expressions, thèmes
- `public/texts.json` : les textes en plus (les 6 premiers sont dans index.html)
- `server.js` : petit serveur Node sans dépendance

## Mettre en ligne sur Railway

1. Mets tous ces fichiers dans un dépôt GitHub (en gardant le dossier `public`).
2. Sur Railway : New Project → Deploy from GitHub repo → choisis le dépôt.
3. Railway lance `npm start` tout seul. Dans Settings → Networking, clique sur Generate Domain, ou ajoute ton propre domaine.

## Activer le tuteur IA (facultatif)

Sans clé, tout marche sauf le tuteur (conversation, correction des textes, textes sur un sujet au choix, traduction des mots absents de la liste).

Pour l'activer, ajoute dans Railway → Variables :

- `ANTHROPIC_API_KEY` = ta clé API (console.anthropic.com). Ne la mets jamais dans le code ni sur GitHub.
- `AI_MODEL` (facultatif) = le modèle à utiliser, `claude-haiku-5-5` par défaut.
- `AI_LIMIT_PER_HOUR` (facultatif) = nombre de demandes par heure et par visiteur, 60 par défaut.

L'API est payante à l'usage : surveille ta consommation dans la console.

## Bon à savoir

- La progression de chacun est gardée dans son navigateur (sur son appareil).
- L'audio utilise la voix du navigateur. Le micro (« Répète après la voix ») marche dans Chrome, Edge et Safari.

## Tester sur ton ordinateur

```
node server.js
```

puis ouvre http://localhost:3000
