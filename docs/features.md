# Guide des fonctionnalités

Ce que chaque utilisateur peut faire dans la caisse buvette aujourd'hui, rôle par rôle, dans l'ordre où il s'en sert. Les libellés entre guillemets sont ceux de l'écran.

## Tout le monde

### Choisir un thème clair ou sombre

À quoi ça sert : passer l'écran en couleurs sombres, plus reposantes le soir ou dans une buvette peu éclairée, puis revenir aux couleurs claires.

Comment faire : en haut de l'écran, la barre porte le nom « Caisse buvette » et, à sa droite, un bouton rond.

- En thème clair, le bouton montre une lune ; un lecteur d'écran l'annonce « Activer le thème sombre ». Un appui passe l'app en thème sombre.
- En thème sombre, le bouton montre un soleil ; un lecteur d'écran l'annonce « Activer le thème clair ». Un appui ramène le thème clair.

Ce que l'app retient : le choix est mémorisé sur l'appareil. En rouvrant l'app ou en rechargeant la page sur le même téléphone ou le même ordinateur, on retrouve le thème choisi. Un autre appareil garde son propre choix.

Au premier lancement, l'app s'ouvre toujours en thème clair, même si le téléphone est réglé en mode sombre.

## Organisateur

L'organisateur prépare les événements de son association (sportive, culturelle ou autre) avant le jour J, puis, le jour J, ouvre la buvette, suit les ventes et clôture la buvette en fin d'événement, depuis un ordinateur ou un téléphone. Il ne voit que les événements de son association. Pour l'instant, l'app sert une seule association, avec un seul mot de passe, fixés par la personne qui installe l'app.

### Se connecter

À quoi ça sert : ouvrir l'espace organisateur, seul endroit où l'on prépare un événement.

1. Ouvrez l'app : sans connexion, elle affiche « Connexion organisateur ».
2. Tapez le mot de passe dans « Mot de passe », puis cliquez sur « Se connecter » (le bouton affiche « Connexion… » pendant la vérification).
3. L'app ouvre « Mes événements », ou la page que vous aviez demandée avant de vous connecter.

Ce que l'app refuse :

- un mot de passe faux ou vide : « Mot de passe incorrect » s'affiche sous le champ, qui est vidé pour une nouvelle saisie ;
- si le serveur ne répond pas : « Impossible de joindre le serveur. Réessayez. »

La connexion dure 12 heures au plus, de quoi tenir une journée d'événement. Elle ne vaut que pour l'onglet du navigateur : elle survit à un rechargement de la page, mais il faut se reconnecter après avoir fermé l'onglet ou dans un nouvel onglet.

### Se reconnecter quand la session a expiré

Au bout de 12 heures, ou si l'app ne reconnaît plus la connexion, la prochaine action vous ramène à « Connexion organisateur » avec le message « Votre session a expiré, reconnectez-vous ». Une fois le mot de passe retapé, l'app vous ramène sur la page où vous étiez. Un formulaire en cours de saisie n'est pas gardé : il faut le remplir à nouveau.

### Se déconnecter

Cliquez sur « Se déconnecter », en haut de chaque page de l'espace organisateur. L'app revient à « Connexion organisateur » et redemandera le mot de passe pour toute page de l'espace organisateur. Pensez-y sur un appareil partagé.

### Retrouver mes événements

À quoi ça sert : voir d'un coup d'œil tous les événements de votre association et ouvrir celui sur lequel vous travaillez.

« Mes événements » est la page qui s'ouvre après la connexion. Depuis toute autre page de l'espace organisateur, « Retour à mes événements », en haut à gauche, y ramène ; depuis le bilan, « Retour à l'événement » ramène d'abord à la page de l'événement.

Chaque événement y montre son nom, sa date en toutes lettres (« lundi 14 juin 2027 ») et son état : « En préparation », « Ouverte » une fois la buvette ouverte, ou « Clôturée » une fois la buvette clôturée. Les événements à venir viennent d'abord, du plus proche au plus lointain, l'événement du jour compris ; puis les événements passés, du plus récent au plus ancien. Deux événements le même jour sont rangés par nom. Les événements passés ne sont pas encore mis à part. Cliquez sur un événement pour ouvrir sa page.

Tant que votre association n'a aucun événement, la page affiche « Aucun événement pour l'instant. » avec le bouton « Préparer un événement ». Ensuite, le bouton « Nouvel événement » apparaît en haut de la liste.

Si le serveur ne répond pas : « Impossible de joindre le serveur. Réessayez. », avec le bouton « Réessayer » pour recharger la liste.

### Préparer un événement

À quoi ça sert : créer l'événement avant le jour J, avec l'argent de départ de la caisse et le code que les bénévoles taperont sur leur téléphone.

1. Dans « Mes événements », cliquez sur « Nouvel événement » (« Préparer un événement » si vous n'avez encore aucun événement). Dans le formulaire « Nouvel événement », remplissez :
   - « Nom de l'événement », par exemple « Fête du village » ;
   - « Date », le jour de l'événement ; une date passée est acceptée ;
   - « Fond de caisse (€) », les espèces présentes dans la caisse à l'ouverture, par exemple « 150 » ou « 150,50 » (virgule ou point, deux décimales au plus) ; 0 est accepté. Si la buvette prête des gobelets, prévoyez de quoi rendre les consignes en espèces, même celles payées par carte (voir [Rendre des gobelets](#rendre-des-gobelets)) ;
   - « Code d'accès bénévoles », 4 à 6 chiffres de votre choix ; un zéro au début est gardé (« 0482 »). Deux événements peuvent avoir le même code.
2. Cliquez sur « Préparer l'événement » (le bouton affiche « Création… » pendant l'enregistrement).
3. L'app ouvre la page de l'événement, qui figure désormais dans « Mes événements ».

Pour quitter le formulaire sans rien créer, cliquez sur « Retour à mes événements ».

Ce que l'app refuse, avec le message affiché sous le champ concerné :

| Saisie | Message |
|---|---|
| Nom vide ou fait seulement d'espaces | « Le nom de l'événement est obligatoire. » |
| Nom de plus de 80 caractères | « Le nom ne doit pas dépasser 80 caractères. » |
| Date absente ou incomplète | « Date invalide » |
| Fond de caisse vide ou qui n'est pas un montant | « Montant invalide » |
| Fond de caisse négatif | « Le fond de caisse ne peut pas être négatif. » |
| Code qui n'a pas 4 à 6 chiffres | « Le code d'accès doit contenir 4 à 6 chiffres. » |

Les erreurs sur le nom, le fond de caisse et le code s'affichent en même temps, chacune sous son champ, et ce que vous avez tapé reste en place : corrigez puis cliquez de nouveau sur « Préparer l'événement ». « Montant invalide » et « Date invalide » s'affichent seuls : une fois le montant ou la date corrigé, les autres erreurs éventuelles apparaissent au clic suivant. Tant qu'une erreur reste, l'événement n'est pas créé. Les espaces au début et à la fin du nom sont retirés. Si le serveur ne répond pas : « Impossible de joindre le serveur. Réessayez. », et le formulaire reste rempli.

### Retrouver l'événement et son code d'accès

La page de l'événement s'ouvre juste après sa préparation, puis à chaque clic sur l'événement dans « Mes événements ». Elle affiche :

- le nom de l'événement et son état, « En préparation », « Ouverte » ou « Clôturée » ; une fois la buvette clôturée, l'heure de la clôture, par exemple « Clôturée le 13/06/2027 à 23:10 » ;
- en préparation, le bouton « Ouvrir la buvette » (voir [Ouvrir la buvette](#ouvrir-la-buvette)) ; une fois la buvette ouverte, les boutons « Bilan provisoire » et « Clôturer la buvette » (voir [Suivre les ventes avec le bilan](#suivre-les-ventes-avec-le-bilan) et [Clôturer la buvette](#clôturer-la-buvette)), et « Partager la caisse aux bénévoles » ; une fois la buvette clôturée, le bouton « Bilan » seulement ;
- « Date », écrite en toutes lettres (« lundi 14 juin 2027 ») ;
- « Fond de caisse », en euros (« 150,00 € ») ;
- « Code d'accès bénévoles », en clair, à transmettre aux bénévoles ;
- en préparation, tant que la carte est vide et qu'un autre événement de l'association a au moins un article, l'encart « Reprendre la carte et les réglages d'un événement » (voir [Reprendre la carte et les réglages d'un autre événement](#reprendre-la-carte-et-les-réglages-dun-autre-événement)) ;
- dans un cadre à part, « Paiement par carte bancaire : accepté » ou « non accepté » (voir [Dire si la buvette accepte la carte bancaire](#dire-si-la-buvette-accepte-la-carte-bancaire)) ;
- « Carte », avec en tête la consigne gobelet (voir [Fixer la consigne gobelet](#fixer-la-consigne-gobelet)), puis ses articles, ou « Aucun article sur la carte pour l'instant. » tant qu'elle est vide (voir [Composer la carte](#composer-la-carte)).

Si l'adresse ne correspond à aucun événement de votre association, la page affiche « Événement introuvable » et propose « Retour à mes événements ». Une adresse inconnue de l'app affiche « Page introuvable ».

### Reprendre la carte et les réglages d'un autre événement

À quoi ça sert : d'un événement à l'autre, la buvette sert souvent la même carte, avec la même consigne gobelet et le même terminal de paiement. Plutôt que de tout ressaisir, reprenez-les d'un autre événement de votre association, puis retouchez ce qui change.

La reprise se propose sur la page d'un événement « En préparation » dont la carte est encore vide, dans l'encart « Reprendre la carte et les réglages d'un événement », au-dessus de la ligne « Paiement par carte bancaire ». L'encart n'apparaît que si un autre événement de l'association a au moins un article sur sa carte, qu'il soit en préparation, ouvert ou clôturé.

1. Appuyez sur « Choisir un événement ». La liste « Reprendre la carte et les réglages » montre les autres événements de l'association dans l'ordre de « Mes événements », chacun avec sa date, son nombre d'articles, sa consigne gobelet et s'il accepte la carte bancaire, par exemple « samedi 13 juin 2026 », « 2 articles · consigne gobelet : 2,00 € », « carte bancaire non acceptée ».
2. Appuyez sur l'événement à reprendre. L'app montre ce que votre événement va prendre, par exemple « Reprendre « Fête de l'école 2026 » ? » : « Carte : 2 articles », « Consigne gobelet : 2,00 € au lieu de : aucune », « Paiement par carte bancaire : non accepté au lieu de : accepté ». Un réglage qui ne change pas se lit « aucune, comme maintenant » ou « accepté, comme maintenant ». « Choisir un autre événement » revient à la liste, « Annuler » ferme sans rien changer.
3. Appuyez sur « Reprendre » (le bouton affiche « Reprise… »). L'app confirme « Carte et réglages de « Fête de l'école 2026 » repris. » : la carte affiche les mêmes articles, dans le même ordre, aux mêmes prix, avec la consigne gobelet et le paiement par carte bancaire de l'autre événement. L'encart disparaît, et « Ouvrir la buvette » apparaît.

Le nom, la date, le fond de caisse et le code d'accès bénévoles ne changent pas. Ce qui a été repris appartient ensuite à votre événement seul : ajoutez, modifiez ou retirez des articles, changez la consigne ou le paiement par carte bancaire comme d'habitude jusqu'à l'ouverture, sans que l'autre événement change.

D'autres messages peuvent s'afficher :

- « « Fête de l'école 2026 » n'a plus d'article à reprendre. Choisissez un autre événement. » : sa carte a été vidée entre-temps ; la liste se met à jour. S'il ne reste aucun autre événement à reprendre, la fenêtre se ferme et la page affiche « « Fête de l'école 2026 » n'a plus d'article à reprendre. » ;
- « La carte n'est plus vide : un article y a été ajouté entre-temps. » : quelqu'un a ajouté un article à votre carte au même moment, par exemple depuis un autre onglet ; rien n'est repris, et la page montre la carte telle qu'elle est enregistrée ;
- « La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus. » : la buvette a été ouverte entre-temps ; rien n'est repris ;
- « L'événement a été modifié entre-temps. Vérifiez-le puis recommencez. » : quelqu'un d'autre a modifié l'événement au même moment ; rien n'est repris, et la reprise reste proposée ;
- « Impossible de recharger l'événement. Rechargez la page. » : la reprise est faite, mais l'événement n'a pas pu être relu.

Si le serveur ne répond pas : « Impossible de joindre le serveur. Réessayez. », et la fenêtre reste ouverte pour réessayer « Reprendre ». Si la session a expiré, l'app vous ramène à la connexion, puis à la page de l'événement ; rien n'est repris.

### Composer la carte

À quoi ça sert : lister ce que la buvette vend, avec les prix, avant le jour J. Tant que l'événement est « En préparation », la carte se compose librement depuis la page de l'événement, dans la partie « Carte ». Les articles s'affichent dans l'ordre où vous les avez ajoutés : c'est aussi l'ordre de la caisse des bénévoles.

Chaque article de la carte montre son nom, son prix (« 2,00 € »), sa catégorie (« Boissons » ou « Nourriture »), avec deux boutons, « Modifier » et « Retirer ».

Le formulaire « Ajouter un article » et les boutons « Modifier » et « Retirer » ne s'affichent que tant que la carte peut encore être changée, c'est-à-dire tant que l'événement est « En préparation ». Un bouton absent veut dire que l'action n'est pas possible pour l'instant. Une fois la buvette ouverte, la carte ne se modifie plus : elle affiche « La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus. ».

#### Ajouter un article

1. Sous la carte, dans « Ajouter un article », remplissez :
   - « Nom », par exemple « Limonade 25 cl », 40 caractères au plus ;
   - « Catégorie » : « Boissons » (choisie au départ) ou « Nourriture » ;
   - « Prix (€) », par exemple « 2 » ou « 2,50 » (virgule ou point, deux décimales au plus).
2. Cliquez sur « Ajouter à la carte » (le bouton affiche « Ajout… » pendant l'enregistrement).
3. L'article apparaît à la fin de la carte et l'app confirme « « Limonade 25 cl » ajouté à la carte. ». Le nom et le prix se vident pour l'article suivant ; la catégorie reste celle que vous aviez choisie, pratique pour enchaîner les boissons.

Les espaces au début et à la fin du nom sont retirés, et plusieurs espaces à la suite n'en font plus qu'un ; les majuscules sont gardées telles que vous les avez tapées.

#### Modifier un article

1. Cliquez sur « Modifier » dans la ligne de l'article : le formulaire s'ouvre dans la ligne, rempli avec l'article.
2. Changez ce que vous voulez (nom, catégorie, prix), puis cliquez sur « Enregistrer » (le bouton affiche « Enregistrement… » pendant l'enregistrement), ou sur « Annuler » pour tout laisser tel quel.
3. L'article garde sa place sur la carte et l'app confirme « « Café crème » corrigé. ».

Un seul article s'ouvre à la fois.

#### Retirer un article

1. Cliquez sur « Retirer » dans la ligne de l'article.
2. L'app demande « Retirer « Limonade 25 cl » de la carte ? » : cliquez sur « Retirer » pour confirmer (le bouton affiche « Retrait… » pendant l'enregistrement), ou sur « Annuler ».
3. L'article quitte la carte et l'app confirme « « Limonade 25 cl » retiré de la carte. ». Son nom peut resservir pour un autre article. Une fois le dernier article retiré, la carte affiche de nouveau « Aucun article sur la carte pour l'instant. ».

#### Ce que l'app refuse

Pour un ajout comme pour une modification, avec le message affiché sous le champ concerné ; ce que vous avez tapé reste en place :

| Saisie | Message |
|---|---|
| Nom vide ou fait seulement d'espaces | « Le nom de l'article est obligatoire. » |
| Nom de plus de 40 caractères | « Le nom ne doit pas dépasser 40 caractères. » |
| Nom déjà porté par un autre article de la carte | « Un article porte déjà ce nom sur la carte. » |
| Prix de 0,00 € ou négatif | « Le prix doit être supérieur à 0,00 €. » |
| Prix vide ou qui n'est pas un montant | « Montant invalide » |

Deux noms qui ne diffèrent que par les majuscules ou les espaces sont le même nom : avec « Limonade 25 cl » sur la carte, « limonade 25 CL » est refusé. Les accents comptent : « Crêpe » et « Crepe » sont deux articles différents. Un article modifié peut garder son nom, ou n'en changer que les majuscules. Deux événements différents peuvent avoir chacun un article du même nom.

Un nom vide et un prix à 0,00 € sont signalés en même temps ; le nom déjà pris n'est signalé qu'une fois le nom et le prix corrects. « Montant invalide » s'affiche seul : une fois le prix corrigé, les autres erreurs éventuelles apparaissent au clic suivant.

D'autres messages peuvent s'afficher en haut de la carte, qui est alors relue telle qu'elle est enregistrée :

- « La carte a été modifiée entre-temps. Vérifiez-la puis recommencez. » : quelqu'un d'autre a modifié l'événement au même moment, par exemple depuis un autre onglet ou un autre appareil ; votre changement n'est pas enregistré ;
- « Cet article n'est plus sur la carte. » : l'article que vous modifiez ou retirez a déjà été retiré entre-temps ;
- « Impossible de recharger la carte. Rechargez la page. » : le changement est enregistré, mais la carte n'a pas pu être relue ;
- « La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus. » : la buvette a été ouverte entre-temps, par exemple depuis un autre onglet ; votre changement n'est pas enregistré.

Si le serveur ne répond pas : « Impossible de joindre le serveur. Réessayez. », et le formulaire reste rempli. Si la session a expiré, l'app vous ramène à la connexion, puis à la page de l'événement (voir [Se reconnecter quand la session a expiré](#se-reconnecter-quand-la-session-a-expiré)) ; le changement en cours n'est pas enregistré.

### Fixer la consigne gobelet

À quoi ça sert : le client qui prend un gobelet réutilisable paie une consigne, qui lui est rendue quand il rapporte le gobelet (voir [Rendre des gobelets](#rendre-des-gobelets)). La consigne est la même pour tous les gobelets de l'événement. Avant le jour J, vous dites si la buvette prête des gobelets, puis à quel montant, depuis la page de l'événement, tant qu'il est « En préparation ».

Prêter des gobelets n'est pas obligatoire : un nouvel événement n'en prête pas, et sa page affiche « Consigne gobelet : aucune » en tête de la carte, avec un interrupteur éteint au bout de la ligne. Si la buvette ne prête pas de gobelets, il n'y a donc rien à faire.

#### Dire si la buvette prête des gobelets

1. Dans la partie « Carte », sur la ligne « Consigne gobelet », activez l'interrupteur (un lecteur d'écran l'annonce « Prêter des gobelets consignés »). Le changement s'applique aussitôt, sans bouton à valider.
2. La ligne affiche « Consigne gobelet : 1,00 € », la consigne de départ que l'app propose, le bouton « Modifier » apparaît, et l'app confirme « Consigne gobelet enregistrée. ».

Si la buvette ne prête finalement pas de gobelets, désactivez l'interrupteur : la ligne affiche de nouveau « Consigne gobelet : aucune », « Modifier » disparaît et l'app confirme « Consigne gobelet enregistrée. ». Le montant que vous aviez fixé est oublié : en réactivant l'interrupteur, la consigne repart de 1,00 €.

#### Changer le montant de la consigne

1. Sur la ligne « Consigne gobelet », cliquez sur « Modifier » : le champ « Consigne gobelet (€) » s'ouvre à la place de la ligne, rempli avec la consigne actuelle.
2. Tapez le montant, par exemple « 2 » ou « 2,00 » (virgule ou point, deux décimales au plus).
3. Cliquez sur « Enregistrer » (le bouton affiche « Enregistrement… » pendant l'enregistrement), ou sur « Annuler » pour tout laisser tel quel.
4. La ligne affiche la nouvelle consigne, par exemple « Consigne gobelet : 2,00 € », et l'app confirme « Consigne gobelet enregistrée. ».

La nouvelle consigne remplace la précédente. « Modifier » ne s'affiche que si la buvette prête des gobelets, et ne sert qu'à changer le montant : pour dire qu'elle n'en prête pas, désactivez l'interrupteur. L'interrupteur et « Modifier » ne s'affichent que tant que l'événement est « En préparation » : une fois la buvette ouverte, la consigne est figée, comme la carte, et la ligne reste affichée. Une seule ligne s'ouvre à la fois, consigne et articles de la carte compris.

Ce que l'app refuse pour le montant, avec le message affiché sous le champ ; ce que vous avez tapé reste en place :

| Saisie | Message |
|---|---|
| Montant vide ou qui n'est pas un montant | « Montant invalide » |
| Montant de 0,00 € ou négatif | « La consigne doit être supérieure à 0,00 €. » |

Pour l'interrupteur, il n'y a rien à saisir, donc rien que l'app refuse à la saisie.

D'autres messages peuvent s'afficher en haut de la carte, pour l'interrupteur comme pour le montant ; la page montre alors l'événement tel qu'il est enregistré :

- « L'événement a été modifié entre-temps. Vérifiez-le puis recommencez. » : quelqu'un d'autre a modifié l'événement au même moment, par exemple depuis un autre onglet ou un autre appareil, ou la buvette a cessé de prêter des gobelets pendant que vous changiez le montant ; votre changement n'est pas enregistré ;
- « La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus. » : la buvette a été ouverte entre-temps, par exemple depuis un autre onglet ; la consigne reste celle d'avant ;
- « Impossible de recharger la carte. Rechargez la page. » : le changement est enregistré, mais l'événement n'a pas pu être relu.

Si le serveur ne répond pas : « Impossible de joindre le serveur. Réessayez. » ; le montant tapé reste en place, et l'interrupteur garde sa position, prêt pour un nouvel essai. Si la session a expiré, l'app vous ramène à la connexion, puis à la page de l'événement ; le changement en cours n'est pas enregistré.

### Dire si la buvette accepte la carte bancaire

À quoi ça sert : toutes les buvettes n'ont pas de terminal de paiement. Si la vôtre n'en a pas, dites-le avant le jour J : la caisse des bénévoles ne proposera alors que « Espèces », sans bouton « Carte ». Vous le réglez depuis la page de l'événement, tant qu'il est « En préparation ».

Un nouvel événement accepte la carte bancaire : sa page affiche « Paiement par carte bancaire : accepté », dans un cadre à part, entre les informations de l'événement et « Carte ». Si la buvette a un terminal de paiement, il n'y a donc rien à faire.

1. Sur la ligne « Paiement par carte bancaire », désactivez l'interrupteur si la buvette n'a pas de terminal de paiement ; réactivez-le si elle en a un. Le changement s'applique aussitôt, sans bouton à valider.
2. La ligne affiche le nouveau réglage, par exemple « Paiement par carte bancaire : non accepté », et l'app confirme « Paiement par carte bancaire enregistré. ».

Le réglage se change autant de fois que vous voulez tant que l'événement est « En préparation ». L'interrupteur disparaît une fois la buvette ouverte : le réglage est alors figé, comme la carte et la consigne, et la ligne reste affichée. Pensez-y avant d'ouvrir : si le terminal tombe en panne pendant le service, les bénévoles encaissent en espèces sans appuyer sur « Carte ».

Il n'y a rien à saisir, donc rien que l'app refuse à la saisie. D'autres messages peuvent s'afficher au-dessus du cadre :

- « L'événement a été modifié entre-temps. Vérifiez-le puis recommencez. » : quelqu'un d'autre a modifié l'événement au même moment, par exemple depuis un autre onglet ou un autre appareil ; votre réglage n'est pas enregistré, et la page montre l'événement tel qu'il est enregistré ;
- « La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus. » : la buvette a été ouverte entre-temps, par exemple depuis un autre onglet ; le réglage reste celui d'avant ;
- « Impossible de recharger l'événement. Rechargez la page. » : le réglage est enregistré, mais l'événement n'a pas pu être relu.

Si le serveur ne répond pas : « Impossible de joindre le serveur. Réessayez. », et votre choix reste coché. Si la session a expiré, l'app vous ramène à la connexion, puis à la page de l'événement ; le réglage en cours n'est pas enregistré.

### Ouvrir la buvette

À quoi ça sert : le jour J, figer la carte, la consigne gobelet et le paiement par carte bancaire avant les premières ventes, et donner aux bénévoles l'accès à la caisse. Une fois la buvette ouverte, les prix, la consigne et le paiement par carte bancaire ne changent plus.

1. Sur la page de l'événement, sous son état « En préparation », cliquez sur « Ouvrir la buvette ». Le bouton n'apparaît que si la carte a au moins un article ; tant qu'elle est vide, la page affiche à sa place « Ajoutez au moins un article pour ouvrir la buvette. ».
2. L'app demande « Ouvrir la buvette ? » et prévient : « Les prix, la consigne et le paiement par carte bancaire ne pourront plus être modifiés. ». Cliquez sur « Ouvrir » pour confirmer (le bouton affiche « Ouverture… » pendant l'enregistrement), ou sur « Annuler » : rien ne change, l'événement reste « En préparation ».
3. L'app confirme « La buvette est ouverte. » et l'événement passe « Ouverte », sur sa page comme dans « Mes événements ». La carte, la consigne gobelet et le paiement par carte bancaire restent affichés tels que vous les avez préparés, sans boutons « Ajouter un article », « Modifier » ni « Retirer ».

La date de l'événement n'empêche pas d'ouvrir : vous pouvez ouvrir la buvette avant ou après le jour prévu. Plusieurs événements peuvent avoir leur buvette ouverte en même temps.

Ce que l'app refuse, avec le message affiché en haut de la page, qui montre ensuite l'événement tel qu'il est enregistré :

| Situation | Message |
|---|---|
| La buvette a déjà été ouverte, par exemple depuis un autre onglet | « La buvette est déjà ouverte : la page montre son état actuel. » |
| La carte a été vidée entre-temps | « Ajoutez au moins un article pour ouvrir la buvette. » |
| Quelqu'un d'autre a modifié l'événement au même moment | « L'événement a été modifié entre-temps. Vérifiez-le puis recommencez. » |

Si l'événement n'existe plus, la page affiche « Événement introuvable ». Si le serveur ne répond pas : « Impossible de joindre le serveur. Réessayez. », et la question « Ouvrir la buvette ? » reste affichée pour réessayer. Si la session a expiré, l'app vous ramène à la connexion, puis à la page de l'événement, toujours « En préparation ».

#### Partager la caisse aux bénévoles

Une fois la buvette ouverte, la page de l'événement affiche « Partager la caisse aux bénévoles » : un QR code, le lien de la caisse bénévoles et, à côté, le « Code d'accès bénévoles ». Les bénévoles scannent le QR code avec leur téléphone, puis tapent le code d'accès pour entrer dans la caisse (voir [Entrer dans la caisse](#entrer-dans-la-caisse)). Pour envoyer le lien par message, cliquez sur « Copier le lien » : l'app confirme « Lien copié. », ou affiche « Copie impossible : sélectionnez le lien. » si le navigateur refuse la copie. Le partage disparaît une fois la buvette clôturée.

### Suivre les ventes avec le bilan

À quoi ça sert : pendant le service, voir où en sont les ventes ; en fin d'événement, savoir ce que la caisse doit contenir pour la compter. Le bilan existe dès que la buvette est ouverte. Seul l'organisateur le lit : les bénévoles n'y ont pas accès.

1. Sur la page de l'événement, cliquez sur « Bilan provisoire » tant que la buvette est ouverte, ou sur « Bilan » une fois qu'elle est clôturée. La page du bilan s'ouvre (« Chargement du bilan… » le temps de le lire), avec le nom de l'événement et son état.
2. Pendant le service, le bilan s'intitule « Bilan provisoire » : il bouge avec chaque vente et chaque retour de gobelets. « Calculé à 22:47 » dit l'heure à laquelle vous l'avez reçu ; cliquez sur « Actualiser » pour le relire (le bouton affiche « Actualisation… » pendant la lecture, et les chiffres précédents restent affichés).
3. Une fois la buvette clôturée, il s'intitule « Bilan », avec l'heure de la clôture (« Clôturée le 13/06/2027 à 23:10 ») : il ne bouge plus, sauf si vous annulez une vente après coup (voir [Annuler une vente après coup](#annuler-une-vente-après-coup)), et n'a plus ni « Actualiser » ni « Calculé à ».
4. Pour revenir à la page de l'événement, cliquez sur « Retour à l'événement », en haut à gauche.

Ce que l'app calcule pour vous :

- « Espèces attendues dans la caisse » : le fond de caisse plus les ventes payées en espèces, moins les consignes rendues pour les gobelets rapportés, toujours rendues en espèces, même celles payées par carte (voir [Rendre des gobelets](#rendre-des-gobelets)), avec dessous le rappel du fond de caisse (« Fond de caisse : 50,00 € »). C'est ce que la caisse doit contenir : comptez les espèces et comparez-les vous-même, l'app ne vous demande pas ce que vous avez compté ;
- « Total encaissé », consignes comprises, avec le nombre de ventes (« 3 ventes »), et sa part en « Espèces » et en « Carte » ;
- « Détail par article » : chaque article de la carte, dans l'ordre de la carte, avec sa « Quantité » vendue et son « Montant », même un article que personne n'a pris (à 0 et « 0,00 € ») ; la ligne « Articles » en fait le total, sans les consignes ;
- « Gobelets », seulement si la buvette prête des gobelets : « Gobelets prêtés » et « Consignes encaissées » avec les ventes, « Gobelets rendus » et « Consignes rendues » avec les retours de gobelets, et « Gobelets non rendus », les gobelets prêtés moins les gobelets rendus. Ce dernier chiffre peut être négatif, par exemple « -2 », quand plus de gobelets sont revenus que les ventes n'en comptent (une vente annulée, une vente jamais enregistrée) ;
- à part, les ventes annulées, par exemple « 1 vente annulée : 6,00 € », avec « Elle ne compte dans aucun total. ».

Tant qu'aucune vente n'est enregistrée, le bilan affiche « Aucune vente enregistrée. », un total de 0,00 € et le fond de caisse comme espèces attendues, sans détail par article ni gobelets. Si des gobelets ont déjà été rendus, la partie « Gobelets » s'affiche quand même, et les consignes rendues sont retirées des espèces attendues. Le bilan ne donne que des totaux : les ventes, une par une, viennent sous lui (voir [Retrouver les ventes une par une](#retrouver-les-ventes-une-par-une)).

Si le serveur ne répond pas à l'ouverture du bilan : « Impossible de joindre le serveur. Réessayez. », avec le bouton « Réessayer ». S'il ne répond pas à « Actualiser », le même message s'affiche au-dessus des derniers chiffres, toujours « Calculé à » la même heure, et « Actualiser » reste proposé. Ouvert depuis son adresse pour un événement encore en préparation, le bilan affiche « Le bilan sera disponible une fois la buvette ouverte. ». Si la session a expiré, l'app vous ramène à la connexion, puis au bilan.

### Retrouver les ventes une par une

À quoi ça sert : vérifier ce qui a été encaissé, vente par vente, par exemple pour retrouver une vente enregistrée par erreur au moment de compter la caisse. Comme le bilan, les ventes se lisent pendant le service et une fois la buvette clôturée, par l'organisateur seulement.

1. Ouvrez le bilan (voir [Suivre les ventes avec le bilan](#suivre-les-ventes-avec-le-bilan)) : la partie « Ventes » vient sous les chiffres, tout en bas de la page sur un téléphone.
2. Les ventes y sont rangées par jour (« dimanche 13 juin 2027 »), puis par heure (« 15 h », « 14 h »…), la plus récente en haut : une vente se retrouve à son heure, même parmi plusieurs centaines. Une vente encaissée après minuit arrive sous le jour suivant (« lundi 14 juin 2027 »).
3. Chaque vente tient sur une ligne repliée : son heure (« 15:42 »), son moyen de paiement (« Espèces » ou « Carte ») et son total (« 8,50 € »). Cliquez sur la ligne pour ouvrir la vente : elle détaille ses articles (« 2 × Limonade 25 cl », « 1 × Crêpe ») et ses gobelets (« 2 gobelets », rien si la vente n'en compte pas). Cliquez de nouveau pour la replier. Plusieurs ventes peuvent rester ouvertes en même temps.

Une vente annulée reste dans la liste, grisée, avec son total barré et l'heure de l'annulation, lisible sans l'ouvrir : « Annulée à 15:44 », ou « Annulée le 14/06/2027 à 10:05 » si elle a été annulée un autre jour. Elle ne compte dans aucun total du bilan.

Tant qu'aucune vente n'est enregistrée, pas même annulée, la partie « Ventes » ne s'affiche pas : le bilan dit déjà « Aucune vente enregistrée. ». « Actualiser » relit le bilan et les ventes ensemble, et « Calculé à » vaut pour les deux ; s'il ne peut pas relire les ventes, les chiffres et les ventes d'avant restent affichés sous « Impossible de joindre le serveur. Réessayez. ». Si le serveur ne donne pas les ventes à l'ouverture du bilan, le bilan s'affiche quand même, et la partie « Ventes » montre « Impossible de joindre le serveur. Réessayez. » avec le bouton « Réessayer », qui ne relit que les ventes (« Chargement des ventes… » pendant la lecture).

Depuis la liste, une vente payée s'annule (voir [Annuler une vente après coup](#annuler-une-vente-après-coup)) ; elle ne se modifie pas.

### Annuler une vente après coup

À quoi ça sert : retirer du bilan une vente enregistrée par erreur, par exemple retrouvée en comptant la caisse, quels que soient son âge et le téléphone qui l'a enregistrée. Vous le pouvez pendant le service comme une fois la buvette clôturée. La vente n'est pas effacée : elle reste dans la liste, comme annulée, et ne compte plus dans aucun total du bilan.

1. Dans « Ventes », sous le bilan, ouvrez la vente (voir [Retrouver les ventes une par une](#retrouver-les-ventes-une-par-une)) : sous ses articles, cliquez sur « Annuler la vente ». Seule une vente payée le propose : une vente déjà annulée ne l'a pas.
2. L'app demande, par exemple, « Annuler la vente de 4,00 € en espèces de 15:42 ? » (« Annuler la vente de 2,50 € par carte de 15:50 ? » pour une vente payée par carte). Cliquez sur « Annuler la vente » pour confirmer (le bouton affiche « Annulation… » pendant l'enregistrement), ou sur « Garder la vente » : rien ne change. Fermer la boîte de dialogue sans choisir garde aussi la vente.
3. Dans la vente, qui reste ouverte à sa place, l'app confirme « Vente annulée : elle ne compte plus dans le bilan. ». Elle relit aussitôt l'événement, le bilan et les ventes : la vente se lit « Annulée à 22:30 », sans « Annuler la vente », et le bilan ne la compte plus, même une fois la buvette clôturée ; pendant le service, « Calculé à » donne l'heure de cette relecture. Cliquez sur « Voir le bilan » pour remonter en haut du bilan.

L'app ne rappelle rien à rendre : le client est en général reparti, et s'il faut lui rendre de l'argent, c'est à vous de le faire. Il n'y a pas de motif à donner, et une vente annulée ne se rétablit pas. Une buvette clôturée le reste : la caisse des bénévoles ne rouvre pas.

Ce que l'app signale, dans la vente concernée (un seul message à la fois dans la page) :

| Situation | Ce qui se passe |
|---|---|
| La vente a déjà été annulée entre-temps, par un bénévole ou depuis un autre onglet | « Cette vente est déjà annulée. » ; les ventes sont relues, et la vente se lit annulée, à l'heure de sa première annulation (« Annulée à 15:44 ») |
| L'app ne retrouve pas la vente | « Vente introuvable : elle n'est pas annulée. » |
| Le serveur ne répond pas pendant l'annulation | « Impossible de joindre le serveur. La vente n'est peut-être pas annulée : réessayez. » s'affiche dans la boîte de dialogue, qui reste ouverte. Cliquez de nouveau sur « Annuler la vente » : si le premier essai était passé, l'app répond « Cette vente est déjà annulée. ». « Garder la vente » referme la boîte de dialogue |
| Le serveur ne répond pas quand l'app relit le bilan et les ventes | « Vente annulée : elle ne compte plus dans le bilan. » reste affiché, et « Impossible de joindre le serveur. Réessayez. » s'affiche au-dessus des chiffres et des ventes d'avant |
| La session a expiré | L'app vous ramène à la connexion ; la vente n'est pas annulée |

### Clôturer la buvette

À quoi ça sert : en fin d'événement, arrêter les ventes pour de bon et fermer la caisse des bénévoles, avant de compter la caisse avec le « Bilan ». Clôturez une fois les derniers clients servis et les derniers gobelets rendus : après la clôture, plus rien ne s'encaisse ni ne s'annule à la caisse, et plus aucune consigne ne se rend. Vous pourrez encore annuler une vente depuis la liste des ventes (voir [Annuler une vente après coup](#annuler-une-vente-après-coup)).

1. Sur la page de l'événement, sous son état « Ouverte », cliquez sur « Clôturer la buvette ». Le bouton est là dès que la buvette est ouverte, même si elle n'a rien vendu.
2. L'app demande « Clôturer la buvette ? » et prévient : « Plus aucune vente ne pourra être enregistrée et les bénévoles n'auront plus accès à la caisse. La clôture est définitive. ». Cliquez sur « Clôturer la buvette » pour confirmer (le bouton affiche « Clôture… » pendant l'enregistrement), ou sur « Garder la buvette ouverte » : rien ne change, la buvette reste « Ouverte ».
3. L'app confirme « La buvette est clôturée. » et l'événement passe « Clôturée », sur sa page comme dans « Mes événements », avec l'heure de la clôture (« Clôturée le 13/06/2027 à 23:10 »). « Clôturer la buvette » et « Partager la caisse aux bénévoles » disparaissent, et « Bilan provisoire » devient « Bilan » (voir [Suivre les ventes avec le bilan](#suivre-les-ventes-avec-le-bilan)). La carte reste affichée telle qu'elle a été servie.

La clôture est définitive : une buvette clôturée ne se rouvre pas. Les bénévoles ne sont pas prévenus sur le moment : ils lisent « La caisse est fermée. » au prochain appui sur leur téléphone, et la commande qu'ils composaient comme les gobelets rendus qu'ils comptaient sont perdus (voir [Quand la buvette est clôturée](#quand-la-buvette-est-clôturée)). La date de l'événement n'empêche pas de clôturer.

Ce que l'app refuse, avec le message affiché en haut de la page, qui montre ensuite l'événement tel qu'il est enregistré :

| Situation | Message |
|---|---|
| La buvette a déjà été clôturée, par exemple depuis un autre onglet | « La buvette est déjà clôturée : la page montre son état actuel. » |
| Quelqu'un d'autre a modifié l'événement au même moment | « L'événement a été modifié entre-temps. Vérifiez-le puis recommencez. » |

Si l'événement n'existe plus, la page affiche « Événement introuvable ». Si le serveur ne répond pas : « Impossible de joindre le serveur. Réessayez. », et la question « Clôturer la buvette ? » reste affichée pour réessayer. Si la session a expiré, l'app vous ramène à la connexion, puis à la page de l'événement, toujours « Ouverte ».

## Bénévole

Le bénévole tient la caisse de la buvette pendant l'événement, sur son téléphone. Il n'a ni compte ni mot de passe : le lien de la caisse et le code d'accès bénévoles, donnés par l'organisateur, lui suffisent.

### Entrer dans la caisse

À quoi ça sert : ouvrir sur son téléphone la caisse de la buvette, avec la carte et ses prix, pour y saisir les commandes des clients, les encaisser, en cas d'erreur annuler la vente tout juste enregistrée, et rendre la consigne des gobelets que les clients rapportent (voir [Saisir une commande](#saisir-une-commande), [Encaisser une commande](#encaisser-une-commande), [Annuler une vente](#annuler-une-vente) et [Rendre des gobelets](#rendre-des-gobelets)).

1. Scannez le QR code que l'organisateur montre une fois la buvette ouverte, ou ouvrez le lien qu'il vous a envoyé. Le téléphone affiche « Caisse bénévoles », sans demander de mot de passe ; la page ne montre rien de l'événement tant que le code n'est pas tapé.
2. Tapez le code d'accès bénévoles que l'organisateur vous a donné dans « Code d'accès » (le téléphone propose son clavier de chiffres), puis appuyez sur « Entrer » (le bouton affiche « Vérification… » pendant la vérification).
3. La caisse s'ouvre : le nom de l'événement, par exemple « Fête du village », puis « Carte », avec chaque article dans l'ordre de la carte et son prix (« Limonade 25 cl », « 2,00 € »), et, si la buvette prête des gobelets, la consigne (« Consigne gobelet : 1,00 € »). L'onglet du navigateur prend le nom de l'événement.

La caisse ne montre ni le code d'accès ni le fond de caisse.

Ce que l'app retient : vous restez dans la caisse 12 heures sur ce téléphone. En rechargeant la page ou en rouvrant le lien, même après avoir fermé l'onglet, la caisse revient après « Chargement de la caisse… », sans retaper le code. Cela ne vaut que pour cet événement : le lien de la caisse d'une autre buvette redemande son propre code. Plusieurs bénévoles peuvent être dans la même caisse en même temps, chacun sur son téléphone. L'organisateur, même connecté, tape le code comme un bénévole.

Ce que l'app refuse :

| Situation | Message |
|---|---|
| Code faux, code qui n'a pas le bon nombre de chiffres, ou code d'une autre buvette | « Code incorrect. », sous le champ, qui est vidé pour une nouvelle saisie |
| Buvette encore en préparation | « La buvette n'est pas encore ouverte. » |
| Buvette clôturée | « La caisse est fermée. », à la place du champ « Code d'accès » (voir [Quand la buvette est clôturée](#quand-la-buvette-est-clôturée)) |
| Lien qui ne correspond à aucun événement | « Cette caisse n'existe pas. » |
| Nouvel essai après 5 codes faux en une minute sur ce téléphone, ou après 30 pour la buvette, tous téléphones confondus | « Trop d'essais. Réessayez dans une minute. » |

Sauf « Code incorrect. » et « La caisse est fermée. », ces messages s'affichent en haut de la page et le code tapé reste en place. Après « Trop d'essais. Réessayez dans une minute. », même le bon code est refusé sur ce téléphone, une minute au plus : les essais reviennent tous d'un coup à la fin de la minute en cours ; un collègue entre normalement depuis le sien, sauf si la buvette entière a reçu 30 codes faux dans la minute. Un bénévole déjà dans la caisse n'est jamais gêné par ces refus.

Au bout de 12 heures, la page affiche « Votre accès a expiré, saisissez à nouveau le code. » avec le champ « Code d'accès » vide : retapez le code. Si le serveur ne répond pas quand vous appuyez sur « Entrer » : « Impossible de joindre le serveur. Réessayez. », et le code tapé reste en place ; quand vous revenez dans la caisse, le même message s'affiche avec le bouton « Réessayer ».

### Saisir une commande

À quoi ça sert : au comptoir, composer la commande d'un client sur la carte, gobelets compris, et lire le total à lui demander. L'app fait tous les calculs. Saisir une commande ne l'enregistre pas : elle le devient une fois encaissée (voir [Encaisser une commande](#encaisser-une-commande)).

1. Dans la caisse, sous « Carte », chaque article porte « − », sa quantité et « + ». Appuyez sur « + » pour ajouter l'article à la commande, sur « − » pour en retirer un (un lecteur d'écran les annonce « Ajouter Limonade 25 cl » et « Retirer Limonade 25 cl »). « − » n'apparaît que pour un article déjà dans la commande. Il n'y a aucun chiffre à taper.
2. Si la buvette prête des gobelets, la ligne « Gobelets », sous la carte, se règle de la même façon (« Ajouter un gobelet », « Retirer un gobelet »), sous le rappel « Consigne gobelet : 1,00 € ». Une nouvelle commande compte 0 gobelet : ajoutez ceux que le client prend, aucun s'il a déjà le sien. Une commande peut ne compter que des gobelets.
3. En bas de l'écran, lisez le total, par exemple « Total : 8,50 € ».
4. Encaissez la commande (voir [Encaisser une commande](#encaisser-une-commande)) : la caisse repart alors d'une commande vide pour le client suivant. Pour abandonner une commande sans l'encaisser, appuyez sur « Vider la commande » : l'app demande « Vider la commande ? » ; appuyez sur « Vider » pour repartir d'une commande vide, ou sur « Annuler » pour garder la commande.

Ce que l'app calcule pour vous : le montant de chaque article commandé (2 « Limonade 25 cl » à 2,00 € : « 4,00 € »), affiché au bout de sa ligne ; la consigne des gobelets (2 gobelets à 1,00 € : « 2,00 € ») ; et le total, articles et consigne compris. Une commande vide affiche « Commande vide » et « Total : 0,00 € ». Après chaque appui, la quantité change tout de suite ; le temps que l'app recalcule, les montants passent en gris et le total affiche « Total : Calcul… ». Les prix et la consigne sont ceux figés à l'ouverture de la buvette.

Si la buvette ne prête pas de gobelets, la caisse n'affiche ni « Gobelets » ni « Consigne gobelet », ni « Gobelets rendus ».

Ce que l'app retient : la commande en cours reste sur le téléphone tant qu'elle n'est ni encaissée ni vidée, même si la page se recharge ou si l'onglet se ferme. Chaque bénévole compose sa propre commande sur son téléphone, sans gêner les autres.

Ce que l'app signale :

| Situation | Ce qui se passe |
|---|---|
| Le serveur ne répond pas | « Impossible de joindre le serveur. Réessayez. » au-dessus du total, qui affiche « Total : — » ; la commande reste en place, et « Réessayer » relance le calcul |
| La commande gardée sur le téléphone ne correspond plus à la buvette, par exemple un article qui n'est plus sur la carte | « Cette commande n'était plus valable : elle a été vidée. », et la commande repart vide |
| L'accès a expiré (12 heures) | La page affiche « Votre accès a expiré, saisissez à nouveau le code. » ; une fois le code retapé, la commande en cours revient |
| La buvette n'existe plus | La page affiche « Cette caisse n'existe pas. », et la commande en cours est oubliée |
| La buvette a été clôturée | La page affiche « La caisse est fermée. », et la commande en cours est perdue (voir [Quand la buvette est clôturée](#quand-la-buvette-est-clôturée)) |

### Encaisser une commande

À quoi ça sert : une fois la commande saisie et le total annoncé au client, enregistrer la vente, payée en espèces ou par carte bancaire. L'app retient seulement le moyen de paiement, pour que l'organisateur sache en fin d'événement ce que la caisse doit contenir (voir [Suivre les ventes avec le bilan](#suivre-les-ventes-avec-le-bilan)).

Les boutons « Espèces » et « Carte » s'affichent en bas de l'écran, sous le total, dès que la commande compte au moins un article ou un gobelet ; une commande vide n'en affiche aucun. Ils restent grisés le temps que l'app recalcule le total. Si l'organisateur a indiqué que la buvette n'accepte pas la carte bancaire, seul « Espèces » s'affiche, sans autre mention.

En espèces :

1. Prenez les espèces du client et rendez-lui la monnaie : l'app ne demande pas la somme reçue et ne calcule pas la monnaie à rendre.
2. Appuyez sur « Espèces » : la vente est enregistrée tout de suite, sans confirmation (le bouton affiche « Enregistrement… » pendant l'enregistrement).

Par carte, quand la buvette l'accepte :

1. Appuyez sur « Carte ». L'app affiche le montant à taper, par exemple « Saisissez 8,50 € sur le terminal de paiement ».
2. Tapez ce montant sur le terminal de paiement et faites payer le client. L'app ne pilote pas le terminal et ne sait pas si le paiement est passé : c'est vous qui le confirmez.
3. Si le terminal accepte le paiement, appuyez sur « Paiement accepté » : la vente est enregistrée (le bouton affiche « Enregistrement… »). Si le paiement est refusé ou si le client change d'avis, appuyez sur « Annuler » : rien n'est enregistré et la commande reste telle quelle, à encaisser autrement ou à modifier.

Une fois la vente enregistrée, la caisse revient d'elle-même à une commande vide (« Commande vide », « Total : 0,00 € ») et confirme « Vente enregistrée », avec à côté le bouton « Annuler la vente » (voir [Annuler une vente](#annuler-une-vente)) ; ce message disparaît au premier appui de la commande suivante.

Pendant l'étape « Carte » et pendant l'enregistrement, « + » et « − » ne répondent pas : la commande ne change plus tant que le paiement est en cours.

Attention : un appui par erreur sur « Espèces » enregistre la vente. Annulez-la aussitôt, avant de commencer la commande suivante (voir [Annuler une vente](#annuler-une-vente)).

Ce que l'app signale :

| Situation | Ce qui se passe |
|---|---|
| Le serveur ne répond pas pendant l'enregistrement | « Impossible de joindre le serveur. La vente n'est peut-être pas enregistrée : réessayez. », et le bouton « Réessayer » remplace « Espèces » et « Carte ». La commande reste en place. Appuyez sur « Réessayer » sans modifier la commande : même si le premier essai était passé, l'app n'enregistre qu'une seule vente. Pour une carte, « Réessayer » ne redemande pas le montant |
| Vous modifiez ou videz la commande au lieu de réessayer | Le message disparaît, et la commande modifiée s'encaisse comme une nouvelle vente : si le premier essai était passé, il reste enregistré |
| La page s'est rechargée avant la réponse | La commande revient avec « Espèces » et « Carte » : appuyez sur le même moyen de paiement, l'app n'enregistre qu'une seule vente, et propose « Annuler la vente » comme après tout encaissement |
| Un essai resté sans réponse avait déjà enregistré la vente, et vous touchez ensuite l'autre moyen de paiement | « Cette commande était déjà encaissée : la vente est enregistrée. » ; la caisse repart d'une commande vide, sans seconde vente. La vente garde le moyen de paiement du premier essai, et ne peut plus être annulée : « Annuler la vente » n'est pas proposé |
| La commande gardée sur le téléphone ne correspond plus à la buvette | « Cette commande n'était plus valable : elle a été vidée. », rien n'est enregistré et la commande repart vide |
| L'accès a expiré (12 heures) | La page affiche « Votre accès a expiré, saisissez à nouveau le code. » ; une fois le code retapé, la commande revient avec « Espèces » et « Carte », et l'encaisser de nouveau n'enregistre qu'une seule vente |
| La buvette n'existe plus | La page affiche « Cette caisse n'existe pas. », et la commande en cours est oubliée |
| La buvette a été clôturée | La page affiche « La caisse est fermée. » : la vente n'est pas enregistrée, et la commande est perdue |

### Annuler une vente

À quoi ça sert : revenir sur la vente que vous venez d'enregistrer, après un appui par erreur, un mauvais moyen de paiement ou un client qui change d'avis. La vente n'est pas effacée : elle reste enregistrée comme annulée, et le bilan de l'organisateur la compte à part, hors de tout total. Sa commande revient à l'écran, pour être corrigée et encaissée de nouveau.

1. Juste après l'encaissement, à côté de « Vente enregistrée », appuyez sur « Annuler la vente ».
2. Une boîte de dialogue demande, par exemple, « Annuler la vente de 4,00 € en espèces ? » (« Annuler la vente de 2,50 € par carte ? » pour une vente payée par carte). Appuyez sur « Annuler la vente » pour confirmer (le bouton affiche « Annulation… » pendant l'enregistrement), ou sur « Garder la vente » : rien ne change, et « Vente enregistrée » reste affiché avec « Annuler la vente ». Fermer la boîte de dialogue sans choisir garde aussi la vente.
3. L'app rappelle ce qu'il faut rendre au client : « Vente annulée. Si le client a payé, rendez-lui 4,00 €. » pour des espèces, « Vente annulée. Si le client a payé, remboursez 4,00 € sur le terminal de paiement. » pour une carte. C'est vous qui rendez l'argent : l'app ne pilote ni la caisse ni le terminal de paiement.
4. La commande de la vente annulée revient telle qu'elle était, articles et gobelets compris, avec son total. Modifiez-la si besoin, puis encaissez-la de nouveau, au besoin par l'autre moyen de paiement : c'est une nouvelle vente, et la vente annulée le reste. Si le client repart, appuyez sur « Vider la commande ».

Jusqu'à quand : seule la vente que vous venez d'enregistrer sur ce téléphone s'annule, tant que « Vente enregistrée » est affiché, sans limite de temps. Le premier appui de la commande suivante ou un rechargement de la page retire « Annuler la vente » : la vente ne peut alors plus être annulée depuis la caisse. Une vente plus ancienne, ou encaissée sur un autre téléphone, ne s'annule pas depuis la caisse : l'organisateur peut l'annuler depuis la liste des ventes.

Le rappel de ce qu'il faut rendre disparaît au premier changement de la commande revenue, quand vous la videz ou quand vous l'encaissez ; il ne revient pas après un rechargement de la page, mais la commande, elle, est gardée.

Ce que l'app signale :

| Situation | Ce qui se passe |
|---|---|
| Le serveur ne répond pas pendant l'annulation | « Impossible de joindre le serveur. La vente n'est peut-être pas annulée : réessayez. » s'affiche dans la boîte de dialogue, qui reste ouverte. Appuyez de nouveau sur « Annuler la vente ». Si le premier essai était passé, la vente est déjà annulée : « Cette vente est déjà annulée. » remplace « Vente enregistrée », sans rappel de ce qu'il faut rendre, et la commande reste vide. « Garder la vente » referme la boîte de dialogue, et « Annuler la vente » reste proposé |
| La vente a déjà été annulée, par exemple par l'organisateur | La boîte de dialogue se ferme, et « Cette vente est déjà annulée. » remplace « Vente enregistrée », sans « Annuler la vente » ; la commande reste vide |
| L'app ne retrouve pas la vente | « Vente introuvable : elle n'est pas annulée. » remplace « Vente enregistrée », sans « Annuler la vente » ; la commande reste vide |
| L'accès a expiré (12 heures) | La page affiche « Votre accès a expiré, saisissez à nouveau le code. » ; la vente n'est pas annulée. Une fois le code retapé, la caisse s'ouvre sur une commande vide, sans « Annuler la vente » : cette vente ne peut plus être annulée depuis la caisse |
| La buvette a été clôturée | La boîte de dialogue se ferme et la page affiche « La caisse est fermée. » : la vente n'est pas annulée |

### Rendre des gobelets

À quoi ça sert : un client rapporte au comptoir un ou plusieurs gobelets réutilisables ; vous lui rendez leur consigne, en espèces. L'app enregistre le retour pour l'événement : le bilan de l'organisateur retire les consignes rendues des espèces attendues dans la caisse, et compte les gobelets qui ne sont jamais revenus (voir [Suivre les ventes avec le bilan](#suivre-les-ventes-avec-le-bilan)). Seule une buvette qui prête des gobelets le propose : sinon, la caisse n'affiche pas « Gobelets rendus ».

1. Dans la caisse, sous la ligne « Gobelets » de la commande, le cadre « Gobelets rendus » rappelle la consigne (« 1,00 € par gobelet ») et compte les gobelets que le client vous rend, 0 au départ. Appuyez sur « + » pour chaque gobelet, sur « − » pour en retirer un (un lecteur d'écran les annonce « Ajouter un gobelet rendu » et « Retirer un gobelet rendu »). « − » n'apparaît qu'à partir de 1 gobelet. Il n'y a aucun chiffre à taper.
2. Dès 1 gobelet compté, appuyez sur « Rembourser la consigne ».
3. Une boîte de dialogue demande, par exemple, « Rembourser la consigne de 2 gobelets ? » (« Rembourser la consigne de 1 gobelet ? » pour un seul), avec « 1,00 € par gobelet ». Appuyez sur « Rembourser » pour confirmer (le bouton affiche « Enregistrement… » pendant l'enregistrement), ou sur « Annuler » : rien n'est enregistré, et les gobelets comptés restent tels quels. Fermer la boîte de dialogue sans choisir revient au même. L'app pose la question parce qu'un retour enregistré ne s'annule pas.
4. L'app affiche ce qu'il faut rendre, par exemple « 2 gobelets rendus. Rendez 2,00 € au client. » (« 1 gobelet rendu. Rendez 1,00 € au client. » pour un seul), et le compteur repart de 0 pour le client suivant. C'est vous qui rendez l'argent, pris dans la caisse : l'app ne pilote pas la caisse.

Ce que l'app calcule pour vous : ce qu'il faut rendre, le nombre de gobelets multiplié par la consigne figée à l'ouverture de la buvette.

Toujours en espèces : la consigne se rend en espèces, même si le client l'avait payée par carte, puisque l'app ne sait pas avec quelle vente le gobelet est parti. La vente payée par carte reste telle quelle.

À part de la commande : rendre des gobelets ne touche pas à la commande en cours, ni à ses articles, ni à ses gobelets, ni à son total. Un client qui rapporte 2 gobelets et reprend une « Crêpe » se fait rendre 2,00 €, puis paie 2,50 €. L'app ne compare pas les gobelets rendus aux gobelets vendus : vous pouvez en rembourser plus que les ventes n'en comptent, l'écart se lit dans le bilan de l'organisateur.

Le rappel de ce qu'il faut rendre disparaît au premier changement de la commande, quand vous la videz, quand vous annulez la vente que vous venez d'encaisser (sa commande revient), quand vous changez les gobelets rendus ou quand la page se recharge. Encaisser la commande en cours telle quelle le laisse affiché, à côté de « Vente enregistrée ». Pendant l'étape « Carte » et pendant l'enregistrement d'une vente, « + », « − » et « Rembourser la consigne » ne répondent pas.

Ce que l'app retient : les gobelets comptés et pas encore remboursés restent sur le téléphone, même si la page se recharge ou si l'onglet se ferme. Chaque bénévole compte les siens sur son téléphone : plusieurs bénévoles peuvent rendre des gobelets en même temps.

Ce que l'app signale :

| Situation | Ce qui se passe |
|---|---|
| Le serveur ne répond pas pendant l'enregistrement | « Impossible de joindre le serveur. Le retour n'est peut-être pas enregistré : réessayez. » s'affiche dans la boîte de dialogue, qui reste ouverte avec sa question. Appuyez de nouveau sur « Rembourser » : même si le premier essai était passé, l'app n'enregistre qu'un retour. Si vous appuyez sur « Annuler », le message reste affiché sous « Gobelets rendus », avec les gobelets comptés et « Rembourser la consigne » : le retour est peut-être enregistré alors que vous n'avez rien rendu |
| Vous changez les gobelets rendus au lieu de réessayer | Le message disparaît, et les gobelets comptés se remboursent comme un nouveau retour : si le premier essai était passé, il reste enregistré |
| La page s'est rechargée avant la réponse | Les gobelets comptés reviennent : appuyez sur « Rembourser la consigne », puis sur « Rembourser », l'app n'enregistre qu'un retour |
| Les gobelets gardés sur le téléphone ne valent plus, par exemple comptés dans deux onglets à la fois | « Ce retour n'a pas été enregistré : recomptez les gobelets. » ; la boîte de dialogue se ferme et le compteur repart de 0. Le message disparaît dès que vous comptez de nouveau un gobelet |
| L'accès a expiré (12 heures) | La page affiche « Votre accès a expiré, saisissez à nouveau le code. » ; une fois le code retapé, les gobelets comptés reviennent, et les rembourser n'enregistre qu'un retour |
| La buvette n'existe plus | La page affiche « Cette caisse n'existe pas. », et les gobelets comptés comme la commande en cours sont oubliés |
| La buvette a été clôturée | La boîte de dialogue se ferme et la page affiche « La caisse est fermée. » : le retour n'est pas enregistré, et les gobelets comptés comme la commande en cours sont perdus (voir [Quand la buvette est clôturée](#quand-la-buvette-est-clôturée)) |

### Quand la buvette est clôturée

En fin d'événement, l'organisateur clôture la buvette : la caisse ferme pour de bon. L'app ne vous prévient pas sur le moment : au prochain appui (sur « + » ou « − », « Espèces », « Paiement accepté », « Annuler la vente », « Rembourser »), en revenant dans la caisse ou en tapant le code, la page affiche « Caisse bénévoles » et « La caisse est fermée. », à la place de la carte et de la commande, sans champ de code ni autre bouton que celui du thème. Il n'y a plus rien à faire dans la caisse.

Ce qui était en cours n'est pas enregistré : la commande que vous composiez est perdue, une commande que vous encaissiez à ce moment-là n'est pas enregistrée comme vente, une vente que vous annuliez reste payée (seul l'organisateur peut encore l'annuler), et les gobelets rendus que vous comptiez sont oubliés, sans retour enregistré. Rouvrir le lien de la caisse affiche le même message.

## Pas encore possible

- Modifier ou supprimer un événement préparé.
- Ranger à part les événements passés dans « Mes événements ».
- Servir plusieurs associations, chacune avec son compte et sa connexion : l'app n'en sert qu'une, fixée à l'installation.
- Changer l'ordre des articles de la carte : ils restent dans l'ordre où ils ont été ajoutés.
- Reprendre la carte d'un autre événement dans une carte qui a déjà des articles, ou n'en reprendre qu'une partie : retirez d'abord les articles, reprenez tout, puis retouchez.
- Annuler une reprise : retouchez ou retirez ensuite ce qui a été repris.
- Marquer un article en rupture pendant le service.
- Saisir les espèces reçues et lire la monnaie à rendre : le bénévole la calcule lui-même.
- Faire payer par carte depuis l'app : le montant se tape à la main sur le terminal de paiement, que l'app ne pilote pas et dont elle ne vérifie pas le paiement.
- Retirer ou rétablir le paiement par carte bancaire une fois la buvette ouverte, par exemple si le terminal de paiement tombe en panne : le réglage se fait avant l'ouverture, et les bénévoles encaissent alors en espèces sans appuyer sur « Carte ».
- Annuler, depuis la caisse, une vente plus ancienne que celle que le bénévole vient d'enregistrer, ou encaissée sur un autre téléphone : seul l'organisateur l'annule, depuis la liste des ventes.
- Rembourser le client depuis l'app : après une annulation à la caisse, l'app rappelle seulement ce qu'il faut rendre ; après une annulation par l'organisateur, elle ne rappelle rien.
- Rétablir une vente annulée, ou donner le motif d'une annulation.
- Annuler un retour de gobelets enregistré par erreur.
- Rendre la consigne d'un gobelet par carte : elle se rend toujours en espèces.
- Retrouver les retours de gobelets enregistrés un par un : le bilan n'en donne que les totaux.
- Chercher une vente par un numéro, filtrer ou rechercher les ventes : la liste les montre toutes, la plus récente d'abord, et une vente n'a pas de numéro.
- Quitter la caisse depuis le téléphone du bénévole : l'accès finit seul au bout de 12 heures.
- Utiliser la caisse sans connexion au serveur.
- Modifier la carte ou la consigne une fois la buvette ouverte, ou revenir « En préparation ».
- Saisir les espèces comptées dans la caisse et lire l'écart avec les espèces attendues : l'organisateur compte la caisse et compare lui-même avec le bilan.
- Rouvrir une buvette clôturée.
- Prévenir les bénévoles au moment de la clôture : ils l'apprennent au prochain appui sur leur téléphone.
- Changer le mot de passe de l'organisateur depuis l'app : il est fixé à l'installation.
