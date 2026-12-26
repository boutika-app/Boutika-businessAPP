CREATE OR REPLACE FUNCTION "prevent_creator_audit_mutation"() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Creator audit log is append-only';
END;
$$;

CREATE TRIGGER "CreatorAuditLog_append_only"
BEFORE UPDATE OR DELETE ON "CreatorAuditLog"
FOR EACH ROW EXECUTE FUNCTION "prevent_creator_audit_mutation"();
