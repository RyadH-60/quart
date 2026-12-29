# Horaires

Planning, heures et paie estimée pour l'intérim. Chaque personne a ses données, uniquement sur son téléphone.

## Installer sur iPhone
Ouvre https://ryadh-60.github.io/quart/ dans Safari > Partager > « Sur l'écran d'accueil » > Ajouter. Ouvre ensuite Horaires depuis son icône.

## Règles de calcul
- Fin avant le début : le créneau finit le lendemain et compte dans son jour de début.
- Nuit entre deux mois : coupée à minuit, la pause est partagée selon la durée de chaque côté.
- Changement d'heure : la durée réelle est comptée.
- « Fait » : le créneau est terminé. Sinon, il est « prévu ».
- Heures de nuit : de 21 h à 6 h.
- Heures sup : par semaine et par mission, +25 % de la 36e à la 43e heure, +50 % ensuite.
- Prime de fin de mission : 10 % du brut. Congés payés : 10 % du brut, prime comprise.
- La paie est une estimation brute : un accord d'entreprise ou un contrat peut prévoir autre chose.

## Modifier l'appli
Après chaque changement, augmente le numéro `VERSION` dans `sw.js`, sinon les téléphones gardent l'ancienne version.
