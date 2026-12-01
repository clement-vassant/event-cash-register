# UC2. Composer la carte : critères d'acceptance e2e

| # | Parcours | Test e2e |
|---|---|---|
| A2.1 | Sur la page « Carte » d'un événement en préparation, l'organisateur ajoute « Limonade 25 cl », Boissons, 2,00 €, servi en gobelet. Alors l'article apparaît dans Boissons, à 2,00 €, avec l'indication gobelet. | `organizer adds an item to the menu` |
| A2.2 | Il ajoute un article à 0,00 €, puis un second « Limonade 25 cl ». Alors chaque ajout est refusé avec son message, et la carte est inchangée. | `organizer sees why an item is refused` |
| A2.3 | Il corrige « Cafe creme » en « Café crème » à 2,50 €, ajoute « Crêpe sucre/beurre », puis retire la Limonade. Alors la carte affiche ces noms à l'identique (accents et « / » conservés) et ne montre plus la Limonade, même après rechargement. | `organizer revises an item (Café crème, Crêpe sucre/beurre) and removes an item` |
| A2.4 | Buvette ouverte : « En rupture » masque l'article de l'écran de vente, « Remettre en vente » le fait réapparaître au même prix ; la modification de prix n'est plus proposée. | `organizer marks an item sold out during service` |

A2.4 attend UC4 (ouvrir la buvette) et l'écran de vente. Le refus de toute modification après clôture se vérifiera avec UC10.
