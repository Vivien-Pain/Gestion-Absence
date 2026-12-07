-- Migration 003 : partie administration
--
--   absence            : état de justification (en attente → justifiée / non justifiée),
--                        délai de 48 h, suivi des rappels par e-mail. Remplace la colonne justifiee.
--   absence_action     : actions horodatées de l'administration (ajout, changement d'état + texte).
--   administrateur     : comptes admin (en plus des adresses de ADMIN_EMAILS).
--   enseignant_acces   : enseignants bloqués par l'administration.
--   parametre          : réglages modifiables par l'administration (intervalle des rappels).
--   lien_connexion,
--   appareil           : servent aussi à la connexion admin (colonne espace) ;
--                        enseignant_id devient compte_id (identifiant enseignant ou e-mail admin).
--
-- À lancer avec le compte root (ALTER), voir README.

/* ---------- absence : justification et rappels ---------- */

ALTER TABLE absence
  ADD COLUMN etat ENUM('en_attente', 'justifiee', 'non_justifiee') NULL AFTER type,
  ADD COLUMN limite_justification DATETIME NULL AFTER etat,
  ADD COLUMN cree_le DATETIME NULL AFTER limite_justification,
  ADD COLUMN rappels_envoyes SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER cree_le,
  ADD COLUMN dernier_rappel_le DATETIME NULL AFTER rappels_envoyes,
  ADD COLUMN fin_delai_notifiee_le DATETIME NULL AFTER dernier_rappel_le;

-- Absences déjà enregistrées : créées à la date du cours, 48 h pour justifier à partir de là.
-- Celles dont le délai est déjà passé sont marquées « non justifiée » sans envoyer de mail.
UPDATE absence SET cree_le = date_cours;
UPDATE absence
  SET limite_justification = date_cours + INTERVAL 48 HOUR,
      etat = CASE
        WHEN justifiee THEN 'justifiee'
        WHEN date_cours + INTERVAL 48 HOUR <= UTC_TIMESTAMP() THEN 'non_justifiee'
        ELSE 'en_attente'
      END,
      fin_delai_notifiee_le = IF(NOT justifiee AND date_cours + INTERVAL 48 HOUR <= UTC_TIMESTAMP(), UTC_TIMESTAMP(), NULL)
  WHERE type = 'absent';

ALTER TABLE absence
  MODIFY cree_le DATETIME NOT NULL,
  DROP COLUMN justifiee,
  ADD INDEX idx_absence_etat (etat, limite_justification);

/* ---------- Actions de l'administration ---------- */

CREATE TABLE absence_action (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  absence_id       INT UNSIGNED NOT NULL,
  admin_email      VARCHAR(254) NOT NULL,
  action           ENUM('ajout', 'changement_etat') NOT NULL,
  etat_avant       ENUM('en_attente', 'justifiee', 'non_justifiee') NULL,
  etat_apres       ENUM('en_attente', 'justifiee', 'non_justifiee') NULL,
  texte            VARCHAR(1000) NOT NULL,
  le               DATETIME NOT NULL,
  CONSTRAINT fk_action_absence FOREIGN KEY (absence_id) REFERENCES absence (id) ON DELETE CASCADE,
  INDEX idx_action_absence (absence_id, le)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

/* ---------- Comptes et accès ---------- */

CREATE TABLE administrateur (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email            VARCHAR(254) NOT NULL,
  cree_le          DATETIME NOT NULL,
  cree_par         VARCHAR(254) NULL,
  CONSTRAINT uq_administrateur_email UNIQUE (email)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE enseignant_acces (
  enseignant_id    VARCHAR(100) PRIMARY KEY,
  bloque_le        DATETIME NOT NULL,
  bloque_par       VARCHAR(254) NOT NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE parametre (
  cle              VARCHAR(50) PRIMARY KEY,
  valeur           VARCHAR(255) NOT NULL,
  modifie_le       DATETIME NOT NULL,
  modifie_par      VARCHAR(254) NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

INSERT INTO parametre (cle, valeur, modifie_le) VALUES ('intervalle_rappel_heures', '12', UTC_TIMESTAMP());

/* ---------- Connexion : espace enseignant ou admin ---------- */

ALTER TABLE lien_connexion
  ADD COLUMN espace ENUM('enseignant', 'admin') NOT NULL DEFAULT 'enseignant' AFTER id,
  RENAME COLUMN enseignant_id TO compte_id,
  DROP INDEX idx_lien_connexion_enseignant,
  ADD INDEX idx_lien_connexion_compte (espace, compte_id, cree_le);
ALTER TABLE lien_connexion MODIFY compte_id VARCHAR(254) NOT NULL;

ALTER TABLE appareil
  ADD COLUMN espace ENUM('enseignant', 'admin') NOT NULL DEFAULT 'enseignant' AFTER id,
  RENAME COLUMN enseignant_id TO compte_id,
  DROP INDEX idx_appareil_enseignant,
  ADD INDEX idx_appareil_compte (espace, compte_id, expire_le, revoque_le);
ALTER TABLE appareil MODIFY compte_id VARCHAR(254) NOT NULL;
