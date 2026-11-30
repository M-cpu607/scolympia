// Cœur du faux Supabase : données et réponses, sans serveur.
//
// Utilisé de deux façons :
//   - par e2e/fake-supabase.mjs, qui l'expose en HTTP pour les tests ;
//   - par la version de démonstration (src/demo/installation.js), qui
//     l'appelle directement dans le navigateur à la place du réseau.
//
// Le contrat suivi ici est celui des fonctions réelles. Quand `get_feed`
// ou `search_athletes` changent de colonnes, ce fichier doit suivre,
// sinon le test de fumée valide une application qui ne correspond plus
// à sa base.
//
// Options :
//   origine     adresse du faux serveur (pour les fichiers du fil)
//   video(i, sport), miniature(i, sport)   adresse des fichiers du fil
//   conditions  false : conditions d'utilisation non acceptées
//   age         âge du compte connecté (ex. 12 : sans accord parental)
//   role        'recruteur' : le compte connecté est un recruteur
//   quota       publications restantes aujourd'hui (défaut 3)
export function creerFauxSupabase(options = {}) {
  const origine = options.origine ?? 'http://127.0.0.1:8901';
  const video = options.video ?? ((i) => `${origine}/media/video-${i}.mp4`);
  const miniature = options.miniature ?? ((i) => `${origine}/media/miniature-${i}.svg`);

  const USER_ID = '11111111-1111-4111-8111-111111111111';
  const SPORTS = ['foot', 'basket', 'tennis', 'rugby', 'nat'];
  const NOMS = ['Kylian Benga', 'Aminata Diallo', 'Karim Benzaoui', 'Sophie Martin', 'Lucas Mendes'];
  const CLUBS = ['AS Bordeaux U19', 'Stade Rennais', 'ASVEL U21', 'CN Marseille', 'FC Nantes'];
  const NIVEAUX_AUTEUR = ['amateur', 'senior_amateur', 'young_pro', 'senior_semi_pro', 'senior_pro'];

  // Une ligne du fil est un ancien lien YouTube, sans fichier : l'application
  // doit l'écarter. C'est la forme qu'ont encore les vidéos publiées avant le
  // retrait de YouTube.
  const INDEX_ANCIEN_YOUTUBE = 2;

  // ── Référentiels ───────────────────────────────────────────────────
  // Les mêmes identifiants que la base réelle, en plus court.
  const POSITIONS = [
    { sport_id: 'foot', id: 'gardien', label: 'Gardien de but', sort_order: 1 },
    { sport_id: 'foot', id: 'defenseur_central', label: 'Défenseur central', sort_order: 4 },
    { sport_id: 'foot', id: 'milieu_central', label: 'Milieu central', sort_order: 6 },
    { sport_id: 'foot', id: 'ailier_droit', label: 'Ailier droit', sort_order: 8 },
    { sport_id: 'foot', id: 'attaquant', label: 'Attaquant', sort_order: 10 },
    { sport_id: 'basket', id: 'meneur', label: 'Meneur', sort_order: 1 },
    { sport_id: 'basket', id: 'ailier', label: 'Ailier', sort_order: 3 },
    { sport_id: 'basket', id: 'pivot', label: 'Pivot', sort_order: 5 },
    { sport_id: 'rugby', id: 'pilier', label: 'Pilier', sort_order: 1 },
    { sport_id: 'rugby', id: 'demi_melee', label: 'Demi de mêlée', sort_order: 6 },
    { sport_id: 'tennis', id: 'simple', label: 'Simple', sort_order: 1 },
    { sport_id: 'tennis', id: 'double', label: 'Double', sort_order: 2 },
    { sport_id: 'nat', id: 'nage_libre', label: 'Nage libre', sort_order: 1 },
    { sport_id: 'nat', id: 'papillon', label: 'Papillon', sort_order: 4 },
  ];

  const AGE_CATEGORIES = [
    ['u13', 'U13'], ['u15', 'U15'], ['u17', 'U17'], ['u19', 'U19'],
    ['u21', 'U21'], ['senior', 'Senior'], ['veteran', 'Vétéran'],
  ].map(([id, label], i) => ({ id, label, sort_order: i + 1 }));

  const SEASONS = Array.from({ length: 6 }, (_, i) => {
    const a = 2022 + i;
    return { id: `${a}-${a + 1}`, label: `${a}-${a + 1}`, starts_on: `${a}-09-01`, sort_order: i };
  });

  const COMPETITION_LEVELS = [
    ['loisir', 'Loisir / non compétitif'], ['district', 'District'],
    ['departemental', 'Départemental'], ['regional', 'Régional'],
    ['inter_regional', 'Inter-régional'], ['national_3', 'National — 3e échelon'],
    ['national_2', 'National — 2e échelon'], ['national_1', 'National — 1er échelon'],
    ['professionnel', 'Professionnel'], ['international', 'International'],
  ].map(([id, label], i) => ({ id, label, rank: i + 1 }));

  const SPORTS_TABLE = [
    { id: 'foot', label: 'Football', icon: '⚽', has_jersey_number: true },
    { id: 'basket', label: 'Basketball', icon: '🏀', has_jersey_number: true },
    { id: 'rugby', label: 'Rugby', icon: '🏉', has_jersey_number: true },
    { id: 'tennis', label: 'Tennis', icon: '🎾', has_jersey_number: false },
    { id: 'nat', label: 'Natation', icon: '🏊', has_jersey_number: false },
  ];

  // ── Le fil ─────────────────────────────────────────────────────────
  // Toutes les colonnes que `get_feed` rend réellement. En omettre une
  // ferait passer le test alors que l'application manquerait la donnée.
  const POSTES_PAR_SPORT = POSITIONS.reduce((m, p) => {
    (m[p.sport_id] ||= []).push(p); return m;
  }, {});

  const feed = Array.from({ length: 60 }, (_, i) => {
    const sport = SPORTS[i % SPORTS.length];
    const poste = POSTES_PAR_SPORT[sport][i % POSTES_PAR_SPORT[sport].length];
    const niveauAdv = COMPETITION_LEVELS[(i * 3) % COMPETITION_LEVELS.length];
    const saison = SEASONS[SEASONS.length - 1 - (i % 3)];
    const categorie = AGE_CATEGORIES[i % AGE_CATEGORIES.length];
    const aMaillot = SPORTS_TABLE.find(s => s.id === sport)?.has_jersey_number;
    return {
      id: `00000000-0000-7000-8000-${String(i).padStart(12, '0')}`,
      user_id: `00000000-0000-7000-8000-${String(900 + (i % 5)).padStart(12, '0')}`,
      title: i === INDEX_ANCIEN_YOUTUBE ? 'Ancien lien YouTube' : `Highlights saison 2026 — action ${i + 1}`,
      description: 'Compilation de mes meilleures actions de la saison.',
      sport,
      position: poste.label,
      position_id: poste.id,
      level: ['amateur', 'semi_pro', 'pro', 'entrainement'][i % 4],
      video_type: i % 3 === 0 ? 'training' : 'match',
      youtube_url: i === INDEX_ANCIEN_YOUTUBE ? 'https://youtube.com/shorts/9O2sPKYRbKo' : null,
      video_url: i === INDEX_ANCIEN_YOUTUBE ? null : video(i, sport),
      thumbnail_url: i === INDEX_ANCIEN_YOUTUBE ? null : miniature(i, sport),
      duration_seconds: 45 + (i % 120),
      views: 1000 + i * 137,
      likes_count: 42 + i * 3,
      comments_count: 7 + i,
      saves_count: 3 + i,
      shares_count: 1 + (i % 9),
      created_at: new Date(Date.now() - i * 3600_000).toISOString(),
      championship: i % 2 ? 'Championnat régional' : null,
      age_category: categorie.label,
      age_category_id: categorie.id,
      season: saison.label,
      season_id: saison.id,
      opponent_level: niveauAdv.label,
      opponent_level_id: niveauAdv.id,
      match_date: new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10),
      jersey_number: aMaillot ? (i % 99) : null,
      city: ['Bordeaux', 'Rennes', 'Lyon', 'Marseille', 'Nantes'][i % 5],
      region: 'Nouvelle-Aquitaine',
      country: 'FR',
      tracking_points: null,
      tracking_color: null,
      tracking_shape: null,
      tracking_size: null,
      needs_review: false,
      author_id: `00000000-0000-7000-8000-${String(900 + (i % 5)).padStart(12, '0')}`,
      author_name: NOMS[i % NOMS.length],
      author_username: NOMS[i % NOMS.length].toLowerCase().replace(/[^a-z]/g, '.'),
      author_avatar: null,
      author_verified: i % 3 === 0,
      author_club: CLUBS[i % CLUBS.length],
      author_age: 17 + (i % 6),
      author_gender: i % 2 ? 'F' : 'M',
      author_level: NIVEAUX_AUTEUR[i % NIVEAUX_AUTEUR.length],
      author_is_recruiter: false,
      viewer_liked: i % 7 === 0,
      viewer_saved: i % 11 === 0,
    };
  });

  const session = {
    access_token: 'faux-jeton-acces', token_type: 'bearer', expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'faux-refresh',
    user: {
      id: USER_ID, aud: 'authenticated', role: 'authenticated',
      email: 'andreas@example.com', email_confirmed_at: new Date().toISOString(),
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      app_metadata: { provider: 'email' },
      user_metadata: { full_name: 'Andreas Faure', is_recruiter: false },
    },
  };

  // Le profil complet, tel que `get_my_profile()` le rend : colonnes
  // privées comprises, puisque c'est celui de l'appelant.
  const profil = {
    id: USER_ID, username: 'andreas', full_name: 'Andreas Faure', avatar_url: null,
    banner_url: null, is_recruiter: false, verified: true, sport: 'foot',
    position: 'Attaquant', position_id: 'attaquant', club: 'AS Bordeaux U19',
    birthdate: '2007-04-12', phone: '0600000000',
    age: 19, age_private: 19, gender: 'M',
    country: 'FR', region: 'Nouvelle-Aquitaine', city: 'Bordeaux',
    country_private: 'FR', region_private: 'Nouvelle-Aquitaine', city_private: 'Bordeaux',
    nationality: 'Française', bio: 'Attaquant U19.',
    followers_count: 2400, following_count: 186, videos_count: 12,
    created_at: new Date().toISOString(), is_admin: false, level: 'senior_amateur',
    role: 'athlete', is_private: false, hide_age: false, hide_location: false,
    messaging_pref: 'all', social_links: null, level_proof_status: 'none',
    has_club: true, season_start_month: 9,
    // Conditions d'utilisation acceptées dans la version en vigueur.
    // conditions: false simule un compte qui ne les a pas acceptées.
    terms_version: options.conditions === false ? null : '2026-09-28',
  };

  // age: 12 : le compte connecté a 12 ans et pas d'accord parental.
  // L'accord se donne par les routes rpc ci-dessous, en mémoire.
  if (options.age) {
    const d = new Date(); d.setFullYear(d.getFullYear() - Number(options.age)); d.setDate(d.getDate() - 1);
    Object.assign(profil, { birthdate: d.toISOString().slice(0, 10), age: Number(options.age), parental_consent_at: null });
  }
  const JETON_ACCORD = '5f0c7c1e-8d1a-4d7e-9a57-3b2f4a6c9e10';
  let demandeAccord = null;

  // role: 'recruteur' : le compte connecté devient un recruteur, pour tester
  // les écrans qui lui sont propres (proposition, critères de recrutement).
  if (options.role === 'recruteur') {
    Object.assign(profil, {
      is_recruiter: true, role: 'recruiter', full_name: 'Marc Duval',
      organization: 'FC Barcelona Academy', position: null, position_id: null, club: null,
      level: null, city: 'Madrid', city_private: 'Madrid', region: 'Madrid', region_private: 'Madrid',
      country: 'Espagne', country_private: 'Espagne', nationality: 'Espagnole',
      recruiting_gender: 'all', recruiting_age_min: 15, recruiting_age_max: 18,
      recruiting_levels: ['amateur', 'young_pro'], bio: 'Croire en ses rêves.',
    });
    session.user.user_metadata.is_recruiter = true;
  }

  // Quelques profils pour l'écran de recherche, au format `search_athletes`.
  const athletes = Array.from({ length: 12 }, (_, i) => ({
    id: `00000000-0000-7000-8000-${String(900 + i).padStart(12, '0')}`,
    full_name: NOMS[i % NOMS.length] + (i >= NOMS.length ? ` ${i}` : ''),
    username: 'joueur' + i,
    avatar_url: null,
    verified: i % 3 === 0,
    sport: SPORTS[i % SPORTS.length],
    position: POSITIONS[i % POSITIONS.length].label,
    position_id: POSITIONS[i % POSITIONS.length].id,
    club: CLUBS[i % CLUBS.length],
    organization: null,
    is_recruiter: false,
    role: 'athlete',
    age: 16 + (i % 8),
    gender: i % 2 ? 'F' : 'M',
    country: 'FR',
    region: 'Nouvelle-Aquitaine',
    city: ['Bordeaux', 'Rennes', 'Lyon', 'Marseille', 'Nantes'][i % 5],
    nationality: 'Française',
    level: NIVEAUX_AUTEUR[i % NIVEAUX_AUTEUR.length],
    followers_count: 3000 - i * 137,
    videos_count: 2 + (i % 9),
    match_source: null,
  }));

  const sansAccents = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  // Rend { code, data } pour une réponse JSON, ou { code, type, brut }
  // pour un fichier.
  function repondre(methode, u, corps = '') {
    const envoyer = (code, data) => ({ code, data });
    if (methode === 'OPTIONS') return envoyer(200, {});

    // ── Fichiers du fil ──
    // Miniature : un simple rectangle. Vidéo : une réponse vide — le test
    // vérifie l'affichage des cartes, pas la lecture.
    if (u.pathname.startsWith('/media/miniature-')) {
      return { code: 200, type: 'image/svg+xml', brut: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="16"><rect width="9" height="16" fill="#16213A"/></svg>' };
    }
    if (u.pathname.startsWith('/media/video-')) return { code: 200, type: 'video/mp4', brut: '' };

    // ── Auth ──
    if (u.pathname.startsWith('/auth/v1/token')) return envoyer(200, session);
    if (u.pathname === '/auth/v1/signup') return envoyer(200, session);
    if (u.pathname === '/auth/v1/user') return envoyer(200, session.user);
    if (u.pathname === '/auth/v1/logout') return envoyer(204, {});
    if (u.pathname === '/auth/v1/recover') return envoyer(200, {});

    // ── Fonctions ──
    if (u.pathname === '/rest/v1/rpc/get_feed') {
      const p = corps ? JSON.parse(corps) : {};
      const limite = p.p_limit ?? 20;
      let debut = 0;
      if (p.p_cursor_id) {
        const i = feed.findIndex((x) => x.id === p.p_cursor_id);
        debut = i >= 0 ? i + 1 : 0;
      }
      return envoyer(200, feed.slice(debut, debut + limite));
    }

    // Renvoie un OBJET, pas un tableau : la fonction réelle a pour type
    // de retour `public.profiles`, et supabase-js le rend tel quel.
    if (u.pathname === '/rest/v1/rpc/get_my_profile') return envoyer(200, profil);

    if (u.pathname === '/rest/v1/rpc/search_athletes') {
      const p = corps ? JSON.parse(corps) : {};
      const q = sansAccents(p.p_query);
      let r = athletes.filter((a) => {
        if (p.p_sport && a.sport !== p.p_sport) return false;
        if (p.p_gender && a.gender !== p.p_gender) return false;
        if (p.p_city && !sansAccents(a.city).includes(sansAccents(p.p_city))) return false;
        if (p.p_levels?.length && !p.p_levels.includes(a.level)) return false;
        if (p.p_position_id && a.position_id !== p.p_position_id) return false;
        if (q && !(sansAccents(a.full_name).includes(q) || sansAccents(a.club).includes(q))) return false;
        return true;
      });
      r = r.map((a) => ({ ...a, match_source: q ? 'nom' : null }));
      const debut = p.p_offset ?? 0;
      return envoyer(200, r.slice(debut, debut + (p.p_limit ?? 20)));
    }

    if (u.pathname.startsWith('/rest/v1/rpc/increment_video_views')) return envoyer(200, null);
    if (u.pathname === '/rest/v1/rpc/demander_accord_parental') {
      const b = JSON.parse(corps || '{}');
      demandeAccord = { token: JETON_ACCORD, parent_name: b.p_parent_nom, parent_email: b.p_parent_email, requested_at: new Date().toISOString() };
      return envoyer(200, JETON_ACCORD);
    }
    if (u.pathname === '/rest/v1/rpc/mon_accord_parental') return envoyer(200, demandeAccord ? [demandeAccord] : []);
    if (u.pathname === '/rest/v1/rpc/infos_accord_parental') {
      const b = JSON.parse(corps || '{}');
      if (b.p_token !== JETON_ACCORD) return envoyer(200, []);
      return envoyer(200, [{ prenom: profil.full_name.split(' ')[0], age: profil.age, sport: profil.sport,
        parent_name: demandeAccord?.parent_name ?? 'Claire Faure', deja_donne: !!profil.parental_consent_at }]);
    }
    if (u.pathname === '/rest/v1/rpc/confirmer_accord_parental') {
      profil.parental_consent_at = new Date().toISOString();
      return envoyer(200, null);
    }
    if (u.pathname === '/rest/v1/rpc/accepter_conditions') {
      profil.terms_version = '2026-09-28';
      return envoyer(200, null);
    }
    // Publications restantes aujourd'hui. quota: 0 simule un quota épuisé.
    if (u.pathname === '/rest/v1/rpc/publications_restantes_aujourdhui') {
      return envoyer(200, options.quota ?? 3);
    }

    // ── Référentiels ──
    if (u.pathname === '/rest/v1/positions') return envoyer(200, POSITIONS);
    if (u.pathname === '/rest/v1/age_categories') return envoyer(200, AGE_CATEGORIES);
    if (u.pathname === '/rest/v1/seasons') return envoyer(200, SEASONS);
    if (u.pathname === '/rest/v1/competition_levels') return envoyer(200, COMPETITION_LEVELS);
    if (u.pathname === '/rest/v1/sports') return envoyer(200, SPORTS_TABLE);

    // ── Tables ──
    if (u.pathname === '/rest/v1/profiles') return envoyer(200, [profil]);
    // Vidéos d'un profil (galerie) : les lignes du fil qui ont un fichier.
    // Le profil connecté en reçoit sept, pour que sa galerie ne soit pas vide.
    if (u.pathname === '/rest/v1/videos') {
      const auteur = (u.searchParams.get('user_id') || '').replace(/^eq\./, '');
      const avecFichier = feed.filter(v => v.video_url);
      const lignes = auteur === USER_ID
        ? avecFichier.slice(0, 7).map(v => ({ ...v, user_id: USER_ID }))
        : auteur ? avecFichier.filter(v => v.user_id === auteur) : avecFichier;
      return envoyer(200, lignes);
    }
    if (u.pathname.startsWith('/rest/v1/')) return envoyer(200, []);

    return envoyer(404, { message: 'non gere par le mock' });
  }

  return { repondre, session, profil, USER_ID };
}
