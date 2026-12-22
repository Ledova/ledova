ALTER TABLE companies_companydisposal ENABLE ROW LEVEL SECURITY;
ALTER TABLE companies_companydisposal FORCE ROW LEVEL SECURITY;
DROP TRIGGER IF EXISTS companies_disposal_receipt ON companies_companydisposal;
CREATE TRIGGER companies_disposal_receipt BEFORE INSERT OR UPDATE OR DELETE
    ON companies_companydisposal FOR EACH ROW EXECUTE FUNCTION companies_guard_disposal();
REVOKE ALL ON companies_companydisposal FROM @@app_ident, @@operator_ident;
GRANT SELECT, INSERT, UPDATE ON companies_companydisposal TO @@operator_ident;
