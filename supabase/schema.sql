-- Gorguii — Schéma Supabase

-- Table : utilisateurs (commerçants)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT UNIQUE NOT NULL,          -- numéro WhatsApp du commerçant
  name TEXT,
  boutique_name TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Table : clients du commerçant
CREATE TABLE IF NOT EXISTS clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,                  -- nom du client
  phone TEXT,                          -- optionnel
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, name)
);

-- Table : transactions ardoise (Mbeuk Mi)
CREATE TABLE IF NOT EXISTS ardoise_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('dette', 'paiement')),
  montant INTEGER NOT NULL CHECK (montant > 0),  -- en FCFA
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Table : historique messages (contexte Awa)
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_phone TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Vue : solde actuel par client
CREATE OR REPLACE VIEW ardoise_soldes AS
SELECT
  c.user_id,
  c.id AS client_id,
  c.name AS client_name,
  COALESCE(SUM(
    CASE
      WHEN t.type = 'dette' THEN t.montant
      WHEN t.type = 'paiement' THEN -t.montant
    END
  ), 0) AS solde_fcfa
FROM clients c
LEFT JOIN ardoise_transactions t ON t.client_id = c.id
GROUP BY c.user_id, c.id, c.name;

-- Index pour les requêtes fréquentes
CREATE INDEX IF NOT EXISTS idx_messages_phone_date ON messages(user_phone, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_client ON ardoise_transactions(client_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_clients_user ON clients(user_id);
