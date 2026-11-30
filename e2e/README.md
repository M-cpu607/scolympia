# Test de fumée navigateur

Vérifie que l'application tourne réellement — de l'écran de connexion
jusqu'au défilement du feed — **sans toucher au vrai Supabase**.

Utile pour deux choses :

- valider une modification du feed sans consommer votre quota de bande
  passante ni polluer la base ;
- travailler sur l'interface quand le projet Supabase est en pause, ou
  depuis un réseau qui bloque `*.supabase.co`.

## Lancer

```bash
npm i -D playwright && npx playwright install chromium   # une seule fois

node e2e/fake-supabase.mjs &                             # faux backend, port 8901
printf 'VITE_SUPABASE_URL=http://127.0.0.1:8901\nVITE_SUPABASE_ANON_KEY=faux\n' > .env.local
npm run build && npx vite preview --port 4173 &
node e2e/smoke.mjs
rm .env.local                                            # revenir au vrai backend
```

`CHROME_PATH` permet de désigner un Chromium déjà installé,
`SHOT_DIR` le dossier où déposer les captures.

## Ce qui est vérifié

1. La page d'accueil, puis l'écran de connexion, s'affichent.
2. Le lien « mot de passe oublié » mène bien à l'écran de réinitialisation.
3. La connexion fait basculer sur le feed, sans état vide à tort.
4. `author_name` s'affiche — le champ **à plat** renvoyé par `get_feed`,
   là où l'ancien code lisait un objet imbriqué `profiles.full_name`.
5. La carte montre le niveau de l'adversaire et la date du match, et **pas**
   la saison : la date la contient déjà.
6. La première page est bien limitée à 20 cartes, et le défilement infini
   charge la suivante (20 → 60), ce qui valide la pagination par curseur
   de bout en bout.
7. YouTube a été retiré : l'ancien lien YouTube que contient le faux fil
   n'apparaît pas, aucun lecteur YouTube n'est chargé, et le formulaire de
   publication ne propose plus que la vidéo filmée ou importée.
8. Le formulaire de publication ouvre avec le bloc « Le contexte » replié,
   et son ouverture révèle les cinq listes alimentées par les référentiels :
   postes restreints au sport choisi, saisons avec la courante en tête.
   L'en-tête annonce la durée maximale (30 s) et les publications restantes
   du jour (`FAUX_QUOTA=0` simule un quota épuisé : bouton « Reviens demain »).
9. La recherche rend des résultats et annonce un nombre « affichés », pas
   « trouvés » — la liste est paginée. Ses filtres s'ouvrent en panneau, dont
   le bouton annonce le résultat ; un filtre actif devient une pastille, qui
   le retire d'un geste. La loupe du fil ouvre ce même écran.
10. Le profil montre une galerie de vignettes et une ligne d'identité sans
    séparateur orphelin.
11. Aucune requête applicative en échec (les requêtes HEAD, que Chromium
    signale toujours comme interrompues, sont écartées).
12. Aucune erreur JavaScript.

Les échecs réseau vers Google Fonts sont comptés à
part : ce sont des hôtes externes, et ils échouent normalement derrière
un proxy restrictif sans que l'application soit en cause.

## Le faux backend

`fake-supabase.mjs` implémente le strict nécessaire :

| Route | Rôle |
|---|---|
| `POST /auth/v1/token` · `/signup` | renvoie une session valide, quel que soit le mot de passe |
| `GET /auth/v1/user` | l'utilisateur de cette session |
| `POST /rest/v1/rpc/get_feed` | 60 vidéos, **pagination par curseur incluse** |
| `GET /rest/v1/profiles` | un profil d'athlète complet |
| `GET /rest/v1/videos` | les vidéos d'un profil (`user_id=eq.…`) ; sept pour le profil connecté |
| `HEAD` sur toute table | un comptage : total dans `Content-Range`, sans corps, comme PostgREST |
| `GET /media/*` | miniatures et fichiers vidéo du fil |

Le curseur est réellement honoré (`p_cursor_id` positionne le départ) —
sans quoi le test de défilement infini ne prouverait rien.

Le fil contient un ancien lien YouTube, sans fichier, que l'application doit
écarter.

`FAUX_ROLE=recruteur node e2e/fake-supabase.mjs` fait du compte connecté un
recruteur (organisation, critères de recrutement) : c'est le mode qui sert à
vérifier à l'œil le bouton « Faire une proposition » et la carte « Ce que je
recherche ». Le test de fumée, lui, tourne en mode athlète.

`FAUX_CONDITIONS=0` donne un compte qui n'a pas accepté les conditions
d'utilisation : l'application doit alors afficher l'écran d'acceptation
avant tout le reste. `accepter_conditions` les marque acceptées (en
mémoire : relancer le faux backend pour recommencer).

`FAUX_AGE=12` donne un compte de 12 ans sans accord parental : écran
d'attente, puis page du parent (`/?accord=5f0c7c1e-8d1a-4d7e-9a57-3b2f4a6c9e10`),
dont la confirmation débloque le compte (en mémoire elle aussi).

Les données et les réponses vivent dans `faux-supabase-coeur.mjs`, sans
serveur ; `fake-supabase.mjs` ne fait que les exposer en HTTP.

## La version de démonstration

`npm run build:demo` produit, dans `dist-demo/`, une application qui tourne
seule dans le navigateur, sans aucun serveur : `src/demo/installation.js`
intercepte chaque appel à Supabase et y répond avec ce même faux Supabase.
Un bandeau « Démo · données fictives » le rappelle à l'écran. La version
normale n'en contient rien : `vite.config.js` remplace ce module par un
module vide hors du mode `demo`.

Le fil attend cinq courtes vidéos dans `dist-demo/media/clip-0.mp4` à
`clip-4.mp4` ; sans elles, les cartes montrent leur miniature sans lecture.
