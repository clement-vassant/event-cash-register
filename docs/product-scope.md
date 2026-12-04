# Cadrage du produit

Ce document rassemble les décisions produit qui valent pour toute l'app : ce que la version en cours couvre, ce qu'elle laisse de côté, et les règles métier transverses. Le détail de chaque use case vit dans [use-cases/](use-cases/README.md) ; ce que l'utilisateur peut déjà faire, dans [features.md](features.md).

## Version 1

- Une seule caisse par événement.
- Pas de mode hors ligne.
- L'organisateur se connecte avec un mot de passe unique, fixé à l'installation.
- Paiement en espèces, ou par carte bancaire via un terminal SumUp sur lequel le bénévole saisit le montant à la main : l'app ne pilote pas le terminal.
- Catégories d'articles fermées : Boissons et Nourriture.

## Consigne gobelets

- Elle est facultative selon l'événement ; quand elle existe, il y en a une seule par événement.
- Aucun article n'est « servi en gobelet » : à la commande, le bénévole saisit le nombre de gobelets pris, jamais imposé (zéro possible, par exemple pour un client qui a déjà son gobelet).
- Le retour des gobelets est un use case de la V1, sans agrégat dédié.

## Organisations

L'organisation (une association, par exemple) est le tenant de l'application : chaque événement appartient à une organisation, et par lui sa carte, ses ventes et son bilan ; une organisation n'accède jamais aux données d'une autre. L'organisateur agit pour l'organisation à laquelle il s'est connecté.

En V1 pour l'instant, une seule organisation, fixée au déploiement (`ORGANIZATION_ID`). Ajouter une organisation, son compte et sa connexion fera l'objet d'un use case à part. Changer `ORGANIZATION_ID` après coup rendrait inaccessibles tous les événements existants.

## Phase du projet

Rien n'est en production : un changement cassant du modèle ou de la base est permis, sans reprise des données existantes.
