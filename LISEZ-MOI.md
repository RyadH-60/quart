# Quart – mes heures

Planning et compteur d'heures de travail. Chaque personne a ses données, uniquement sur son téléphone.

## Installer sur iPhone
Ouvre https://ryadh-60.github.io/quart/ dans Safari > Partager > « Sur l'écran d'accueil » > Ajouter. Ouvre ensuite Quart depuis son icône.

## Règles de calcul
- Fin avant le début : le créneau finit le lendemain et compte dans son jour de début.
- Nuit entre deux mois : coupée à minuit, la pause est partagée selon la durée de chaque côté.
- Changement d'heure : la durée réelle est comptée (1 h de moins en mars, 1 h de plus en octobre).
- « Fait » : le créneau est terminé. Sinon, il est « prévu ».
- Heures de nuit : de 21 h à 6 h.

## Modifier l'appli
Après chaque changement, augmente le numéro `VERSION` dans `sw.js`, sinon les téléphones gardent l'ancienne version.
