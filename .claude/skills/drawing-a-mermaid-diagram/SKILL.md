---
name: drawing-a-mermaid-diagram
description: Dessiner un schéma Mermaid lisible dans une spec, un plan ou une doc (parcours d'écran en écran, états d'un agrégat, échanges entre le front, l'API et les acteurs) : le bon type de schéma, peu de nœuds, des libellés courts sur un exemple réel, du texte simple que tout rendu affiche. À utiliser chaque fois qu'un document du projet contient un bloc `mermaid`.
---

# Dessiner un schéma Mermaid

Un schéma sert à voir **un enchaînement** d'un coup d'œil : quel écran mène à quel autre, quel état suit quel autre, qui parle à qui ; ou, en maquette, ce que montre un écran. Ce qui n'est ni l'un ni l'autre (une liste de cas, des règles) va dans un tableau sous le schéma, pas dedans.

Le schéma reste **du texte Mermaid dans le Markdown** (bloc `mermaid`), relu dans le diff comme le reste. Jamais d'export en image PNG ou SVG, ni d'outil de rendu à installer.

Sources : la [documentation Mermaid](https://mermaid.js.org/) (syntaxe des `flowchart`, `stateDiagram-v2`, `sequenceDiagram`) et les références de syntaxe et de bonnes pratiques du skill [Pretty-mermaid-skills](https://github.com/imxv/Pretty-mermaid-skills) (licence MIT), sans ses scripts de rendu ni ses thèmes.

## Choisir le type

Pars de ce que l'humain qui relit doit comprendre ou trancher, pas de ce qui est facile à dessiner : chaque schéma répond à une question qu'il se pose (« où j'arrive si j'appuie ici ? », « qu'est-ce qui ne bouge plus une fois ouvert ? », « qui fait quoi le jour J ? »). Un document peut donc mêler plusieurs types, un par question ; une question qui n'a pas besoin de dessin reste une phrase ou un tableau.

| Ce que l'humain doit comprendre | Type | Un nœud = |
|---|---|---|
| Un parcours d'écran en écran, avec ses confirmations | `flowchart TD` | un écran ou une boîte de dialogue |
| Les états d'un agrégat et les actions qui les font passer | `stateDiagram-v2` avec `direction LR` | un état |
| Un geste d'un acteur qui déclenche quelque chose chez un autre (l'organisateur ouvre, le bénévole scanne), ou des échanges avec un système (API, terminal de paiement) | `sequenceDiagram`, en plus du parcours | un participant |
| Ce que montre un seul écran (à la place d'un croquis ASCII) | `block-beta` avec `columns 2` | une case |
| Une liste de cas, une comparaison | **pas de schéma** : un tableau | |

## Les règles

1. **Un message par schéma, neuf nœuds au plus.** Au-delà, on coupe en deux schémas ou on renvoie les cas secondaires au tableau. Le chemin nominal et une ou deux branches suffisent ; les refus et les cas limites vont dans le tableau « Situation · Ce qui se passe ».
2. **Un exemple réel.** Les nœuds montrent de vraies valeurs, comme les scénarios : « Fête du village », « Limonade 25 cl · 2,00 € », « code 4821 », jamais « Événement X » ni « Article 1 ».
3. **Des libellés courts, une idée par ligne.** Six lignes par nœud au plus, **25 caractères par ligne au plus** : au-delà, Mermaid coupe la ligne là où il veut (« Fête du village · En / préparation »). On coupe soi-même avec `<br/>`. Un `―` seul sur sa ligne sépare le titre de l'écran de son contenu.
4. **Du texte simple.** Aucune balise HTML autre que `<br/>` : ni `<b>`, ni `<i>`, ni `<span>`, que bien des rendus affichent telles quelles. Pas de mise en forme Markdown (`**gras**`, chaînes entre accents graves) non plus : tous les rendus ne la suivent pas. Pour faire ressortir un nœud, une classe (règle 7).
5. **Des formes qui ont un sens, toujours les mêmes** :
   - `id["…"]` rectangle : un écran ;
   - `id(["…"])` forme arrondie : une boîte de dialogue ou une confirmation (jamais le losange `{…}`, qui grossit avec son texte jusqu'à écraser le schéma) ;
   - `id[/"…"/]` parallélogramme : l'écran d'un autre acteur ou d'un autre appareil (le téléphone du bénévole vu depuis le parcours de l'organisateur), dont la première ligne nomme l'acteur ;
   - le losange `{"…"}` seulement pour un choix du système, en trois mots au plus.
6. **Des flèches nommées par le geste.** Une flèche pleine `-- "Ouvrir la buvette" -->` porte le libellé exact du bouton, entre guillemets droits. Une flèche pointillée `-. "Annuler" .->` montre un retour ou ce qui se passe hors de l'écran (un autre acteur, plus tard). Pas de trait sans flèche (`---`) ni de flèche muette entre deux écrans.
7. **Au plus un nœud mis en avant**, celui que le use case change, avec une bordure épaisse qui reste lisible en clair comme en sombre, jamais une couleur de fond ni les couleurs de l'app (pas de `themeVariables`) :
   ```
   classDef changed stroke-width:3px
   class opened changed
   ```
8. **Des identifiants courts et parlants, en anglais** (`prep`, `confirm`, `opened`, `EventInPreparation`), pris au glossaire quand le code a déjà le nom : ils ne s'affichent pas mais se relisent dans le diff. Évite `end` et les identifiants qui commencent par `o` ou `x` juste après un trait collés au trait sans espace (`A---oB`), que Mermaid lit comme une flèche à cercle ou à croix.
9. **Des libellés toujours entre guillemets droits** `"…"` dès qu'ils contiennent une ponctuation ; à l'intérieur, les guillemets français « … » plutôt que `"`, qui casse le rendu.
10. **Une seule direction par type** : `flowchart TD` (de haut en bas), car un parcours de plusieurs écrans de gauche à droite devient trop large et se lit en tout petit dans une colonne de texte ; `stateDiagram-v2` en `direction LR`, car ses états tiennent en une ou deux lignes. Pas de `subgraph` pour séparer les acteurs : une flèche qui y entre traverse son titre ; la forme du nœud (règle 5) suffit.

11. **Style croquis dans une proposition, et seulement là.** Tout schéma d'une proposition à valider (spec, plan, revue) commence par l'en-tête ci-dessous, pour qu'on voie au premier regard qu'il s'agit d'un brouillon ; les schémas de `docs/` gardent le style par défaut.
   ```
   ---
   config:
     look: handDrawn
     theme: neutral
   ---
   ```

### Un écran en maquette

- `block-beta` et `columns 2` : la première case, sur toute la largeur (`:2`), porte le nom de l'écran et son état ; puis une ligne par élément, libellé à gauche, valeur à droite ; une dernière case pleine largeur pour l'action ou ce qui se partage.
- Les vraies valeurs de l'exemple, comme partout ; pas de bouton dessiné qui n'existe pas dans l'API.

```mermaid
block-beta
    columns 2
    title["Fête du village · Ouverte"]:2
    a["Limonade 25 cl"] b["2,00 €"]
    c["Crêpe"] d["2,50 €"]
    e["Consigne gobelet"] f["1,00 €"]
    qr["QR code · code 4821"]:2
```

### Qui passe la main à qui

- `sequenceDiagram` : les personnes en `actor`, l'application en `participant`, nommés en français (`actor Orga as Organisateur`).
- Un message par geste, libellé du bouton ou de ce que voit la personne ; la réponse en pointillé (`-->>`).

```mermaid
sequenceDiagram
    actor Orga as Organisateur
    participant App as Caisse buvette
    actor Bene as Bénévole
    Orga->>App: Ouvrir la buvette
    App-->>Orga: Ouverte · QR code · code 4821
    Bene->>App: scanne le QR code
    App-->>Bene: La caisse sera bientôt disponible.
```

### États d'un agrégat

- Chaque état se déclare avec son libellé d'écran et un identifiant du code : `state "Ouverte<br/>prix figés" as OpenEvent`. Ce qui distingue l'état tient dans sa deuxième ligne, pas dans une `note`, que Mermaid place loin de son état.
- Une transition porte l'action métier telle que l'humain la voit (« Ouvrir la buvette »), et `[*]` marque le départ.
- Pas de boucle d'un état sur lui-même pour les modifications : son libellé se détache de la flèche. Dis-le dans la deuxième ligne de l'état (« carte modifiable »).

## Avant de rendre le document

- Relis chaque libellé : moins de 25 caractères par ligne, aucune balise autre que `<br/>`, aucun `"` à l'intérieur d'un libellé.
- Certains afficheurs (l'application mobile de Claude, par exemple) montrent la source du bloc `mermaid` au lieu du dessin. Le schéma doit donc se lire aussi en texte : nœuds déclarés dans l'ordre du parcours, puis les flèches dans le même ordre, et rien de ce que l'humain doit décider n'est seulement dans le schéma (le tableau des cas ou une phrase le redit).
- Si un rendu est à portée (aperçu de la PR sur GitHub, [Mermaid Live](https://mermaid.live)), regarde-le en clair et en sombre ; sinon, dis que le schéma n'a pas été rendu.

## Exemple : ouvrir la buvette

Un parcours (`flowchart`), puis les états de l'événement (`stateDiagram-v2`), sur le même exemple réel. Les écrans sont ceux de la spec « Ouvrir la buvette » au moment où ce skill a été écrit : l'exemple illustre la forme, il ne fait pas foi pour le produit, dont la référence reste `docs/use-cases/`.

```mermaid
flowchart TD
    prep["Fête du village<br/>En préparation<br/>―<br/>Limonade 25 cl · 2,00 €<br/>Crêpe · 2,50 €<br/>Consigne · 1,00 €"]
    confirm(["Ouvrir la buvette ?<br/>Les prix ne pourront<br/>plus changer."])
    opened["Fête du village<br/>Ouverte<br/>―<br/>Carte figée<br/>QR code · code 4821"]
    soon[/"Téléphone du bénévole<br/>La caisse sera<br/>bientôt disponible."/]
    prep -- "Ouvrir la buvette" --> confirm
    confirm -- "Ouvrir" --> opened
    confirm -. "Annuler" .-> prep
    opened -. "un bénévole<br/>scanne le QR code" .-> soon
    classDef changed stroke-width:3px
    class opened changed
```

```mermaid
stateDiagram-v2
    direction LR
    state "En préparation<br/>carte modifiable" as EventInPreparation
    state "Ouverte<br/>prix figés" as OpenEvent
    [*] --> EventInPreparation : Préparer un événement
    EventInPreparation --> OpenEvent : Ouvrir la buvette
```

Sous ces schémas, le tableau des cas dit le reste : carte vide, buvette déjà ouverte dans un autre onglet, modification refusée.
