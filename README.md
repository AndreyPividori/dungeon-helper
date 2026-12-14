# Dungeon Helper · Aion 2

Pense-bête des mécaniques de donjon pour Aion 2. On choisit le donjon, puis le boss, et chaque mécanique tient en une ligne : ce qu'il faut faire. Le bouton ▶ déroule l'animation et les étapes.

Contenu actuel : **Berceau de Nihility** (Bakarma, Veltiras, Valkan) et **Nid de Dramata mourant** (à venir).

## Installer

1. Ouvre la [dernière version](https://github.com/AndreyPividori/dungeon-helper/releases/latest) et télécharge **DungeonHelper-Setup-….exe** (section *Assets*).
2. Lance le fichier. Windows peut afficher un écran bleu « Windows a protégé votre ordinateur » parce que l'app n'est pas signée : clique sur **Informations complémentaires**, puis **Exécuter quand même**.
3. L'app s'installe toute seule et s'ouvre. Elle a un raccourci sur le bureau et dans le menu Démarrer. Pas besoin de droits administrateur.

**Les mises à jour sont automatiques.** Les nouvelles mécas arrivent au lancement. Une nouvelle version de l'app se télécharge en arrière-plan et s'installe à la fermeture. Un bouton vert ↻ en haut permet de l'installer tout de suite.

## Utiliser

- **Trois tailles** : une ligne ▭, pense-bête ▯, grande fenêtre ⤢. Les boutons sont en haut de la fenêtre.
- **▶ sur une mécanique** : l'animation passe 3 fois, avec pause, ralenti et plein écran, puis les étapes s'affichent.
- **Normal / Hard** en haut : les mécas propres au Hard sont masquées en Normal.
- **Ctrl+Alt+D** affiche ou masque l'app, même en jeu. Le raccourci se change dans les réglages.
- **Clavier** : Échap pour revenir, 1 à 9 pour choisir, ← → pour passer au boss suivant (ou à la méca suivante en mode une ligne).
- **Au-dessus du jeu** : il faut le jeu en *fenêtré sans bordure*. Tu choisis dans les réglages quelles tailles restent au premier plan.
- **Discord** : glisse une animation depuis l'app dans Discord pour la partager. « Copier pour Discord » donne le texte du boss déjà mis en forme.

Pour désinstaller : Paramètres Windows > Applications > Dungeon Helper > Désinstaller.

---

## Mettre à jour (mainteneur)

- **Contenu (mécas, synthèses, GIF)** :
  1. Modifier `src/data/builtin.json` et `src/media/`.
  2. Lancer `npm run content -- --bump`.
  3. Pousser sur `main`.

  Les apps installées le récupèrent au lancement suivant, avec quelques minutes de cache GitHub. Si le contenu a besoin d'une version plus récente de l'app, mettre à jour `minApp` dans `builtin.json`.
- **Nouvelle version de l'app** :
  1. Changer `version` dans `package.json` et pousser.
  2. Créer le tag correspondant : `git tag v2.3.0 && git push --tags`.

  GitHub Actions construit l'installateur sous Windows et publie la release. Les apps se mettent à jour toutes seules.
- **Animations** : elles sont générées par les scripts de `tools/gifs/` (Python, cairo, ffmpeg à 20 i/s), puis ralenties de 25 % avec `python3 tools/gif_retime.py 1.3333 src/media/*.gif`.
- **Développement** : `npm install` puis `npm start`.

Auteur : Riu - Unholy (Zemurru EU)
