---
name: presenting-a-proposal
description: Présenter à un humain une proposition à valider (spec de use case, plan, revue, changement de méthode) pour qu'il la lise en deux minutes : ses décisions d'abord, un exemple réel dessiné, ce qui casse, le détail replié. À utiliser chaque fois qu'une proposition attend le feu vert d'un humain.
---

# Présenter une proposition

Une proposition est faite pour qu'un humain **décide**, pas pour qu'il valide en bloc ce que l'IA a écrit : « l'IA pose les questions, les humains décident ». Le lecteur survole ; ce qu'il doit trancher passe donc avant tout le reste, et le détail qui ne sert qu'aux agents reste replié.

Sources : Thomas Pierrain, *The hardest part begins when it works* (2026 : le vrai risque de l'IA agentique est la passivité) ; l'output style *extended-mind* de Josian Chevalier (pyramide inversée, un seul niveau de détail, dessiner d'abord sur un cas réel) ; les pratiques des *product builders* (la relecture humaine va aux choix coûteux à défaire, un exemple réel vaut mieux qu'une description).

## Le format

Deux étages. Le premier tient en un écran (environ 350 mots) et se lit ; le second est replié (`<details>`) et ne se relit pas.

```
── à lire ──────────────────────────────────────────────
1. Titre                 le résultat pour l'utilisateur, pas le nom technique
2. Une phrase en gras    tout le sujet
3. 🟦 À toi de décider (n)   tableau : question · je propose · autre option
4. Ce que voit l'utilisateur  schéma Mermaid sur un exemple réel + tableau des cas
5. ⚠ Ce qui casse        migrations, déconnexions, risques de déploiement
6. Hors périmètre        une ligne
── replié ──────────────────────────────────────────────
7. Déjà tranché (n)      une ligne par décision, avec sa date
8. Pour les agents       modèle, API, glossaire, scénarios Gherkin
```

Règles :

1. **Décisions d'abord.** Chaque question ouverte a ma recommandation en gras et l'autre option, en une ligne. Pas de question, pas de section : on écrit « Rien à décider ». Une question qui change le but de l'humain passe aussi en carte de décision.
2. **Un seul niveau de détail à lire.** Le niveau en dessous est replié, avec un compteur qui dit ce qu'il cache (« Déjà tranché (4 points, rien à relire) », « Pour les agents (11 scénarios) »), pour que rien ne soit caché sans le dire.
3. **Dessiner d'abord, sur un cas réel.** Un schéma [Mermaid](https://mermaid.js.org/) (bloc `mermaid` : `flowchart` pour un parcours d'écran en écran, `stateDiagram-v2` pour les états d'un agrégat), ou un tableau, avec de vraies valeurs (noms, dates, montants), puis des mots seulement pour ce que le dessin ne montre pas. Un nœud par écran ou par état, quelques lignes chacun : le schéma montre l'enchaînement, la maquette du designer montre la mise en page. Pas de croquis ASCII de plusieurs écrans, illisible une fois la largeur ou la police changée. Le schéma reste du texte dans le Markdown, jamais exporté en image PNG ou SVG ; ses libellés sont du texte simple, sans balise HTML (`<b>`) que le rendu n'affiche pas, `<br/>` excepté pour couper une ligne.
4. **⚠ avant ce qui casse ou ce qui coûte à défaire** (schéma de base, données, sessions, configuration de déploiement).
5. **Les termes du projet, définis à leur première apparition** quand le lecteur ne les a pas sous les yeux.
6. **Les scénarios suivent le skill `writing-bdd-scenarios`** (Gherkin `Feature` → `Rule` → `Example`, un titre par exemple, une étape par ligne, refus nommés par leur erreur du domaine) : ce skill ne redéfinit pas leur format. Dans une proposition, ils vont au second étage, dans un bloc `gherkin`.
7. **Une révision ne renvoie que ce qui change** : le diff (ligne retirée, ligne ajoutée), jamais le document entier.
8. **Le message qui accompagne la proposition** commence par ce que l'humain doit faire ou décider, tient en moins de 80 mots, et joint le document.
9. **Accepter se fait en un geste, jamais en écrivant.** Chaque proposition qui attend un feu vert part avec une carte de décision dont la première option, recommandée, valide d'un appui toutes les recommandations (« Oui, tout valider ») ; l'autre option sert à en changer certaines. L'humain n'écrit que pour ce qu'il veut autrement. Une seule carte pour toute la proposition, pas une par question : une question qui change son but peut avoir sa propre carte.

Un schéma qui montre un enchaînement (parcours d'écran en écran, états, échanges) suit le skill `drawing-a-mermaid-diagram`.

Ce format sert à proposer. Une fois la spec validée, ses scénarios vont dans `docs/use-cases/`, au format du skill `writing-bdd-scenarios`.

## Exemple : le premier étage d'une spec de use case

````markdown
# Mes événements : chaque organisateur ne voit que les événements de son association

**Chaque événement appartient désormais à une association ; l'organisateur arrive sur « Mes événements », la liste des siens, et ne peut ni voir ni modifier ceux des autres.**

## 🟦 À toi de décider (2)

| # | Question | Je propose | Autre option |
|---|---|---|---|
| 1 | Où arrive l'organisateur après connexion ? | **« Mes événements »** | « Nouvel événement », comme aujourd'hui |
| 2 | Nom du use case dans le code | **`ListMyEvents`**, comme le menu | `ListTheAssociationEvents` |

## Ce que voit l'organisateur, au 04/12/2026

```
┌ Mes événements ─────────────────── [ Nouvel événement ] ┐
│  Marché de Noël     04/12/2026     ← aujourd'hui : à venir
│  Brocante           02/02/2027     ┐ même date :
│  Loto               02/02/2027     ┘ ordre alphabétique
│  Fête de l'école    14/06/2027
│  Vide-grenier       01/09/2026     ← puis les passés, du plus récent
└─────────────────────────────────────────────────────────┘
```

| Situation | Ce qui se passe |
|---|---|
| Aucun événement | « Aucun événement pour l'instant. » et « Préparer un événement » |
| Événement d'une autre association | « Événement introuvable », rien ne change |

## ⚠ Ce qui casse

- **Les bases locales sont à réinitialiser** : nouvelle colonne obligatoire, sans reprise de l'existant.

## Hors périmètre

Une seule association, créée au déploiement ; créer une association et son compte est le use case suivant.

<details><summary><b>Déjà tranché (4 points, rien à relire)</b></summary> … </details>
<details><summary><b>Pour les agents : modèle, API et scénarios (11 exemples)</b></summary> … </details>
````
