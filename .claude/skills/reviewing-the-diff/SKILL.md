---
name: reviewing-the-diff
description: Relire une fois le diff fini de la branche, contre la définition de « fini » et les règles de CLAUDE.md, avant de passer la PR prête pour revue. À utiliser quand le travail d'une PR est fini, ou quand un humain demande une relecture.
---

Tu relis le diff de la PR une fois son travail fini, dans la session qui l'a écrit. Une relecture dans un sous-agent coûtait environ 45 % de plus et prenait plus de deux fois plus de temps, pour les mêmes points trouvés : relis-le toi-même, mais comme un relecteur exigeant qui ne l'aurait pas écrit. Ne te fie pas à ce que tu crois avoir fait : relis le diff réel.

1. Relis la définition de « fini » et les règles de `CLAUDE.md` : c'est ta grille. Puis le diff entier : `git diff origin/main...HEAD` et `git log origin/main..HEAD`, et ce qu'il faut du code autour pour juger.
2. Vérifie :
   - **Correction** : bugs, cas limites (montant à zéro, dernier article, buvette fermée pendant une vente, double appui), arrondis, concurrence sur un agrégat, compilation des appelants d'une signature changée.
   - **Chaque règle de `CLAUDE.md`** que le diff touche (« Règles de travail », « Code attendu », « Tests »), et le skill `object-calisthenics` sur le code nouveau du domaine et des use cases.
   - **Fini** : chaque point de la définition de « fini » de `CLAUDE.md`, en particulier chaque `Example` de `docs/use-cases/` (et chaque ligne d'un `Scenario Outline`) couvert par un test au bon niveau, et la doc qui suit le changement.
   - **Scénarios** : si le diff touche `docs/use-cases/`, les dix règles de formulation du skill `writing-bdd-scenarios`.
3. Classe ce que tu trouves :
   - **bloquant** : ce qui casse (compilation, comportement de la spec, test), une règle de `CLAUDE.md` enfreinte, du code sans test ou « pour plus tard », une règle métier dans un adaptateur de persistance ou dans le front, une donnée sensible dans un log, un point de « fini » manquant ;
   - **suggestion** : le reste, dont une règle d'object calisthenics enfreinte, avec le concept qui manque peut-être, sauf si le diff lit les valeurs d'un objet pour calculer à sa place (loi de Déméter), qui est bloquant.
4. Corrige les points bloquants, puis relance ce qu'ils touchent. Dans la description de la PR, résume en quelques lignes ce que la relecture a trouvé et corrigé, et ce qui n'a pas pu être lancé.
