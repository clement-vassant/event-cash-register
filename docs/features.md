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

L'organisateur prépare l'événement avant le jour J, depuis un ordinateur ou un téléphone. Il n'y a qu'un organisateur, avec un seul mot de passe, fixé par la personne qui installe l'app.

### Se connecter

À quoi ça sert : ouvrir l'espace organisateur, seul endroit où l'on prépare un événement.

1. Ouvrez l'app : sans connexion, elle affiche « Connexion organisateur ».
2. Tapez le mot de passe dans « Mot de passe », puis cliquez sur « Se connecter » (le bouton affiche « Connexion… » pendant la vérification).
3. L'app ouvre le formulaire « Nouvel événement », ou la page que vous aviez demandée avant de vous connecter.

Ce que l'app refuse :

- un mot de passe faux ou vide : « Mot de passe incorrect » s'affiche sous le champ, qui est vidé pour une nouvelle saisie ;
- si le serveur ne répond pas : « Impossible de joindre le serveur. Réessayez. »

La connexion dure 12 heures au plus, de quoi tenir une journée d'événement. Elle ne vaut que pour l'onglet du navigateur : elle survit à un rechargement de la page, mais il faut se reconnecter après avoir fermé l'onglet ou dans un nouvel onglet.

### Se reconnecter quand la session a expiré

Au bout de 12 heures, ou si l'app ne reconnaît plus la connexion, la prochaine action vous ramène à « Connexion organisateur » avec le message « Votre session a expiré, reconnectez-vous ». Une fois le mot de passe retapé, l'app vous ramène sur la page où vous étiez. Un formulaire en cours de saisie n'est pas gardé : il faut le remplir à nouveau.

### Se déconnecter

Cliquez sur « Se déconnecter », en haut de chaque page de l'espace organisateur. L'app revient à « Connexion organisateur » et redemandera le mot de passe pour toute page de l'espace organisateur. Pensez-y sur un appareil partagé.

### Préparer un événement

À quoi ça sert : créer l'événement avant le jour J, avec l'argent de départ de la caisse et le code que les bénévoles taperont sur leur téléphone.

1. Dans « Nouvel événement » (la page qui s'ouvre après la connexion), remplissez :
   - « Nom de l'événement », par exemple « Fête du village » ;
   - « Date », le jour de l'événement ; une date passée est acceptée ;
   - « Fond de caisse (€) », les espèces présentes dans la caisse à l'ouverture, par exemple « 150 » ou « 150,50 » (virgule ou point, deux décimales au plus) ; 0 est accepté ;
   - « Code d'accès bénévoles », 4 à 6 chiffres de votre choix ; un zéro au début est gardé (« 0482 »). Deux événements peuvent avoir le même code.
2. Cliquez sur « Préparer l'événement » (le bouton affiche « Création… » pendant l'enregistrement).
3. L'app ouvre la page de l'événement.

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

La page de l'événement s'ouvre juste après sa préparation. Elle affiche :

- le nom de l'événement et son état, « En préparation » ;
- « Date », écrite en toutes lettres (« lundi 14 juin 2027 ») ;
- « Fond de caisse », en euros (« 150,00 € ») ;
- « Code d'accès bénévoles », en clair, à transmettre aux bénévoles ;
- « Carte », vide pour l'instant : « Aucun article sur la carte pour l'instant. »

Gardez l'adresse de cette page (favori ou lien copié) : l'app n'a pas encore de liste des événements, c'est le seul moyen d'y revenir. Si l'adresse ne correspond à aucun événement, la page affiche « Événement introuvable » et propose « Préparer un nouvel événement ». Une adresse inconnue de l'app affiche « Page introuvable ».

## Bénévole

Rien pour l'instant : l'écran de vente n'existe pas encore. Le code d'accès bénévoles choisi à la préparation servira à l'ouvrir.

## Pas encore possible

- Lister ses événements, modifier ou supprimer un événement préparé.
- Composer la carte : ajouter des articles, leurs prix et la consigne gobelet.
- Ouvrir la buvette et encaisser, pour les bénévoles : vente en espèces avec le rendu de monnaie, ou par carte bancaire (le montant est saisi à la main sur le terminal SumUp, l'app ne le pilote pas).
- Rendre la consigne des gobelets rapportés.
- Clôturer la buvette : total de caisse, comptage des espèces et détail des ventes en fin d'événement.
- Changer le mot de passe de l'organisateur depuis l'app : il est fixé à l'installation.
