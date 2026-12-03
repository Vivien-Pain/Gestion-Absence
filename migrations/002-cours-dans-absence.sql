-- Migration 002 : date, matière et salle du cours
--   - appel   : ajoute la salle (la matière et les horaires y sont déjà) ;
--   - absence : copie la date, la matière et la salle du cours dans chaque ligne,
--               pour lire une absence sans jointure (phpMyAdmin, export scolarité).
-- Les absences déjà enregistrées sont complétées à partir de leur appel.
-- La salle des appels déjà enregistrés reste vide : elle n'était pas conservée avant.

ALTER TABLE appel
  ADD COLUMN salle VARCHAR(100) NOT NULL DEFAULT '' AFTER groupes;

ALTER TABLE absence
  ADD COLUMN date_cours DATETIME NULL AFTER groupe,
  ADD COLUMN matiere VARCHAR(100) NULL AFTER date_cours,
  ADD COLUMN salle VARCHAR(100) NULL AFTER matiere;

UPDATE absence ab
  JOIN appel ap ON ap.id = ab.appel_id
  SET ab.date_cours = ap.debut,
      ab.matiere = ap.matiere,
      ab.salle = ap.salle;

ALTER TABLE absence
  MODIFY date_cours DATETIME NOT NULL,
  MODIFY matiere VARCHAR(100) NOT NULL,
  MODIFY salle VARCHAR(100) NOT NULL DEFAULT '',
  ADD INDEX idx_absence_date (date_cours);
