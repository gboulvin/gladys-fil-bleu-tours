# Fil Bleu Tours

Prochains départs des trams et bus Fil Bleu à Tours

Suivez dans Gladys les arrêts du réseau **Fil Bleu** (Tours) : minutes avant le prochain tram ou bus, sur un tableau de bord, dans vos scènes ou à l'oral. Les données sont l'open data public du Syndicat des mobilités de Touraine (horaires GTFS et flux temps réel) : ni compte ni clé d'API. L'intégration passe par Internet (cloud) et ne concerne que le réseau Fil Bleu.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Fil Bleu Tours** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** de l'intégration :

- **Arrêts** : les noms des arrêts à suivre, séparés par des virgules (par exemple `Jean Jaurès, Gare de Tours`). Les accents et la casse n'ont pas d'importance ; un nom exact est préféré, sinon l'arrêt dont le nom contient le texte. Un appareil est créé par arrêt, avec tous ses quais et directions.
- **Lignes** (facultatif) : ne garder que certaines lignes, par exemple `A, 5`. Vide = toutes les lignes.
- **Seuil d'alerte** : nombre de minutes avant l'arrivée à partir duquel le déclencheur _Départ imminent_ se produit (5 par défaut).

Enregistrez, puis utilisez **Tester la connexion** : elle liste les arrêts trouvés et ceux qui ne correspondent à rien. Les horaires (environ 9 Mo) sont téléchargés au premier démarrage et conservés un jour dans les données de l'intégration.

## Utilisation

Chaque arrêt est un appareil à trois valeurs, rafraîchies chaque minute :

- **Prochain départ dans** et **Départ suivant dans** : minutes (historique conservé). Sans passage à venir, elles gardent leur dernière valeur.
- **Prochain départ** : texte du type `A → Vaucanson (3 min)`, ou `No departure`.

## Scènes et tableaux de bord

- **Déclencheur « Départ imminent »** : se produit une fois par véhicule quand il est à _seuil d'alerte_ minutes ou moins d'un arrêt suivi. Filtres : arrêt et ligne. Variables : `station`, `line`, `destination`, `minutes`.
- **Action « Obtenir les prochains passages »** : lit les passages d'un arrêt (éventuellement limités à certaines lignes) et renvoie `found`, `next_minutes`, `next_line`, `next_destination`, `following_minutes` (`-1` si aucun) et `summary`, pour les actions suivantes de la scène, par exemple un message vocal.
- **Widget « Prochains passages »** : une carte de tableau de bord listant les prochains véhicules de vos arrêts avec un badge en minutes (rouge à 2 min ou moins, orange jusqu'à 5), et un bouton d'actualisation.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-fil-bleu-tours/issues).
