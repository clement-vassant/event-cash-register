# Cadrage du produit

Ce document rassemble les décisions produit qui valent pour toute l'app : ce que la version en cours couvre, ce qu'elle laisse de côté, et les règles métier transverses. Le détail de chaque use case vit dans [use-cases/](use-cases/README.md) ; ce que l'utilisateur peut déjà faire, dans [features.md](features.md).

## Version 1

- Une seule caisse par événement.
- Pas de mode hors ligne.
- L'organisateur se connecte avec un mot de passe unique, fixé à l'installation.
- Paiement en espèces, ou par carte bancaire sur un terminal de paiement où le bénévole saisit le montant à la main : l'app ne pilote pas le terminal et ne nomme pas sa marque. Une buvette sans terminal de paiement n'encaisse qu'en espèces (voir [Encaissement](#encaissement)).
- Catégories d'articles fermées : Boissons et Nourriture.

## Consigne gobelets

- Elle est facultative selon l'événement ; quand elle existe, il y en a une seule par événement.
- L'organisateur dit, sur la page de l'événement en préparation, si la buvette prête des gobelets, par un interrupteur sur la ligne « Consigne gobelet » (« Prêter des gobelets consignés »). Il s'applique aussitôt, sans rien à valider, comme celui du paiement par carte bancaire (voir [Encaissement](#encaissement)). Un nouvel événement ne prête pas de gobelets.
- Une buvette qui commence à prêter des gobelets part d'une consigne de 1,00 €, la consigne de départ : c'est l'app qui la donne, et l'organisateur la change ensuite par « Modifier ».
- Éteindre l'interrupteur oublie le montant : la buvette n'a plus de consigne (« Consigne gobelet : aucune »), et le rallumer repart de 1,00 €.
- La consigne est strictement supérieure à 0 : un montant de 0 est refusé, seul l'interrupteur dit « aucune ».
- Aucun article n'est « servi en gobelet » : à la commande, le bénévole saisit le nombre de gobelets pris, jamais imposé : 0 par défaut, par exemple pour un client qui a déjà son gobelet. Une commande peut ne compter que des gobelets, sans article.
- La caisse d'une buvette qui ne prête pas de gobelets ne les montre pas, et une commande avec des gobelets y est refusée.
- La consigne d'un gobelet rapporté est remboursée au comptoir, en espèces (voir [Retour des gobelets](#retour-des-gobelets)).

## Ouverture de la buvette

- Seul l'organisateur ouvre la buvette d'un événement, et seulement si sa carte a au moins un article ; la carte, la consigne gobelet et le réglage du terminal de paiement sont alors figés.
- La date de l'événement dit seulement quand il a lieu : elle ne conditionne ni l'ouverture ni la clôture de la buvette.
- Plusieurs événements peuvent avoir leur buvette ouverte en même temps.
- L'organisateur partage aux bénévoles le lien de leur caisse par un QR code ; le bénévole y saisit le code d'accès (voir [Caisse bénévoles](#caisse-bénévoles)).
- Une buvette clôturée ne se rouvre pas en V1 (voir [Clôture de la buvette](#clôture-de-la-buvette)).

## Caisse bénévoles

- Le lien de la caisse porte l'événement : le code d'accès n'est vérifié que pour cet événement, et seulement une fois sa buvette ouverte. Deux événements peuvent avoir le même code.
- Avant le bon code, la page ne montre rien de l'événement, pas même son nom. Une fois entré, le bénévole voit le nom de l'événement et sa carte avec les prix, jamais le code d'accès ni le fond de caisse.
- L'organisateur tape le code comme un bénévole : sa session ne lui ouvre pas la caisse.
- Le bénévole reste entré 12 heures sur ce téléphone, pour cet événement seulement, sans retaper le code, même après avoir fermé l'onglet ; il n'y a pas de bouton pour quitter la caisse. Plusieurs téléphones sont dans la même caisse en même temps.
- Protection du code d'accès contre qui le devine : 5 codes faux en une minute bloquent ce téléphone seulement ; au-delà de 30 codes faux en une minute, tous téléphones confondus, plus aucun nouveau bénévole n'entre. Les essais reviennent tous d'un coup à la fin de la minute en cours : un blocage dure donc une minute au plus, et un bénévole déjà entré continue à travailler. Le téléphone n'est qu'un identifiant gardé dans le navigateur : en vider les données ou changer de navigateur en donne un nouveau, d'où la limite par événement. Le compte des codes faux est perdu si le serveur redémarre, limite acceptée tant qu'il n'y a qu'un serveur.
- Le code d'accès reste en clair, retrouvé sur la page de l'événement, et n'est jamais écrit dans les journaux.
- Une fois la buvette clôturée, la session des bénévoles n'ouvre plus rien : la caisse leur dit qu'elle est fermée (voir [Clôture de la buvette](#clôture-de-la-buvette)).

## Commande

- Le bénévole compose la commande d'un client sur la carte de la caisse : les quantités des articles et le nombre de gobelets changent seulement par « + » et « − », sans chiffre à taper. Un article compte 1 ou plus dans la commande ; à 0, il n'y est plus.
- L'app calcule les montants de chaque ligne, la consigne des gobelets et le total ; l'écran affiche ce qu'elle calcule, au prix de la carte et à la consigne figées à l'ouverture.
- La commande en cours reste sur le téléphone, sans être enregistrée : elle survit à un rechargement ou à un onglet fermé, et chaque téléphone compose la sienne. « Vider la commande », après confirmation, repart d'une commande vide pour le client suivant.
- Une commande n'est enregistrée qu'une fois payée : l'encaisser en fait une vente (voir [Encaissement](#encaissement)).

## Encaissement

- Le bénévole encaisse la commande composée par « Espèces » ou par « Carte ». « Espèces » enregistre la vente en un appui. « Carte » affiche le montant à saisir sur le terminal de paiement (« Saisissez 8,50 € sur le terminal de paiement ») : « Paiement accepté » enregistre la vente, « Annuler » garde la commande. L'app ne pilote pas le terminal et ne vérifie pas le paiement : c'est le bénévole qui confirme.
- En V1, la vente distingue seulement les espèces de la carte, pour savoir en fin d'événement ce que la caisse doit contenir, une fois retirées les consignes remboursées en espèces (voir [Retour des gobelets](#retour-des-gobelets)) : l'app ne demande pas les espèces reçues et ne calcule pas la monnaie à rendre.
- La vente garde les noms, les prix et la consigne payés, son moyen de paiement et l'heure du paiement, celle du serveur, que la liste des ventes affiche. Une vente n'a pas de numéro.
- Le téléphone tire l'identifiant de la vente avant de demander le paiement : encaisser de nouveau la même commande quand la réponse s'est perdue n'enregistre qu'une vente ; si la commande a changé entre-temps, c'est une nouvelle vente.
- Après la vente, la caisse revient d'elle-même à une commande vide pour le client suivant, avec « Vente enregistrée » jusqu'au premier appui de la commande suivante.
- Espèces et carte sont deux actions distinctes, chacune proposée seulement quand la caisse l'offre : une buvette sans terminal de paiement ne propose que « Espèces », sans autre mention, et refuse un paiement par carte envoyé quand même.
- L'organisateur dit, sur la page de l'événement en préparation, si la buvette a un terminal de paiement (« Paiement par carte bancaire : accepté » ou « non accepté »). Un nouvel événement en a un : un oubli ne coûte qu'un bouton « Carte » en trop. L'app ne demande pas ce réglage dès « Nouvel événement ».
- Ce réglage est figé à l'ouverture de la buvette, comme la carte et la consigne gobelet ; la confirmation d'ouverture le rappelle. Si le terminal tombe en panne pendant le service, les bénévoles n'appuient pas sur « Carte ». Un use case qui permettrait à l'organisateur de retirer ou de rétablir le paiement par carte pendant le service se décidera plus tard, s'il s'avère nécessaire.

## Annulation d'une vente

- Le bénévole annule la vente qu'il vient d'enregistrer, depuis « Vente enregistrée », tant qu'il n'a pas commencé la commande suivante ni rechargé la page, sans minuterie : « Annuler la vente », puis une confirmation dans une boîte de dialogue (« Annuler la vente de 4,00 € en espèces ? », « Annuler la vente » ou « Garder la vente »). Une vente n'a pas de numéro et la caisse ne liste pas les ventes : une vente plus ancienne, ou encaissée sur un autre téléphone, ne s'annule pas depuis la caisse ; l'organisateur l'annule depuis la liste des ventes (voir [Ventes de l'événement](#ventes-de-lévénement)).
- Dans la caisse, seul le bénévole qui vient de faire la vente l'annule : son téléphone est le seul à la connaître, le serveur ne vérifie que l'événement. Le serveur ne fixe pas de délai, mais la caisse n'annule plus de vente une fois la buvette clôturée ; l'organisateur le peut encore.
- La vente annulée n'est pas supprimée : elle reste enregistrée, avec ce qu'elle contenait et l'heure de l'annulation, celle du serveur, que la liste des ventes affiche, sans motif. Elle ne compte dans aucun total du bilan, qui la montre à part.
- L'app ne pilote ni la caisse ni le terminal : après l'annulation, elle rappelle ce qu'il faut rendre, « Vente annulée. Si le client a payé, rendez-lui 4,00 €. » pour des espèces, « Vente annulée. Si le client a payé, remboursez 4,00 € sur le terminal de paiement. » pour une carte. C'est le bénévole qui rembourse.
- Corriger une vente, c'est l'annuler puis encaisser de nouveau : la commande de la vente annulée revient telle qu'elle était dans la commande en cours, le bénévole peut la modifier et changer le moyen de paiement, ce qui enregistre une nouvelle vente ; si le client repart, il vide la commande.
- Annuler une vente déjà annulée est refusé (« Cette vente est déjà annulée. »), pour le bénévole comme pour l'organisateur : quand la réponse d'une annulation s'est perdue, annuler de nouveau dit que la vente l'est déjà. Une seule action d'annulation pour les espèces et la carte.

## Retour des gobelets

- Le bénévole rembourse la consigne des gobelets qu'un client rapporte au comptoir, buvette ouverte seulement, et seulement dans une buvette qui prête des gobelets : une buvette qui n'en prête pas ne le propose pas et refuse un retour envoyé quand même.
- Le retour se fait à part de la commande : un compteur des gobelets rendus (« Gobelets rendus »), qui change par « + » et « − », sans chiffre à taper, puis « Rembourser la consigne », qui enregistre le retour une fois confirmé. La commande en cours et son total ne bougent pas : rendre 2 gobelets et reprendre une crêpe, c'est rendre 2,00 € puis encaisser 2,50 €.
- Un retour compte au moins 1 gobelet. L'app calcule ce qu'il faut rendre, le nombre de gobelets multiplié par la consigne figée à l'ouverture ; l'écran l'affiche une fois le retour enregistré.
- Le remboursement est toujours en espèces, même si la consigne a été payée par carte : un gobelet n'est rattaché à aucune vente, l'app ne sait donc pas comment sa consigne a été payée. La boîte à espèces rembourse donc aussi des consignes payées par carte : le fond de caisse doit y suffire. L'app ne le vérifie pas et ne suit pas le contenu de la boîte à espèces ; c'est le bénévole qui rend l'argent.
- Les gobelets rendus ne sont pas contrôlés contre les gobelets prêtés : plus de gobelets peuvent revenir que les ventes n'en comptent (une vente annulée, une vente jamais enregistrée). L'écart se lit au bilan, dans les gobelets non rendus.
- Une confirmation dans une boîte de dialogue précède l'enregistrement (« Rembourser la consigne de 2 gobelets ? », « Rembourser » ou « Annuler »), parce qu'un retour enregistré ne s'annule pas : « Annuler » n'enregistre rien et garde les gobelets comptés.
- Le retour s'enregistre à part des ventes, pour l'événement : son nombre de gobelets, la consigne remboursée pour chacun et son heure, celle du serveur, qu'aucun écran n'affiche encore. Un retour n'a pas de numéro et aucun écran ne liste les retours.
- Le téléphone tire l'identifiant du retour avant de demander le remboursement : rembourser de nouveau les mêmes gobelets quand la réponse s'est perdue n'enregistre qu'un retour, à l'heure du premier.
- Les espèces attendues du bilan déduisent les consignes remboursées (voir [Bilan](#bilan)). Une buvette clôturée refuse aussi le retour des gobelets (voir [Clôture de la buvette](#clôture-de-la-buvette)).

## Clôture de la buvette

- En fin d'événement, seul l'organisateur clôture la buvette, depuis la page de l'événement, après une confirmation dans une boîte de dialogue (« Clôturer la buvette ? »). Une buvette se clôture même sans aucune vente.
- La clôture est définitive en V1 : une buvette clôturée ne se rouvre pas. Un use case de réouverture se décidera plus tard, s'il s'avère nécessaire.
- La clôture ferme la caisse des bénévoles : toute opération y est refusée (entrer avec le code, saisir ou encaisser une commande, annuler une vente, rendre des gobelets), et le bénévole lit « La caisse est fermée. » à son prochain appui, sans être prévenu avant ; sa commande en cours et les gobelets rendus qu'il comptait sont perdus. Sa session n'est pas révoquée : elle n'ouvre plus rien. L'organisateur clôture donc une fois les gobelets revenus.
- L'heure de la clôture, celle du serveur, est gardée et affichée sur la page de l'événement.
- Un paiement parti à la seconde même de la clôture peut encore s'enregistrer, sans verrou pour l'empêcher : il apparaît alors au bilan relu, aucune vente n'est perdue.

## Bilan

- L'organisateur suit les ventes par le bilan de l'événement, pendant le service (« Bilan provisoire », recalculé à chaque lecture) et une fois la buvette clôturée (« Bilan ») ; un bénévole ne le lit jamais. Un événement en préparation n'a pas de bilan.
- Le bilan donne le nombre de ventes, le total encaissé (consignes comprises) et sa part en espèces et par carte, les espèces attendues dans la caisse (fond de caisse plus ventes en espèces, moins les consignes rendues, toujours en espèces), chaque article de la carte dans son ordre avec la quantité vendue et son montant (invendus à 0), les gobelets prêtés et les consignes encaissées, les gobelets rendus et les consignes rendues, et les gobelets non rendus, prêtés moins rendus, négatifs quand plus de gobelets sont revenus que les ventes n'en comptent (seulement si la buvette prête des gobelets), et, à part, les ventes annulées, qui ne comptent dans aucun total.
- En V1, l'organisateur ne saisit pas les espèces comptées : il compare lui-même la caisse aux espèces attendues. La saisie du compté et l'écart de caisse feront l'objet d'un use case à part.
- Le bilan montre des totaux : la liste vente par vente est celle des ventes de l'événement (voir [Ventes de l'événement](#ventes-de-lévénement)).

## Ventes de l'événement

- L'organisateur liste toutes les ventes de l'événement, les plus récentes d'abord, pendant le service et une fois la buvette clôturée ; un bénévole ne les lit jamais. Un événement en préparation n'a pas de ventes.
- Chaque vente montre l'heure du paiement, son moyen de paiement, son total, ses articles avec leurs quantités et ses gobelets ; une vente annulée y figure aussi, avec l'heure de l'annulation. Ni filtre, ni recherche, ni pagination en V1.
- L'organisateur annule après coup une vente payée enregistrée par erreur, quels que soient son âge et le téléphone qui l'a enregistrée, buvette ouverte comme clôturée : la clôture arrête les bénévoles, pas l'organisateur, qui compte la caisse une fois la buvette clôturée et y trouve les erreurs. Le bilan, même clôturé, change alors. « Annuler la vente » est dans la vente ouverte de la liste, après une confirmation dans une boîte de dialogue (« Annuler la vente de 4,00 € en espèces de 15:42 ? ») ; l'app ne rappelle rien à rendre, le client étant en général reparti. Pas de motif en V1, et une vente annulée ne se rétablit pas. Annuler une vente déjà annulée est refusé (voir [Annulation d'une vente](#annulation-dune-vente)).

## Associations

L'association (sportive, culturelle ou autre) est le tenant de l'application : chaque événement appartient à une association, et par lui sa carte, ses ventes et son bilan ; une association n'accède jamais aux données d'une autre. L'organisateur agit pour l'association à laquelle il s'est connecté.

En V1 pour l'instant, une seule association, fixée au déploiement (`ASSOCIATION_ID`). Ajouter une association, son compte et sa connexion fera l'objet d'un use case à part. Changer `ASSOCIATION_ID` après coup rendrait inaccessibles tous les événements existants.

## Phase du projet

Rien n'est en production : un changement cassant du modèle ou de la base est permis, sans reprise des données existantes.
