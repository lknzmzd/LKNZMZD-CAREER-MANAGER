-- One operator, one versioned document. Keep the revision after erasure so a
-- stale tab can never overwrite a new workspace with the old one.
CREATE TABLE career_workspace (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
    document jsonb NOT NULL CHECK (jsonb_typeof(document) = 'object'),
    updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO career_workspace (document)
VALUES ('{"schemaVersion":1,"profile":null,"records":[]}'::jsonb);
