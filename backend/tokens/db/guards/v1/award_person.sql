CREATE FUNCTION tokens_guard_award_member() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE principal bigint;
BEGIN
    IF current_setting('app.company_operation', true) IS DISTINCT FROM 'register_award_record' THEN RETURN NEW; END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    IF principal IS NULL OR current_setting('app.company_id', true) IS DISTINCT FROM NEW.company_id::text
        OR NOT EXISTS (SELECT 1 FROM tokens_registeraward award WHERE award.member = NEW.uuid AND award.new_member
            AND award.company_id = NEW.company_id AND award.submitted_by_id = principal)
    THEN RAISE EXCEPTION 'A new award recipient needs the exact company award' USING ERRCODE = '23514'; END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER tokens_award_member BEFORE INSERT ON tokens_registermember
    FOR EACH ROW EXECUTE FUNCTION tokens_guard_award_member();

CREATE FUNCTION tokens_check_award_person_record() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
    IF NEW.new_member AND NOT EXISTS (SELECT 1 FROM tokens_registermember member
            JOIN tokens_registermemberparticulars held ON held.member_id = member.uuid
            WHERE member.uuid = NEW.member AND member.company_id = NEW.company_id AND held.source_award_id = NEW.uuid) THEN
        RAISE EXCEPTION 'A new award recipient keeps the person record their award creates' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER tokens_award_person_record AFTER INSERT ON tokens_registeraward
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_award_person_record();

INSERT INTO tokens_registermember (uuid, created_at, updated_at, company_id)
SELECT DISTINCT ON (award.member) award.member, now(), now(), award.company_id
    FROM tokens_registeraward award
    WHERE award.new_member
        AND NOT EXISTS (SELECT 1 FROM tokens_registermember member WHERE member.uuid = award.member)
    ORDER BY award.member, award.created_at, award.uuid;

INSERT INTO tokens_registermemberparticulars
    (uuid, created_at, updated_at, member_id, name, residential_address, as_at, source_award_id)
SELECT gen_random_uuid(), now(), now(), award.member, award.name, award.residential_address,
        (award.created_at AT TIME ZONE 'UTC')::date, award.uuid
    FROM (SELECT DISTINCT ON (member) * FROM tokens_registeraward WHERE new_member
        ORDER BY member, created_at, uuid) award
    JOIN tokens_registermember member ON member.uuid = award.member AND member.company_id = award.company_id
    WHERE NOT EXISTS (SELECT 1 FROM tokens_registermemberparticulars held WHERE held.member_id = award.member);
