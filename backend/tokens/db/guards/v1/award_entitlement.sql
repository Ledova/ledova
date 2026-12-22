CREATE FUNCTION tokens_guard_employee_award_adjustment() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE principal bigint; promised tokens_registeraward; original tokens_registerawardvesting;
    ending boolean; unvested numeric; vested numeric; reversed numeric; facts jsonb; current_vested numeric; issued numeric;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    IF TG_OP <> 'INSERT' THEN
        RAISE EXCEPTION 'Retain append-only entitlement endings and vesting reversals' USING ERRCODE = '23514';
    END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    ending := TG_TABLE_NAME = 'tokens_registerawardend';
    facts := to_jsonb(NEW);
    SELECT * INTO promised FROM tokens_registeraward WHERE uuid = NEW.award_id;
    PERFORM 1 FROM companies_company WHERE uuid = promised.company_id FOR UPDATE;
    PERFORM 1 FROM tokens_sharetoken WHERE uuid = promised.token_id FOR UPDATE;
    PERFORM 1 FROM tokens_shareregister WHERE token_id = promised.token_id FOR UPDATE;
    SELECT * INTO promised FROM tokens_registeraward WHERE uuid = NEW.award_id FOR UPDATE;
    current_vested := tokens_employee_award_vested(promised.uuid);
    issued := tokens_employee_award_issued(promised.uuid, NULL);
    IF current_user NOT IN (@@operator_role, @@migrate_role) OR principal IS NULL OR promised.uuid IS NULL
        OR NEW.company_id IS DISTINCT FROM promised.company_id OR NEW.submitted_by_id IS DISTINCT FROM principal
        OR current_setting('app.company_operation', true) IS DISTINCT FROM (CASE WHEN ending THEN 'register_award_end_record' ELSE 'register_award_vesting_reversal_record' END)
        OR current_setting('app.company_id', true) IS DISTINCT FROM promised.company_id::text
        OR NOT tokens_register_appointment_current(NEW.preparing_appointment_id, NEW.company_id, principal, 'prepare', clock_timestamp())
        OR NOT tokens_employee_award_class_ready(promised.token_id, promised.company_id)
        OR NEW.company_event_on < tokens_employee_award_latest_on(promised.uuid)
        OR NEW.company_event_on > (clock_timestamp() AT TIME ZONE 'UTC')::date
        OR NEW.reason !~ '[^[:space:]]' OR length(NEW.reason) > 1000
        OR NOT tokens_employee_award_evidence_matches(NEW.evidence_id, NEW.company_id, principal,
            NEW.evidence_fingerprint, NEW.evidence_snapshot, NEW.file,
            CASE WHEN ending THEN 'register-award-ends' ELSE 'register-award-vesting-reversals' END, NEW.uuid)
    THEN
        RAISE EXCEPTION 'Entitlement facts need current company authority, exact award, chronology, reason and evidence' USING ERRCODE = '23514';
    END IF;
    IF ending THEN
        unvested := (facts->>'unvested_shares')::numeric;
        vested := (facts->>'vested_shares')::numeric;
        IF unvested < 0 OR vested < 0 OR unvested + vested <= 0 OR unvested >= 2::numeric^256 OR vested >= 2::numeric^256
            OR unvested <> trunc(unvested) OR vested <> trunc(vested)
            OR unvested + current_vested + tokens_employee_award_ended(promised.uuid, false) > promised.shares
            OR vested + issued + tokens_employee_award_ended(promised.uuid, true) > current_vested THEN
            RAISE EXCEPTION 'End only remaining unvested or vested-but-unissued entitlement' USING ERRCODE = '23514';
        END IF;
    ELSE
        reversed := (facts->>'reversed_shares')::numeric;
        SELECT * INTO original FROM tokens_registerawardvesting WHERE uuid = (facts->>'vesting_id')::uuid;
        IF original.uuid IS NULL OR original.award_id IS DISTINCT FROM promised.uuid OR original.company_id IS DISTINCT FROM NEW.company_id
            OR reversed <= 0 OR reversed >= 2::numeric^256 OR reversed <> trunc(reversed)
            OR reversed + (SELECT coalesce(sum(reversed_shares), 0) FROM tokens_registerawardvestingreversal WHERE vesting_id = original.uuid) > original.shares
            OR reversed + issued + tokens_employee_award_ended(promised.uuid, true) > current_vested THEN
            RAISE EXCEPTION 'Reverse only an original vesting amount without removing issued or ended rights' USING ERRCODE = '23514';
        END IF;
    END IF;
    NEW.created_at := clock_timestamp(); NEW.updated_at := NEW.created_at;
    RETURN NEW;
END;
$$;

CREATE TRIGGER tokens_registerawardend_identity
    BEFORE INSERT OR UPDATE OR DELETE ON tokens_registerawardend
    FOR EACH ROW EXECUTE FUNCTION tokens_guard_employee_award_adjustment();

CREATE CONSTRAINT TRIGGER tokens_registerawardend_commit_authority
    AFTER INSERT ON tokens_registerawardend
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_employee_award_authority();

CREATE TRIGGER tokens_registerawardvestingreversal_identity
    BEFORE INSERT OR UPDATE OR DELETE ON tokens_registerawardvestingreversal
    FOR EACH ROW EXECUTE FUNCTION tokens_guard_employee_award_adjustment();

CREATE CONSTRAINT TRIGGER tokens_registerawardvestingreversal_commit_authority
    AFTER INSERT ON tokens_registerawardvestingreversal
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_employee_award_authority();
