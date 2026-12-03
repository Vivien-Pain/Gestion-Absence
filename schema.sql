-- =====================================================================
-- Présences — base de données (MySQL 8, InnoDB, utf8mb4)
--
-- Principe : la base ne stocke QUE ce que l'application produit.
--   - Les étudiants, les profs et les séances NE SONT PAS copiés en base :
--     ils viennent toujours des fichiers (fiches d'appel, ListeEnseignants.csv)
--     et du planning ICS.
--   - On n'enregistre jamais un étudiant présent : pas de ligne = présent.
--
-- Tables métier :
--   appel              1 ligne par séance dont l'appel a été fait (même si tous présents)
--   absence            1 ligne par étudiant absent ou en retard dans un appel
--   absence_historique 1 ligne par changement de statut (traçabilité, RGPD)
-- Tables d'authentification :
--   lien_connexion     jeton de connexion à usage unique (hash uniquement)
--   appareil           appareil reconnu (hash du cookie uniquement)
--   limite_connexion   compteurs de limitation (clés hashées, sans e-mail ni IP en clair)
--
-- Les colonnes « copie » (matière, nom de l'étudiant, groupe…) figent ce qui était vrai
-- au moment de l'appel : l'export pour la scolarité reste juste même si le planning
-- ou les fiches d'appel changent ensuite.
-- =====================================================================

CREATE TABLE appel (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  seance_uid       VARCHAR(255) NOT NULL,          -- UID de l'événement ICS
  enseignant_id    VARCHAR(100) NOT NULL,          -- « mora-frederic » (celui qui a fait l'appel, remplaçant compris)
  -- copie de la séance au moment de l'appel
  matiere          VARCHAR(100) NOT NULL,          -- « R5.DWeb-DI.05 »
  type_seance      ENUM('cm', 'td', 'tp') NOT NULL,
  groupes          VARCHAR(100) NOT NULL,          -- « BUT3-G1,BUT3-G2 »
  salle            VARCHAR(100) NOT NULL DEFAULT '', -- « SALLE 105 » (vide si le planning n'en indique pas)
  debut           DATETIME NOT NULL,              -- UTC
  fin              DATETIME NOT NULL,              -- UTC
  nb_etudiants     SMALLINT UNSIGNED NOT NULL,     -- taille de la liste d'appel (présents = nb_etudiants − absences)
  -- suivi
  valide_le        DATETIME NOT NULL,              -- UTC, premier enregistrement
  modifie_le       DATETIME NULL,                  -- UTC, dernière modification
  CONSTRAINT uq_appel_seance UNIQUE (seance_uid), -- un seul appel par séance
  INDEX idx_appel_enseignant (enseignant_id, debut)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE absence (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  appel_id         INT UNSIGNED NOT NULL,
  etudiant_id      VARCHAR(150) NOT NULL,          -- « but3-g3-dupont-jean »
  -- copie de l'étudiant au moment de l'appel
  etudiant_nom     VARCHAR(100) NOT NULL,
  etudiant_prenom  VARCHAR(100) NOT NULL,
  groupe           VARCHAR(20)  NOT NULL,          -- « BUT3-G3 »
  -- copie du cours (identique à son appel) : une absence se lit sans jointure
  date_cours       DATETIME NOT NULL,              -- début du cours, UTC
  matiere          VARCHAR(100) NOT NULL,          -- « R5.DWeb-DI.05 »
  salle            VARCHAR(100) NOT NULL DEFAULT '',
  -- le statut : jamais « present »
  type             ENUM('absent', 'retard') NOT NULL,
  justifiee        BOOLEAN NOT NULL DEFAULT FALSE, -- géré par la scolarité uniquement
  CONSTRAINT fk_absence_appel FOREIGN KEY (appel_id) REFERENCES appel (id) ON DELETE CASCADE,
  CONSTRAINT uq_absence UNIQUE (appel_id, etudiant_id), -- un étudiant au plus une fois par appel
  INDEX idx_absence_etudiant (etudiant_id),
  INDEX idx_absence_date (date_cours)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE absence_historique (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  appel_id         INT UNSIGNED NOT NULL,
  etudiant_id      VARCHAR(150) NOT NULL,
  avant            ENUM('present', 'absent', 'retard') NOT NULL, -- « present » ici décrit un changement, pas une présence stockée
  apres            ENUM('present', 'absent', 'retard') NOT NULL,
  enseignant_id    VARCHAR(100) NOT NULL,          -- qui a fait le changement
  motif            VARCHAR(255) NULL,              -- obligatoire si l'appel était verrouillé
  le               DATETIME NOT NULL,              -- UTC
  CONSTRAINT fk_historique_appel FOREIGN KEY (appel_id) REFERENCES appel (id) ON DELETE CASCADE,
  INDEX idx_historique_appel (appel_id, le)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE lien_connexion (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  enseignant_id    VARCHAR(100) NOT NULL,
  jeton_hash       CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  cree_le          DATETIME NOT NULL,
  expire_le        DATETIME NOT NULL,
  utilise_le       DATETIME NULL,
  CONSTRAINT uq_lien_connexion_jeton UNIQUE (jeton_hash),
  INDEX idx_lien_connexion_enseignant (enseignant_id, cree_le),
  INDEX idx_lien_connexion_expiration (expire_le, utilise_le)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE appareil (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  enseignant_id    VARCHAR(100) NOT NULL,
  jeton_hash       CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  cree_le          DATETIME NOT NULL,
  expire_le        DATETIME NOT NULL,
  revoque_le       DATETIME NULL,
  CONSTRAINT uq_appareil_jeton UNIQUE (jeton_hash),
  INDEX idx_appareil_enseignant (enseignant_id, expire_le, revoque_le)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE limite_connexion (
  cle_hash         CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  fenetre_debut    DATETIME NOT NULL,
  demandes         SMALLINT UNSIGNED NOT NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;


-- =====================================================================
-- Requêtes principales
-- =====================================================================

-- 1. Enregistrer / modifier un appel (idempotent) :
--    INSERT INTO appel (seance_uid, enseignant_id, matiere, type_seance, groupes, debut, fin, nb_etudiants, valide_le)
--    VALUES (:uid, :prof, :matiere, :type, :groupes, :debut, :fin, :nb, UTC_TIMESTAMP())
--    ON DUPLICATE KEY UPDATE modifie_le = UTC_TIMESTAMP(), id = LAST_INSERT_ID(id);
--
--    -- marquer absent ou en retard
--    INSERT INTO absence (appel_id, etudiant_id, etudiant_nom, etudiant_prenom, groupe, type)
--    VALUES (:appel, :etu, :nom, :prenom, :groupe, :type)
--    ON DUPLICATE KEY UPDATE type = VALUES(type);
--
--    -- remettre présent = supprimer la ligne
--    DELETE FROM absence WHERE appel_id = :appel AND etudiant_id = :etu;
--
--    (le tout dans une transaction, avec une ligne d'absence_historique par changement)

-- 2. L'appel de cette séance a-t-il été fait ?
--    SELECT id FROM appel WHERE seance_uid = :uid;

-- 3. Absences d'un étudiant (pour la scolarité) :
--    SELECT ap.debut, ap.matiere, ab.type, ab.justifiee
--    FROM absence ab JOIN appel ap ON ap.id = ab.appel_id
--    WHERE ab.etudiant_id = :etu ORDER BY ap.debut DESC;

-- 4. Export CSV d'une période :
--    SELECT ap.debut, ap.matiere, ab.groupe, ab.etudiant_nom, ab.etudiant_prenom, ab.type, ab.justifiee
--    FROM absence ab JOIN appel ap ON ap.id = ab.appel_id
--    WHERE ap.debut BETWEEN :du AND :au ORDER BY ap.debut, ab.etudiant_nom;
