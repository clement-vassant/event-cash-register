# Thème et composants d'interface du front

Le front s'appuie sur [MUI](https://mui.com/material-ui/) (`@mui/material`), avec un thème façon Material 3 construit à partir du bleu `#1D4ED8`. Ce document dit où vit ce thème et comment s'en servir dans un nouvel écran.

## Où vit le thème

| Fichier | Rôle |
|---|---|
| `frontend/src/theme/colorTokens.ts` | Rôles de couleur Material 3, clairs (`lightTokens`) et sombres (`darkTokens`), écrits en dur : aucune couleur n'est calculée à l'exécution |
| `frontend/src/theme/theme.ts` | `appTheme` : palettes claire et sombre, forme, typographie et réglages de chaque composant MUI |
| `frontend/src/theme/m3.d.ts` | Augmentation des types MUI : `palette.m3`, `palette.preparation` et `palette.open` (couleurs de `Chip`), et la variante de bouton `tonal` |
| `frontend/src/theme/AppThemeProvider.tsx` | Fournit `appTheme` et `CssBaseline` à toute l'app ; mémorise le thème choisi |
| `frontend/src/theme/ThemeModeToggle.tsx` | Bouton de bascule clair / sombre de la barre du haut |
| `frontend/src/theme/VolunteerScope.tsx` | Portée des écrans bénévoles : cibles tactiles de 56 px |
| `frontend/src/layout/AppShell.tsx` | Coque de chaque page : barre du haut et zone principale |
| `frontend/src/ui/Banner.tsx` | Bandeau de message (succès, information, erreur) |

`frontend/src/main.tsx` charge la police Roboto auto-hébergée (`@fontsource/roboto`, graisses 400, 500 et 700) et enveloppe `<App />` dans `<AppThemeProvider>`.

## Couleurs

`colorTokens.ts` contient les rôles Material 3 générés une fois depuis `#1D4ED8`, avec deux ajustements : `primary` en clair est forcé à `#1D4ED8`, et deux rôles propres à l’app servent aux puces de statut d’un événement (`ui/EventStatusChip.tsx`) : `preparation` / `onPreparation`, une teinte ambre exposée aussi en `palette.preparation` (`<Chip color="preparation">` pour la puce « En préparation »), et `open` / `onOpen`, un vert exposé en `palette.open` (`<Chip color="open">` pour la puce « Ouverte »).

| Rôle | Clair | Sombre |
|---|---|---|
| `preparation` / `onPreparation` | `#FFDDB3` / `#2A1700` | `#5C4200` / `#FFDDB3` |
| `open` / `onOpen` | `#B7F1B9` / `#002107` | `#1E5129` / `#B7F1B9` |

Seule exception aux couleurs du thème : le QR code de la caisse bénévoles reste noir sur blanc dans les deux thèmes, pour rester lisible par un téléphone.

`theme.ts` les branche sur la palette MUI :

| Rôle Material 3 | Clé MUI |
|---|---|
| `primary` / `onPrimary` | `palette.primary.main` / `primary.contrastText` |
| `error` / `onError` | `palette.error.main` / `error.contrastText` |
| `surface` | `palette.background.default` |
| `surfaceContainerLow` | `palette.background.paper` |
| `onSurface` / `onSurfaceVariant` | `palette.text.primary` / `text.secondary` |
| `outlineVariant` | `palette.divider` |
| `preparation` / `onPreparation`, `open` / `onOpen` | `palette.preparation`, `palette.open` (`main` / `contrastText`) |
| tous les rôles, y compris ceux que MUI n'a pas (`secondaryContainer`, `surfaceContainer`, `preparation`…) | `palette.m3.<rôle>` |

Le thème est déclaré avec `cssVariables` : dans un `sx` ou un `styleOverrides`, une couleur se lit sur `theme.vars.palette…` pour suivre le thème clair ou sombre sans recalcul.

Usage des conteneurs : le bandeau de succès prend `primaryContainer`, celui d'information `secondaryContainer`, celui d'erreur `errorContainer` ; la barre du haut prend `surfaceContainer`, les boîtes de dialogue `surfaceContainerHigh`.

## Thème clair ou sombre

- `AppThemeProvider` démarre en clair (`defaultMode="light"`) et ne suit pas la préférence du système (`prefers-color-scheme`).
- `ThemeModeToggle` bascule le thème avec `useColorScheme()` de MUI. MUI mémorise le choix dans `localStorage`, sous la clé `cash-register-color-mode` (`COLOR_MODE_STORAGE_KEY`). Une valeur illisible redonne le thème clair.
- Le thème affiché se lit sur `<html>`, dans l'attribut `data-color-scheme` (`light` ou `dark`). Un test qui vérifie le thème regarde cet attribut.

## Construire un écran

### La coque `AppShell`

Chaque page est rendue dans `AppShell` :

- la barre du haut (rôle `banner`) porte le nom « Caisse buvette », la bascule de thème, puis les boutons passés dans la prop `actions` ;
- le nom de l'app dans la barre n'est pas un titre : **chaque page porte son propre `<h1>`** ;
- `children` est rendu dans `<main>`, avec une marge de 16 px sur mobile, 32 px à partir de 600 px, et une largeur de 1080 px au plus.

### Les écrans bénévoles dans `VolunteerScope`

Les bénévoles tapent debout et pressés : leurs écrans ont des cibles tactiles plus grandes. Toute route ou tout écran bénévole (encaissement, consigne…) s'enveloppe dans `VolunteerScope` :

```tsx
<VolunteerScope>
  <CheckoutScreen />
</VolunteerScope>
```

Dans cette portée, les boutons (`Button`) font au moins 56 px de haut avec un texte plus grand, les `IconButton` et `ToggleButton` 56 × 56 px, et les cases à cocher et boutons radio ont une zone cliquable élargie. Hors de la portée (écrans organisateur), boutons et `IconButton` font 48 px. On n'ajoute pas ces tailles bouton par bouton : la portée évite de les oublier.

### Les bandeaux `Banner`

Un message de succès, d'information ou d'erreur s'affiche avec `Banner` :

```tsx
<Banner tone="success">Article ajouté à la carte.</Banner>
<Banner tone="error">Impossible d’enregistrer l’article. Réessayez.</Banner>
```

- `tone` vaut `success`, `info` ou `error`. `success` et `info` sont annoncés poliment par les lecteurs d'écran (`role="status"`), `error` immédiatement (`role="alert"`).
- Le bandeau reste affiché : ni fermeture automatique, ni bouton de fermeture. L'écran le remplace au message suivant ou le retire en changeant d'état.
- `id` est facultatif : il permet à un autre élément de renvoyer au bandeau.

### Les boutons

- En plus des variantes de MUI (`contained`, `outlined`, `text`), le thème ajoute `variant="tonal"` : le bouton tonal de Material 3, sur fond `secondaryContainer`, pour une action qui compte sans être l'action principale de l'écran.
- Les boutons n'ont pas d'ombre et leur texte n'est pas en majuscules : c'est le thème qui le règle.

### Pas de styles CSS maison

- Pas de fichier `.css` ni de couleur, de taille ou de police écrite en dur dans un écran : on prend un composant MUI tel que le thème le règle.
- Un ajustement de mise en page (marge, alignement, `flexGrow`) passe par la prop `sx`, avec les unités du thème (`p: 2`) et ses couleurs (`theme.vars.palette.m3…`).
- Un réglage qui vaut pour tous les écrans va dans `theme.ts` (ou `VolunteerScope` s'il ne concerne que les bénévoles), pas dans l'écran.
- Les icônes s'importent une à une (`@mui/icons-material/DarkModeOutlined`), jamais depuis `@mui/icons-material` en bloc, pour garder les tests rapides.

### Garder les noms accessibles

Les tests d'écran et les tests e2e trouvent les éléments par leur rôle et leur nom accessible (`getByRole('button', { name: '…' })`) : ce nom fait partie du contrat de l'écran.

- Un bouton qui ne montre qu'une icône reçoit un `aria-label` en français, qui dit l'action (« Activer le thème sombre »).
- Les icônes décoratives portent `aria-hidden`.
- Un champ garde un `label` visible ; un titre de page reste un vrai `<h1>`.
- Passer un écran sur MUI ne change pas ses noms accessibles : si un nom change, c'est un changement de comportement, avec son test.

## Tester un écran

- Un écran qui utilise le thème se rend dans `<AppThemeProvider>` dans ses tests.
- `frontend/src/setupTests.ts` fournit `window.matchMedia` (absent de jsdom et lu par `useColorScheme`) et vide `localStorage` après chaque test, pour qu'un choix de thème ne déborde pas sur le test suivant.
