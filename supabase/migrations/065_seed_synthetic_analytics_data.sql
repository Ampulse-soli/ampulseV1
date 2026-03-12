-- ============================================================
-- DONNÉES SYNTHÉTIQUES POUR L'ANALYSE DE DONNÉES
-- ============================================================
-- Ce script insère ~400 réservations, 15 opérateurs sociaux,
-- 80 clients et 60 tâches maintenance sur 12 mois glissants.
-- Utilise les hôtels/chambres existants via des sous-requêtes.
-- ============================================================

-- ── 1. Opérateurs sociaux ──────────────────────────────────
INSERT INTO public.operateurs_sociaux (nom, commune, telephone, email)
SELECT nom, commune, telephone, email
FROM (VALUES
  ('SIAO 75 - Paris',              'Paris',          '01 40 00 11 22', 'siao75@siao.fr'),
  ('CCAS Lyon',                    'Lyon',           '04 72 10 30 30', 'ccas@lyon.fr'),
  ('ADOMA Île-de-France',          'Clichy',         '01 41 10 55 00', 'idf@adoma.fr'),
  ('Emmaüs Solidarité',            'Paris',          '01 43 48 00 30', 'accueil@emmaus.fr'),
  ('Croix-Rouge Française',        'Paris',          '01 44 43 11 00', 'contact@croix-rouge.fr'),
  ('FNARS Grand Paris',            'Nanterre',       '01 47 25 01 23', 'fnars@grandparis.fr'),
  ('Association Aurore',           'Paris',          '01 53 04 17 17', 'paris@aurore.asso.fr'),
  ('Samusocial de Paris',          'Paris',          '01 45 65 55 66', 'info@samusocial.fr'),
  ('Coallia Habitat',              'Rennes',         '02 99 36 58 00', 'rennes@coallia.fr'),
  ('Fondation Abbé Pierre',        'Paris',          '01 55 56 37 00', 'contact@fondationap.fr'),
  ('Habitat et Humanisme',         'Lyon',           '04 72 27 10 80', 'contact@habitath.org'),
  ('AFTAM Services',               'Bobigny',        '01 41 60 62 00', 'contact@aftam.org'),
  ('Centres d''Hébergement CHRS',  'Marseille',      '04 91 10 00 00', 'chrs@marseille.fr'),
  ('Service Social Departement',   'Bordeaux',       '05 56 99 33 00', 'social@gironde.fr'),
  ('UNHAJ Réseau National',        'Paris',          '01 40 13 83 00', 'contact@unhaj.org')
) AS v(nom, commune, telephone, email)
WHERE NOT EXISTS (
  SELECT 1 FROM public.operateurs_sociaux WHERE operateurs_sociaux.nom = v.nom
);

-- ── 2. Clients synthétiques ────────────────────────────────
DO $$
DECLARE
  noms TEXT[] := ARRAY[
    'Martin','Bernard','Dubois','Thomas','Robert','Richard','Petit','Durand',
    'Leroy','Moreau','Simon','Laurent','Lefebvre','Michel','Garcia','David',
    'Bertrand','Roux','Vincent','Fournier','Morel','Girard','André','Lefèvre',
    'Mercier','Dupont','Lambert','Bonnet','François','Martinez','Legrand','Garnier',
    'Faure','Rousseau','Blanc','Guerin','Muller','Henry','Roussel','Nicolas',
    'Perrin','Morin','Mathieu','Clement','Gauthier','Dumont','Lopez','Fontaine',
    'Chevalier','Robin'
  ];
  prenoms TEXT[] := ARRAY[
    'Jean','Marie','Pierre','Michel','André','Philippe','Jacques','Alain',
    'Bernard','François','Nathalie','Isabelle','Catherine','Sylvie','Anne',
    'Christine','Monique','Martine','Sophie','Céline','Thomas','Nicolas',
    'Julien','David','Antoine','Maxime','Lucas','Romain','Mathieu','Adrien',
    'Émilie','Laure','Julie','Sandrine','Valérie','Claire','Camille','Alice',
    'Laura','Sarah','Mohamed','Karim','Rachid','Fatima','Samira','Youssef',
    'Ibrahim','Moussa','Aminata','Djibril'
  ];
  i INTEGER;
  v_nom TEXT;
  v_prenom TEXT;
  v_email TEXT;
BEGIN
  FOR i IN 1..80 LOOP
    v_nom    := noms[1 + (i % array_length(noms, 1))];
    v_prenom := prenoms[1 + (i % array_length(prenoms, 1))];
    v_email  := lower(v_prenom) || '.' || lower(v_nom) || i || '@example.com';
    INSERT INTO public.clients (nom, prenom, email, telephone, client_type, created_at)
    VALUES (
      v_nom, v_prenom, v_email,
      '06 ' || lpad((10000000 + i * 97)::TEXT, 8, '0'),
      CASE WHEN i % 3 = 0 THEN 'Entreprise'::client_category
           ELSE 'Particulier'::client_category END,
      NOW() - ((i * 3) || ' days')::INTERVAL
    )
    ON CONFLICT DO NOTHING;
  END LOOP;
END $$;

-- ── 3. Réservations synthétiques (12 mois) ─────────────────
DO $$
DECLARE
  -- Opérateurs présents dans la base
  prescripteurs TEXT[] := ARRAY[
    'SIAO 75 - Paris', 'CCAS Lyon', 'ADOMA Île-de-France', 'Emmaüs Solidarité',
    'Croix-Rouge Française', 'FNARS Grand Paris', 'Association Aurore',
    'Samusocial de Paris', 'Coallia Habitat', 'Fondation Abbé Pierre',
    'Habitat et Humanisme', 'AFTAM Services', 'CHRS Marseille',
    'Service Social Dept', 'UNHAJ Réseau', 'Non renseigné'
  ];
  statuts TEXT[] := ARRAY[
    'confirmed','confirmed','confirmed','EN_COURS','EN_COURS',
    'completed','completed','completed','TERMINEE','TERMINEE',
    'cancelled','ANNULEE','pending'
  ];

  r_hotel  RECORD;
  r_room   RECORD;
  v_date_arrivee  DATE;
  v_date_depart   DATE;
  v_statut        TEXT;
  v_prescripteur  TEXT;
  v_duree         INTEGER;
  v_rate          DECIMAL;
  i               INTEGER;
  v_offset        INTEGER;
  v_room_ids      INTEGER[];
  v_room_idx      INTEGER;
BEGIN
  -- Pour chaque hôtel, récupérer ses chambres disponibles
  FOR r_hotel IN SELECT id FROM public.hotels LOOP

    SELECT ARRAY_AGG(id ORDER BY id) INTO v_room_ids
    FROM public.rooms WHERE hotel_id = r_hotel.id LIMIT 30;

    CONTINUE WHEN v_room_ids IS NULL OR array_length(v_room_ids, 1) = 0;

    -- Insérer 30 à 50 réservations par hôtel sur 365 jours
    FOR i IN 1..40 LOOP
      -- Décalage aléatoire mais déterministe dans les 365 derniers jours
      v_offset := (i * 9 + r_hotel.id * 7) % 365;

      v_date_arrivee := CURRENT_DATE - v_offset;
      v_duree        := 3 + (i * 3 + r_hotel.id) % 25;   -- 3 à 27 jours
      v_date_depart  := v_date_arrivee + v_duree;

      -- Éviter les réservations futures (sauf quelques-unes)
      IF v_date_arrivee > CURRENT_DATE + 5 THEN
        CONTINUE;
      END IF;

      v_statut      := statuts[1 + (i + r_hotel.id) % array_length(statuts, 1)];
      v_prescripteur := prescripteurs[1 + (i + r_hotel.id * 3) % array_length(prescripteurs, 1)];
      v_room_idx     := 1 + i % array_length(v_room_ids, 1);
      v_rate         := 18 + (i % 32);   -- 18 € à 50 €/nuit

      BEGIN
        INSERT INTO public.reservations (
          hotel_id, chambre_id, statut,
          date_arrivee, date_depart,
          adults_count, children_count,
          room_rate, total_amount, prix,
          prescripteur,
          created_at, updated_at
        )
        VALUES (
          r_hotel.id,
          v_room_ids[v_room_idx],
          v_statut,
          v_date_arrivee,
          v_date_depart,
          1 + (i % 3),
          CASE WHEN i % 4 = 0 THEN 1 ELSE 0 END,
          v_rate,
          v_rate * v_duree,
          v_rate,
          v_prescripteur,
          -- created_at réparti sur 12 mois pour le graphe temporel
          NOW() - (v_offset || ' days')::INTERVAL - ((i % 6) || ' hours')::INTERVAL,
          NOW() - (v_offset || ' days')::INTERVAL
        );
      EXCEPTION WHEN OTHERS THEN
        -- Skip si contrainte double-réservation ou autre erreur
        NULL;
      END;
    END LOOP;

  END LOOP;
END $$;

-- ── 4. Tâches de maintenance synthétiques ─────────────────
-- Supprime temporairement la FK user_owner_id pour pouvoir insérer avec un UUID générique
ALTER TABLE public.maintenance_tasks
  DROP CONSTRAINT IF EXISTS maintenance_tasks_user_owner_id_fkey;

DO $$
DECLARE
  titres TEXT[] := ARRAY[
    'Robinet qui fuit','Ampoule grillée','Radiateur défectueux',
    'Serrure bloquée','Wifi non disponible','Fuite sous évier',
    'Vitre fissurée','WC bouché','Plafond humide','Prise électrique HS',
    'Rideau de douche à remplacer','Interphone défaillant',
    'Store cassé','Porte ne ferme plus','Chauffage insuffisant',
    'Réfrigérateur en panne','Détecteur de fumée à tester',
    'Peinture écaillée','Moquette à remplacer','VMC bruyante'
  ];
  priorites  TEXT[] := ARRAY['faible','moyenne','moyenne','haute','urgente','faible','haute','moyenne'];
  statuts    TEXT[] := ARRAY['en_attente','en_attente','en_cours','en_cours','terminee','terminee','terminee','annulee'];
  dummy_uuid UUID   := '00000000-0000-0000-0000-000000000000';

  r_hotel    RECORD;
  v_room_ids INTEGER[];
  i          INTEGER;
  v_titre    TEXT;
  v_priorite TEXT;
  v_statut   TEXT;
  v_room_id  INTEGER;
  v_offset   INTEGER;
BEGIN
  FOR r_hotel IN SELECT id FROM public.hotels LOOP
    SELECT ARRAY_AGG(id ORDER BY id) INTO v_room_ids
    FROM public.rooms WHERE hotel_id = r_hotel.id LIMIT 20;

    CONTINUE WHEN v_room_ids IS NULL OR array_length(v_room_ids, 1) = 0;

    FOR i IN 1..15 LOOP
      v_titre    := titres[1 + (i + r_hotel.id) % array_length(titres, 1)];
      v_priorite := priorites[1 + (i * 2 + r_hotel.id) % array_length(priorites, 1)];
      v_statut   := statuts[1 + (i + r_hotel.id * 2) % array_length(statuts, 1)];
      v_room_id  := v_room_ids[1 + i % array_length(v_room_ids, 1)];
      v_offset   := (i * 11 + r_hotel.id * 5) % 180;

      INSERT INTO public.maintenance_tasks (
        titre, priorite, statut, hotel_id, room_id,
        user_owner_id, created_by,
        date_echeance, created_at, updated_at
      )
      VALUES (
        v_titre || ' (chambre ' || (v_room_ids[1 + i % array_length(v_room_ids,1)]) || ')',
        v_priorite, v_statut,
        r_hotel.id, v_room_id,
        dummy_uuid, dummy_uuid,
        CURRENT_DATE + ((i % 30) - 10),
        NOW() - (v_offset || ' days')::INTERVAL,
        NOW() - ((v_offset / 2) || ' days')::INTERVAL
      )
      ON CONFLICT DO NOTHING;
    END LOOP;
  END LOOP;
END $$;

-- ── 5. Résumé ──────────────────────────────────────────────
DO $$
DECLARE
  nb_res   INTEGER; nb_maint INTEGER;
  nb_op    INTEGER; nb_cli   INTEGER;
BEGIN
  SELECT COUNT(*) INTO nb_res   FROM public.reservations;
  SELECT COUNT(*) INTO nb_maint FROM public.maintenance_tasks;
  SELECT COUNT(*) INTO nb_op    FROM public.operateurs_sociaux;
  SELECT COUNT(*) INTO nb_cli   FROM public.clients;
  RAISE NOTICE '✅ Données synthétiques insérées — Réservations: %, Maintenance: %, Opérateurs: %, Clients: %',
    nb_res, nb_maint, nb_op, nb_cli;
END $$;
