# Cadrage du produit

Ce document rassemble les décisions produit qui valent pour toute l'app : ce que la version en cours couvre, ce qu'elle laisse de côté, et les règles métier transverses. Le détail de chaque use case vit dans [use-cases/](use-cases/README.md) ; ce que l'utilisateur peut déjà faire, dans [features.md](features.md).

## Version 1

- Une seule caisse par événement.
- Pas de mode hors ligne.
- L'organisateur se connecte avec un mot de passe unique, fixé à l'installation.
- Paiement en espèces, ou par carte bancaire sur un terminal de paiement où le bénévole saisit le montant à la main : l'app ne pilote pas le terminal et ne nomme pas sa marque (SumUp ou une autre).
- Catégories d'articles fermées : Boissons et Nourriture.

## Consigne gobelets

- Elle est facultative selon l'événement ; quand elle existe, il y en a une seule par événement.
- Aucun article n'est « servi en gobelet » : à la commande, le bénévole saisit le nombre de gobelets pris, jamais imposé : 0 par défaut, par exemple pour un client qui a déjà son gobelet. Une commande peut ne compter que des gobelets, sans article.
- Une buvette dont la consigne est à 0 ne prête pas de gobelets : la caisse ne les montre pas, et une commande avec des gobelets est refusée.
- Le retour des gobelets est un use case de la V1, sans agrégat dédié.

## Ouverture de la buvette

- Seul l'organisateur ouvre la buvette d'un événement, et seulement si sa carte a au moins un article ; la carte et la consigne gobelet sont alors figées.
- La date de l'événement dit seulement quand il a lieu : elle ne conditionne ni l'ouverture ni la clôture de la buvette.
- Plusieurs événements peuvent avoir leur buvette ouverte en même temps.
- L'organisateur partage aux bénévoles le lien de leur caisse par un QR code ; le bénévole y saisit le code d'accès (voir [Caisse bénévoles](#caisse-bénévoles)).
- Rouvrir une buvette clôturée se décidera avec la clôture.

## Caisse bénévoles

- Le lien de la caisse porte l'événement : le code d'accès n'est vérifié que pour cet événement, et seulement une fois sa buvette ouverte. Deux événements peuvent avoir le même code.
- Avant le bon code, la page ne montre rien de l'événement, pas même son nom. Une fois entré, le bénévole voit le nom de l'événement et sa carte avec les prix, jamais le code d'accès ni le fond de caisse.
- L'organisateur tape le code comme un bénévole : sa session ne lui ouvre pas la caisse.
- Le bénévole reste entré 12 heures sur ce téléphone, pour cet événement seulement, sans retaper le code, même après avoir fermé l'onglet ; il n'y a pas de bouton pour quitter la caisse. Plusieurs téléphones sont dans la même caisse en même temps.
- Protection du code d'accès contre qui le devine : 5 codes faux en une minute bloquent ce téléphone seulement ; au-delà de 30 codes faux en une minute, tous téléphones confondus, plus aucun nouveau bénévole n'entre. Le blocage dure jusqu'à ce que le plus ancien de ces codes faux ait une minute, et un bénévole déjà entré continue à travailler. Le téléphone n'est qu'un identifiant gardé dans le navigateur : en vider les données ou changer de navigateur en donne un nouveau, d'où la limite par événement. Le compte des codes faux est perdu si le serveur redémarre, limite acceptée tant qu'il n'y a qu'un serveur.
- Le code d'accès reste en clair, retrouvé sur la page de l'événement, et n'est jamais écrit dans les journaux.
- Ce que devient la session des bénévoles à la clôture de la buvette se décidera avec la clôture.

## Commande

- Le bénévole compose la commande d'un client sur la carte de la caisse : les quantités des articles et le nombre de gobelets changent seulement par « + » et « − », sans chiffre à taper. Un article compte 1 ou plus dans la commande ; à 0, il n'y est plus.
- L'app calcule les montants de chaque ligne, la consigne des gobelets et le total ; l'écran affiche ce qu'elle calcule, au prix de la carte et à la consigne figées à l'ouverture.
- La commande en cours reste sur le téléphone, sans être enregistrée : elle survit à un rechargement ou à un onglet fermé, et chaque téléphone compose la sienne. « Vider la commande », après confirmation, repart d'une commande vide pour le client suivant.
- Encaisser la commande est le use case suivant. Corriger ou annuler une vente après l'encaissement sera le use case « Annuler une vente », prévu après « Encaisser ».

## Associations

L'association (sportive, culturelle ou autre) est le tenant de l'application : chaque événement appartient à une association, et par lui sa carte, ses ventes et son bilan ; une association n'accède jamais aux données d'une autre. L'organisateur agit pour l'association à laquelle il s'est connecté.

En V1 pour l'instant, une seule association, fixée au déploiement (`ASSOCIATION_ID`). Ajouter une association, son compte et sa connexion fera l'objet d'un use case à part. Changer `ASSOCIATION_ID` après coup rendrait inaccessibles tous les événements existants.

## Phase du projet

Rien n'est en production : un changement cassant du modèle ou de la base est permis, sans reprise des données existantes.
