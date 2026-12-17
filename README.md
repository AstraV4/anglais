# Tournure

Appli pour apprendre l'anglais en jouant, du niveau A1 au C2 : parcours, cœurs, XP, série de jours, mini-jeux, textes bilingues, 5 533 mots, 36 leçons de grammaire et comptes pour garder sa progression sur tous ses appareils.

## Contenu

- `public/index.html` : toute l'appli
- `public/words.json` : les 5 533 mots les plus fréquents (traduction + niveau)
- `public/grammar.json` : 36 leçons, chaque question traduite et expliquée
- `public/extras.json` : verbes irréguliers, phrasal verbs, expressions, thèmes, faux amis
- `public/texts.json` : 24 textes avec la traduction de chaque phrase
- `server.js` : serveur Node sans dépendance (site + comptes + tuteur IA)

## Mettre en ligne sur Railway

1. Mets tous ces fichiers dans un dépôt GitHub (garde le dossier `public`).
2. Railway → New Project → Deploy from GitHub repo → choisis le dépôt. Il lance `npm start` tout seul.
3. **Important pour les comptes** : ajoute un volume, sinon les comptes sont effacés à chaque mise à jour.
   - Dans le service : clic droit (ou Settings) → **Attach Volume**, chemin de montage : `/data`
   - Dans **Variables**, ajoute `DATA_DIR` = `/data`
4. Conseillé : ajoute aussi `SESSION_SECRET` = une longue suite de caractères au hasard (au moins 32). Ne la partage jamais.
5. Settings → Networking → Generate Domain, ou ton propre domaine.

## Tuteur IA (facultatif)

Sans clé, tout marche sauf le tuteur (conversation, correction des textes, textes sur un sujet au choix, mots absents de la liste).

Variables Railway :
- `ANTHROPIC_API_KEY` : ta clé API (console.anthropic.com). Jamais dans le code ni sur GitHub.
- `AI_MODEL` (facultatif) : `claude-haiku-5-5` par défaut.
- `AI_LIMIT_PER_HOUR` (facultatif) : demandes par heure et par visiteur, 60 par défaut.

L'API est payante à l'usage : surveille ta consommation dans la console.

## Comptes

- Inscription avec un pseudo et un mot de passe (8 caractères minimum). Pas d'e-mail : un mot de passe oublié ne peut pas être récupéré, mais on peut le changer depuis le profil quand on est connecté.
- Les mots de passe sont chiffrés (scrypt) ; la session est un cookie signé, valable 6 mois.
- La progression est enregistrée dans `DATA_DIR/states/`, les comptes dans `DATA_DIR/users.json`. Sauvegarde ce dossier de temps en temps.

## Tester sur ton ordinateur

```
node server.js
```

puis ouvre http://localhost:3000
