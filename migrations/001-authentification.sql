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
