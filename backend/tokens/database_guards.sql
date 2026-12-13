CREATE OR REPLACE FUNCTION public.tokens_register_company_date_ready(proposal jsonb)
RETURNS boolean LANGUAGE sql STABLE SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT proposal->>'company_event_on' IS NOT NULL
        AND (proposal->>'company_event_on')::date <= (clock_timestamp() AT TIME ZONE 'UTC')::date
        AND NOT EXISTS (SELECT 1 FROM tokens_registerentry entry JOIN tokens_shareregister register
            ON register.uuid = entry.register_id WHERE register.token_id = (proposal->>'token_id')::uuid
                AND entry.effective_on > (proposal->>'company_event_on')::date);
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_company_event_on(entry tokens_registerentry)
RETURNS date LANGUAGE sql STABLE SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT (source.fact->>'company_event_on')::date
    FROM tokens_shareregister register CROSS JOIN LATERAL (
        SELECT to_jsonb(proposal) AS fact FROM tokens_registergrant proposal
            WHERE entry.kind = 'issue' AND proposal.uuid = entry.operation_id
        UNION ALL SELECT to_jsonb(proposal) FROM tokens_registerallotment proposal
            WHERE entry.kind = 'issue' AND proposal.uuid = entry.operation_id
        UNION ALL SELECT to_jsonb(proposal) FROM tokens_registertransfer proposal
            WHERE entry.kind = 'transfer' AND proposal.uuid = entry.operation_id
    ) source WHERE register.uuid = entry.register_id
        AND source.fact->>'company_id' = register.company_id::text
        AND source.fact->>'token_id' = register.token_id::text
        AND source.fact->>'status' = 'applied'
        AND source.fact->>'register_entry_id' = entry.uuid::text;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_transition_on(entry tokens_registerentry)
RETURNS date LANGUAGE sql STABLE SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT CASE WHEN tokens_register_company_event_on(entry) IS NOT NULL OR EXISTS (
        SELECT 1 FROM tokens_shareregister register CROSS JOIN LATERAL (
            SELECT to_jsonb(proposal) AS fact, 'register_grant_apply' AS command
                FROM tokens_registergrant proposal WHERE entry.kind = 'issue' AND proposal.uuid = entry.operation_id
            UNION ALL SELECT to_jsonb(proposal), 'register_allotment_apply'
                FROM tokens_registerallotment proposal WHERE entry.kind = 'issue' AND proposal.uuid = entry.operation_id
            UNION ALL SELECT to_jsonb(proposal), 'register_transfer_apply'
                FROM tokens_registertransfer proposal WHERE entry.kind = 'transfer' AND proposal.uuid = entry.operation_id
        ) source WHERE register.uuid = entry.register_id
            AND source.fact->>'company_id' = register.company_id::text
            AND source.fact->>'token_id' = register.token_id::text
            AND source.fact->>'status' = 'submitted' AND source.fact->>'register_entry_id' IS NULL
            AND (source.fact->>'company_event_on')::date = entry.effective_on
            AND current_setting('app.company_operation', true) = source.command
            AND current_setting('app.company_id', true) = register.company_id::text
            AND current_setting('app.user_id', true) = entry.recorded_by_id::text
    ) THEN (entry.created_at AT TIME ZONE 'UTC')::date ELSE entry.effective_on END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_register_grant_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE proposal tokens_registergrant; at_time timestamptz;
BEGIN
    SELECT * INTO proposal FROM tokens_registergrant WHERE uuid = NEW.register_grant_id;
    at_time := clock_timestamp();
    IF (NEW.completion_approval_appointment_id IS NOT NULL AND (NEW.kind <> 'apply'
            OR NOT tokens_register_appointment_current(NEW.completion_approval_appointment_id, proposal.company_id, NEW.decided_by_id, 'approve', at_time)))
        OR NOT tokens_register_appointment_current(NEW.appointment_id, proposal.company_id, NEW.decided_by_id,
            CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END, at_time)
        OR (NEW.kind = 'apply' AND NOT tokens_register_grant_approved(proposal.uuid, at_time))
    THEN
        RAISE EXCEPTION 'Register grant authority and approval must remain current at commit' USING ERRCODE = '23514';
    END IF;
    IF (NEW.kind = 'approve' AND proposal.status <> 'submitted' AND NOT (proposal.status = 'applied'
            AND EXISTS (SELECT 1 FROM tokens_registergrantdecision completion
                WHERE completion.register_grant_id = proposal.uuid AND completion.kind = 'apply'
                    AND completion.completion_approval_appointment_id = NEW.appointment_id
                    AND completion.decided_by_id = NEW.decided_by_id AND completion.decided_at >= NEW.decided_at)))
        OR (NEW.kind <> 'approve' AND (proposal.status <> CASE NEW.kind WHEN 'apply' THEN 'applied' ELSE 'rejected' END
            OR proposal.reviewed_by_id IS DISTINCT FROM NEW.decided_by_id OR proposal.reviewed_at IS DISTINCT FROM NEW.decided_at
            OR (NEW.kind = 'reject' AND proposal.rejection_reason IS DISTINCT FROM NEW.reason)))
    THEN
        RAISE EXCEPTION 'A register grant decision must carry exactly its own effect' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_register_import_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
    proposal tokens_registerimport;
    at_time timestamptz;
BEGIN
    SELECT * INTO proposal FROM tokens_registerimport WHERE uuid = NEW.register_import_id;
    at_time := clock_timestamp();
    IF NOT tokens_register_appointment_current(NEW.appointment_id, proposal.company_id, NEW.decided_by_id,
            CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END, at_time)
        OR (NEW.kind = 'apply' AND NOT tokens_register_import_approved(proposal.uuid, at_time))
    THEN
        RAISE EXCEPTION 'Register import authority and approval must remain current at commit' USING ERRCODE = '23514';
    END IF;
    IF (NEW.kind = 'approve' AND proposal.status <> 'submitted')
        OR (NEW.kind <> 'approve' AND (proposal.status <> CASE NEW.kind WHEN 'apply' THEN 'applied' ELSE 'rejected' END
            OR proposal.reviewed_by_id IS DISTINCT FROM NEW.decided_by_id
            OR proposal.reviewed_at IS DISTINCT FROM NEW.decided_at
            OR (NEW.kind = 'reject' AND proposal.rejection_reason IS DISTINCT FROM NEW.reason)))
    THEN
        RAISE EXCEPTION 'A register import decision must carry exactly its own effect' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_register_transfer_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE proposal tokens_registertransfer; at_time timestamptz;
BEGIN
    SELECT * INTO proposal FROM tokens_registertransfer WHERE uuid = NEW.register_transfer_id; at_time := clock_timestamp();
    IF NOT tokens_register_appointment_current(NEW.appointment_id, proposal.company_id, NEW.decided_by_id,
        CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END, at_time) OR (NEW.kind = 'apply' AND NOT tokens_register_transfer_approved(proposal.uuid, at_time))
    THEN RAISE EXCEPTION 'Register transfer authority must remain current at its deferred check' USING ERRCODE = '23514'; END IF;
    IF NEW.kind <> 'reject' AND NOT EXISTS (SELECT 1 FROM tokens_sharetoken token
        WHERE token.uuid = proposal.token_id AND token.company_id = proposal.company_id AND token.is_transferable)
    THEN RAISE EXCEPTION 'The declared class restriction refuses a new transfer decision' USING ERRCODE = '23514'; END IF;
    IF (NEW.kind = 'approve' AND proposal.status <> 'submitted') OR (NEW.kind <> 'approve' AND
        (proposal.status <> CASE NEW.kind WHEN 'apply' THEN 'applied' ELSE 'rejected' END OR proposal.reviewed_by_id IS DISTINCT FROM NEW.decided_by_id
        OR proposal.reviewed_at IS DISTINCT FROM NEW.decided_at OR (NEW.kind = 'reject' AND proposal.rejection_reason IS DISTINCT FROM NEW.reason)))
    THEN RAISE EXCEPTION 'A register transfer decision must carry exactly its own effect' USING ERRCODE = '23514'; END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_company_issue()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Wallets and the chain were removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_grant_member()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE principal bigint;
BEGIN
    IF current_setting('app.company_operation', true) IS DISTINCT FROM 'register_grant_apply' THEN RETURN NEW; END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    IF NOT EXISTS (SELECT 1 FROM tokens_registergrant proposal JOIN tokens_registergrantdecision decision ON decision.register_grant_id = proposal.uuid
        WHERE proposal.member = NEW.uuid AND proposal.new_member AND proposal.company_id = NEW.company_id
            AND proposal.status = 'submitted' AND decision.kind = 'apply' AND decision.decided_by_id = principal
            AND current_setting('app.company_id', true) = NEW.company_id::text
            AND tokens_register_grant_ready(proposal, true)
            AND tokens_register_grant_approved(proposal.uuid, clock_timestamp())
            AND tokens_register_appointment_current(decision.appointment_id, NEW.company_id, principal, 'apply', clock_timestamp()))
    THEN RAISE EXCEPTION 'A new grant member requires the exact company application' USING ERRCODE = '23514'; END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_grant_register_entry()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE proposal tokens_registergrant; principal bigint; issuer uuid; token_uuid uuid;
BEGIN
    SELECT company_id, token_id INTO issuer, token_uuid FROM tokens_shareregister WHERE uuid = NEW.register_id;
    SELECT * INTO proposal FROM tokens_registergrant WHERE uuid = NEW.operation_id;
    IF proposal.uuid IS NULL AND current_setting('app.company_operation', true) IS DISTINCT FROM 'register_grant_apply'
        AND NOT (NEW.kind = 'issue' AND EXISTS (SELECT 1 FROM tokens_registerimport source
            WHERE source.token_id = token_uuid AND source.status = 'applied')) THEN
        RETURN NEW;
    END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL OR proposal.uuid IS NULL
        OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_grant_apply'
        OR current_setting('app.company_id', true) IS DISTINCT FROM issuer::text
        OR proposal.company_id IS DISTINCT FROM issuer OR proposal.token_id IS DISTINCT FROM token_uuid OR proposal.status <> 'submitted'
        OR NEW.kind <> 'issue' OR NEW.recorded_by_id IS DISTINCT FROM principal OR NEW.effective_on IS DISTINCT FROM (to_jsonb(proposal)->>'company_event_on')::date
        OR NEW.changes IS DISTINCT FROM jsonb_build_array(jsonb_build_object('member', proposal.member::text, 'shares', proposal.shares::text))
        OR NOT tokens_register_grant_ready(proposal, false) OR NOT tokens_register_grant_approved(proposal.uuid, clock_timestamp())
        OR NOT EXISTS (SELECT 1 FROM tokens_registergrantdecision decision WHERE decision.register_grant_id = proposal.uuid
            AND decision.kind = 'apply' AND decision.decided_by_id = principal
            AND tokens_register_appointment_current(decision.appointment_id, issuer, principal, 'apply', clock_timestamp()))
    THEN
        RAISE EXCEPTION 'A grant entry requires its exact current company application' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_member_cessation()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE held numeric; delta numeric;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    IF TG_OP = 'DELETE' THEN
        IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR OLD.ceased_on >= (clock_timestamp() AT TIME ZONE 'UTC')::date - 2557
            OR COALESCE(current_setting('app.company_operation', true), '') <> ''
            OR EXISTS (SELECT 1 FROM tokens_registerposition position WHERE position.member_id = OLD.member_id AND position.shares > 0)
        THEN RAISE EXCEPTION 'A member cessation must remain through its retention floor and continued membership' USING ERRCODE = '23514'; END IF;
        RETURN OLD;
    END IF;
    IF TG_OP = 'UPDATE' AND pg_trigger_depth() >= 2
        AND companies_entry_disposal_register() IS NOT DISTINCT FROM OLD.register_id
        AND OLD.returned_entry_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM tokens_registerentry entry WHERE entry.uuid = OLD.returned_entry_id)
        AND NEW.returned_entry_id IS NULL AND NEW.returned_on IS NULL AND NEW.returned_at IS NULL
        AND (to_jsonb(NEW) - ARRAY['returned_entry_id', 'returned_on', 'returned_at', 'updated_at'])
            = (to_jsonb(OLD) - ARRAY['returned_entry_id', 'returned_on', 'returned_at', 'updated_at']) THEN
        RETURN NEW;
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR pg_trigger_depth() < 2
            OR OLD.returned_entry_id IS NOT NULL OR OLD.returned_on IS NOT NULL OR OLD.returned_at IS NOT NULL
            OR NEW.returned_entry_id IS NULL OR NEW.returned_at IS NULL
            OR NEW.returned_on IS DISTINCT FROM (NEW.returned_at AT TIME ZONE 'UTC')::date
            OR NEW.returned_at < statement_timestamp() OR NEW.returned_at > clock_timestamp()
            OR (to_jsonb(NEW) - ARRAY['returned_entry_id', 'returned_on', 'returned_at', 'updated_at'])
                IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['returned_entry_id', 'returned_on', 'returned_at', 'updated_at'])
            OR COALESCE((SELECT shares FROM tokens_registerposition WHERE register_id = OLD.register_id AND member_id = OLD.member_id), 0) <> 0
            OR NOT EXISTS (SELECT 1 FROM tokens_registerentry entry, jsonb_array_elements(entry.changes) effect
                WHERE entry.uuid = NEW.returned_entry_id AND entry.register_id = OLD.register_id
                    AND entry.sequence > (SELECT sequence FROM tokens_registerentry WHERE uuid = OLD.entry_id)
                    AND effect->>'member' = OLD.member_id::text AND (effect->>'shares')::numeric > 0)
        THEN RAISE EXCEPTION 'A cessation return is filled once by its exact zero-to-positive entry' USING ERRCODE = '23514'; END IF;
        RETURN NEW;
    END IF;
    IF TG_OP <> 'INSERT' OR current_user NOT IN (__OPERATOR__, __MIGRATE__) OR pg_trigger_depth() < 2 THEN
        RAISE EXCEPTION 'Only a genuine register entry records an immutable member cessation' USING ERRCODE = '23514';
    END IF;
    SELECT shares INTO held FROM tokens_registerposition WHERE register_id = NEW.register_id AND member_id = NEW.member_id;
    SELECT (effect->>'shares')::numeric INTO delta FROM tokens_registerentry entry, jsonb_array_elements(entry.changes) effect
        WHERE entry.uuid = NEW.entry_id AND effect->>'member' = NEW.member_id::text;
    IF held IS NULL OR held <= 0 OR held + delta IS DISTINCT FROM 0 OR NEW.shares_at_cessation IS DISTINCT FROM held
        OR NEW.particulars_snapshot IS DISTINCT FROM tokens_register_particulars_snapshot(NEW.member_id)
        OR NEW.name IS DISTINCT FROM NEW.particulars_snapshot->>'name' OR NEW.residential_address IS DISTINCT FROM NEW.particulars_snapshot->>'residential_address'
        OR NEW.created_at < statement_timestamp() OR NEW.created_at > clock_timestamp() OR NEW.updated_at IS DISTINCT FROM NEW.created_at
        OR NEW.ceased_on IS DISTINCT FROM (NEW.created_at AT TIME ZONE 'UTC')::date
        OR NEW.returned_entry_id IS NOT NULL OR NEW.returned_on IS NOT NULL OR NEW.returned_at IS NOT NULL
        OR NEW.identity_source <> 'particulars' OR NOT EXISTS (SELECT 1 FROM tokens_registerentry entry JOIN tokens_shareregister register ON register.uuid = entry.register_id
            JOIN tokens_registermember member ON member.uuid = NEW.member_id WHERE entry.uuid = NEW.entry_id AND register.uuid = NEW.register_id
                AND register.company_id = NEW.company_id AND member.company_id = NEW.company_id)
    THEN RAISE EXCEPTION 'A cessation must freeze the exact positive-to-zero entry and particulars' USING ERRCODE = '23514'; END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_correction()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    RAISE EXCEPTION 'Corrections are no longer recorded; delete the mistaken entry instead' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_correction_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    RAISE EXCEPTION 'Corrections are no longer recorded; delete the mistaken entry instead' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_entry()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    head tokens_shareregister;
    effect jsonb;
    selected_member uuid;
    delta numeric;
    held numeric;
    total numeric := 0;
    previous_member text := '';
    maximum numeric := 115792089237316195423570985008687907853269984665640564039457584007913129639935;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    IF TG_OP = 'UPDATE' AND pg_trigger_depth() >= 2
        AND companies_entry_disposal_register() IS NOT DISTINCT FROM OLD.register_id
        AND NEW.sequence = OLD.sequence - 1
        AND (to_jsonb(NEW) - ARRAY['sequence', 'previous_hash', 'entry_hash'])
            = (to_jsonb(OLD) - ARRAY['sequence', 'previous_hash', 'entry_hash'])
        AND NEW.previous_hash = COALESCE((SELECT earlier.entry_hash FROM tokens_registerentry earlier
            WHERE earlier.register_id = NEW.register_id AND earlier.sequence = NEW.sequence - 1), repeat('0', 64))
        AND NEW.entry_hash = tokens_register_entry_hash(NEW) THEN
        RETURN NEW;
    END IF;
    IF TG_OP <> 'INSERT' THEN
        RAISE EXCEPTION 'Register entries cannot be rewritten or deleted' USING ERRCODE = '23514';
    END IF;
    SELECT * INTO STRICT head FROM tokens_shareregister WHERE uuid = NEW.register_id FOR UPDATE;
    IF NEW.kind NOT IN ('opening', 'issue', 'transfer', 'cessation')
        OR (NEW.kind = 'opening') <> (head.sequence = 0)
        OR jsonb_typeof(NEW.changes) IS DISTINCT FROM 'array' THEN
        RAISE EXCEPTION 'The register requires one opening followed by typed changes' USING ERRCODE = '23514';
    END IF;
    FOR effect IN SELECT value FROM jsonb_array_elements(NEW.changes) LOOP
        IF jsonb_typeof(effect) IS DISTINCT FROM 'object' THEN
            RAISE EXCEPTION 'Register changes require member and share fields' USING ERRCODE = '23514';
        END IF;
        IF (SELECT count(*) FROM jsonb_object_keys(effect)) <> 2
            OR jsonb_typeof(effect->'member') IS DISTINCT FROM 'string'
            OR jsonb_typeof(effect->'shares') IS DISTINCT FROM 'string'
            OR (effect->>'shares') !~ '^-?[1-9][0-9]{0,77}$'
            OR (effect->>'member') <= previous_member THEN
            RAISE EXCEPTION 'Register changes must be distinct sorted members with exact nonzero shares' USING ERRCODE = '23514';
        END IF;
        selected_member := (effect->>'member')::uuid;
        IF selected_member::text <> effect->>'member' OR NOT EXISTS (
            SELECT 1 FROM tokens_registermember WHERE uuid = selected_member AND company_id = head.company_id
        ) THEN
            RAISE EXCEPTION 'A register member must belong to its company' USING ERRCODE = '23514';
        END IF;
        previous_member := effect->>'member';
        delta := (effect->>'shares')::numeric;
        held := COALESCE((SELECT shares FROM tokens_registerposition
            WHERE register_id = head.uuid AND tokens_registerposition.member_id = selected_member), 0);
        IF abs(delta) > maximum OR held + delta < 0 OR held + delta > maximum
            OR (NEW.kind IN ('opening', 'issue') AND delta < 0)
            OR (NEW.kind = 'cessation' AND (delta > 0 OR held + delta <> 0)) THEN
            RAISE EXCEPTION 'Register changes must preserve valid holdings' USING ERRCODE = '23514';
        END IF;
        total := total + delta;
    END LOOP;
    IF (NEW.kind <> 'opening' AND jsonb_array_length(NEW.changes) = 0)
        OR (NEW.kind IN ('issue', 'cessation') AND jsonb_array_length(NEW.changes) <> 1)
        OR (NEW.kind = 'transfer' AND (jsonb_array_length(NEW.changes) <> 2 OR total <> 0))
        OR head.issued_supply + total < 0 OR head.issued_supply + total > maximum THEN
        RAISE EXCEPTION 'The register change has an invalid shape or supply' USING ERRCODE = '23514';
    END IF;
    IF NEW.corrects_id IS NOT NULL THEN
        RAISE EXCEPTION 'A new entry cannot compensate an earlier one' USING ERRCODE = '23514';
    END IF;
    NEW.sequence := head.sequence + 1;
    NEW.previous_hash := head.head_hash;
    NEW.entry_hash := tokens_register_entry_hash(NEW);
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_evidence()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
    principal bigint;
    at_time timestamptz;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    IF TG_OP <> 'INSERT' THEN
        RAISE EXCEPTION 'Retain company-provided register evidence' USING ERRCODE = '23514';
    END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    at_time := clock_timestamp();
    PERFORM 1 FROM companies_company WHERE uuid = NEW.company_id FOR UPDATE;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL
        OR NEW.uploaded_by_id IS DISTINCT FROM principal
        OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_evidence'
        OR current_setting('app.company_id', true) IS DISTINCT FROM NEW.company_id::text
        OR NEW.kind NOT IN ('share_register', 'asic_extract', 'authority', 'supporting')
        OR NEW.sha256 !~ '^[0-9a-f]{64}$'
        OR NEW.file_size <= 0 OR NEW.mime_type NOT IN ('application/pdf', 'image/png', 'image/jpeg')
        OR NEW.file !~ ('^companies/' || NEW.company_id || '/register-evidence/' || NEW.uuid || '/[0-9a-f-]{36}[.]bin$')
        OR NOT tokens_register_appointment_current(NEW.appointment_id, NEW.company_id, principal, 'prepare', at_time)
    THEN
        RAISE EXCEPTION 'Register evidence needs its uploader''s current preparation authority'
            USING ERRCODE = '23514';
    END IF;
    NEW.created_at := at_time;
    NEW.updated_at := at_time;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_export()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Register export records are retained as written' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_grant()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE principal bigint;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Retain register grants and their evidence' USING ERRCODE = '23514';
    END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    PERFORM 1 FROM companies_company WHERE uuid = NEW.company_id FOR UPDATE;
    PERFORM 1 FROM tokens_sharetoken WHERE uuid = NEW.token_id FOR UPDATE;
    PERFORM 1 FROM tokens_shareregister WHERE token_id = NEW.token_id FOR UPDATE;
    IF TG_OP = 'INSERT' THEN
        IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL
            OR NEW.submitted_by_id IS DISTINCT FROM principal
            OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_grant_prepare'
            OR current_setting('app.company_id', true) IS DISTINCT FROM NEW.company_id::text
            OR NOT tokens_register_appointment_current(NEW.preparing_appointment_id, NEW.company_id, principal, 'prepare', clock_timestamp())
            OR NEW.status <> 'submitted' OR NEW.reviewed_by_id IS NOT NULL OR NEW.reviewed_at IS NOT NULL
            OR NEW.register_entry_id IS NOT NULL OR NEW.rejection_reason <> ''
            OR NEW.name !~ '[^[:space:]]' OR NEW.residential_address !~ '[^[:space:]]'
            OR length(NEW.residential_address) > 1000 OR NEW.terms !~ '[^[:space:]]'
            OR NEW.authority_reference !~ '[^[:space:]]' OR NEW.reason !~ '[^[:space:]]'
            OR NEW.approving_director !~ '[^[:space:]]' OR NEW.terms_on > (clock_timestamp() AT TIME ZONE 'UTC')::date OR NEW.shares <= 0 OR NEW.shares >= 2::numeric^256
            OR NOT tokens_register_grant_ready(NEW, true)
            OR NOT tokens_register_grant_evidence_matches(NEW.authority_evidence_id, NEW.company_id, principal,
                'authority', NEW.evidence_fingerprint, NEW.evidence_snapshot, NEW.file, NEW.uuid)
            OR NOT tokens_register_grant_evidence_matches(NEW.terms_evidence_id, NEW.company_id, principal,
                'supporting', NEW.terms_fingerprint, NEW.terms_snapshot, NEW.terms_file, NEW.uuid)
            OR (NEW.acceptance_required AND NOT tokens_register_grant_evidence_matches(NEW.acceptance_evidence_id,
                NEW.company_id, principal, 'supporting', NEW.acceptance_fingerprint, NEW.acceptance_snapshot, NEW.acceptance_file, NEW.uuid))
            OR (NOT NEW.acceptance_required AND (NEW.acceptance_evidence_id IS NOT NULL OR NEW.acceptance_fingerprint <> ''
                OR NEW.acceptance_snapshot IS NOT NULL OR NEW.acceptance_file <> ''))
        THEN
            RAISE EXCEPTION 'Register grants require exact current authority, non-paid terms, identity and evidence' USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
    END IF;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR OLD.status <> 'submitted' OR principal IS NULL
        OR NEW.status NOT IN ('applied', 'rejected')
        OR current_setting('app.company_id', true) IS DISTINCT FROM NEW.company_id::text
        OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_grant_' || (CASE NEW.status WHEN 'applied' THEN 'apply' ELSE 'reject' END)
        OR (to_jsonb(NEW) - ARRAY['status', 'register_entry_id', 'reviewed_by_id', 'reviewed_at', 'rejection_reason', 'updated_at'])
            IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status', 'register_entry_id', 'reviewed_by_id', 'reviewed_at', 'rejection_reason', 'updated_at'])
        OR NEW.reviewed_at IS NULL OR NEW.reviewed_by_id IS DISTINCT FROM principal
        OR NOT EXISTS (SELECT 1 FROM tokens_registergrantdecision decision WHERE decision.register_grant_id = NEW.uuid
            AND decision.decided_by_id = principal AND decision.decided_at = NEW.reviewed_at
            AND decision.kind = CASE NEW.status WHEN 'applied' THEN 'apply' ELSE 'reject' END
            AND (NEW.status = 'applied' OR decision.reason = NEW.rejection_reason))
        OR (NEW.status = 'applied' AND (NEW.rejection_reason <> '' OR NOT EXISTS (
            SELECT 1 FROM tokens_registerentry entry JOIN tokens_shareregister register ON register.uuid = entry.register_id
            WHERE entry.uuid = NEW.register_entry_id AND register.token_id = NEW.token_id AND entry.operation_id = NEW.uuid
                AND entry.kind = 'issue' AND entry.recorded_by_id = principal AND entry.created_at >= NEW.reviewed_at
                AND entry.effective_on = (to_jsonb(NEW)->>'company_event_on')::date
                AND entry.changes = jsonb_build_array(jsonb_build_object('member', NEW.member::text, 'shares', NEW.shares::text)))))
        OR (NEW.status = 'rejected' AND (NEW.register_entry_id IS NOT NULL OR NEW.rejection_reason !~ '[^[:space:]]'))
    THEN
        RAISE EXCEPTION 'Only the exact company decision may decide an immutable register grant' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_grant_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE principal bigint; at_time timestamptz; proposal tokens_registergrant;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    IF TG_OP <> 'INSERT' THEN
        RAISE EXCEPTION 'Register grant decisions are append-only' USING ERRCODE = '23514';
    END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    at_time := clock_timestamp();
    SELECT * INTO proposal FROM tokens_registergrant WHERE uuid = NEW.register_grant_id;
    PERFORM 1 FROM companies_company WHERE uuid = proposal.company_id FOR UPDATE;
    PERFORM 1 FROM tokens_sharetoken WHERE uuid = proposal.token_id FOR UPDATE;
    PERFORM 1 FROM tokens_shareregister WHERE token_id = proposal.token_id FOR UPDATE;
    SELECT * INTO proposal FROM tokens_registergrant WHERE uuid = NEW.register_grant_id FOR UPDATE;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL OR proposal.uuid IS NULL
        OR NEW.decided_by_id IS DISTINCT FROM principal OR proposal.status <> 'submitted'
        OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_grant_' || NEW.kind
        OR current_setting('app.company_id', true) IS DISTINCT FROM proposal.company_id::text
        OR NEW.kind NOT IN ('approve', 'apply', 'reject') OR (NEW.kind = 'reject') <> (NEW.reason ~ '[^[:space:]]')
        OR NEW.digest IS DISTINCT FROM tokens_register_grant_decision_digest(proposal.uuid, NEW.kind, principal, NEW.appointment_id, NEW.reason)
        OR NOT tokens_register_appointment_current(NEW.appointment_id, proposal.company_id, principal,
            CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END, at_time)
        OR (NEW.kind = 'approve' AND tokens_register_grant_approved(proposal.uuid, at_time))
        OR (NEW.kind = 'apply' AND NOT tokens_register_grant_approved(proposal.uuid, at_time))
        OR (NEW.kind <> 'reject' AND NOT tokens_register_grant_ready(proposal, true))
    THEN
        RAISE EXCEPTION 'Register grant decisions need exact current company authority and effect' USING ERRCODE = '23514';
    END IF;
    NEW.decided_at := at_time; NEW.created_at := at_time; NEW.updated_at := at_time;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_import()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
    principal bigint;
    at_time timestamptz;
    register_copy tokens_registerevidence;
    asic_copy tokens_registerevidence;
    member_count bigint;
    imported_total numeric;
    opening tokens_registerentry;
    expected_changes jsonb;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Retain register imports and their evidence' USING ERRCODE = '23514';
    END IF;
    SELECT e.* INTO opening FROM tokens_shareregister r JOIN tokens_registerentry e ON e.register_id = r.uuid
        WHERE r.token_id = NEW.token_id AND e.kind = 'opening';
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    at_time := clock_timestamp();
    IF TG_OP = 'INSERT' THEN
        PERFORM 1 FROM companies_company WHERE uuid = NEW.company_id FOR UPDATE;
        SELECT * INTO register_copy FROM tokens_registerevidence WHERE uuid = NEW.register_evidence_id;
        SELECT * INTO asic_copy FROM tokens_registerevidence WHERE uuid = NEW.asic_evidence_id;
        IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL
            OR NEW.submitted_by_id IS DISTINCT FROM principal
            OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_import_prepare'
            OR current_setting('app.company_id', true) IS DISTINCT FROM NEW.company_id::text
            OR NOT tokens_register_appointment_current(NEW.preparing_appointment_id, NEW.company_id, principal,
                'prepare', at_time)
            OR NEW.status <> 'submitted' OR NEW.reviewed_by_id IS NOT NULL OR NEW.reviewed_at IS NOT NULL
            OR NEW.rejection_reason <> '' OR NEW.register_sequence IS NOT NULL
            OR NEW.source_document IS NOT NULL OR NEW.asic_document IS NOT NULL
            OR register_copy.uuid IS NULL OR register_copy.company_id <> NEW.company_id
            OR register_copy.kind <> 'share_register' OR register_copy.uploaded_by_id <> principal
            OR asic_copy.uuid IS NULL OR asic_copy.company_id <> NEW.company_id
            OR asic_copy.kind <> 'asic_extract' OR asic_copy.uploaded_by_id <> principal
            OR NEW.evidence_fingerprint IS DISTINCT FROM register_copy.sha256
            OR NEW.asic_fingerprint IS DISTINCT FROM asic_copy.sha256
            OR NEW.evidence_snapshot IS DISTINCT FROM tokens_register_evidence_snapshot(register_copy)
            OR NEW.asic_snapshot IS DISTINCT FROM tokens_register_evidence_snapshot(asic_copy)
            OR NEW.asic_file IS NOT DISTINCT FROM NEW.file
            OR NEW.asic_file !~ ('^companies/' || NEW.company_id || '/register-imports/' || NEW.uuid
                || '/[0-9a-f-]{36}[.]bin$')
            OR NOT EXISTS (SELECT 1 FROM tokens_sharetoken t WHERE t.uuid = NEW.token_id
                AND t.company_id = NEW.company_id)
            OR NEW.as_at > current_date
            OR NEW.authority NOT IN ('director_resolution', 'court_order')
            OR (NEW.authority = 'director_resolution') <> (length(btrim(NEW.approving_director)) > 0)
            OR length(btrim(NEW.authority_reference)) = 0 OR length(btrim(NEW.reason)) = 0
            OR NEW.evidence_fingerprint !~ '^[0-9a-f]{64}$' OR NEW.asic_fingerprint !~ '^[0-9a-f]{64}$'
            OR NEW.file !~ ('^companies/' || NEW.company_id || '/register-imports/' || NEW.uuid || '/[0-9a-f-]{36}[.]bin$')
            OR jsonb_typeof(NEW.members) IS DISTINCT FROM 'array' OR jsonb_array_length(NEW.members) = 0
            OR jsonb_typeof(NEW.former_members) IS DISTINCT FROM 'array'
            OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.members) item
                WHERE jsonb_typeof(item) IS DISTINCT FROM 'object'
                OR (SELECT array_agg(key ORDER BY key COLLATE "C") FROM jsonb_object_keys(item) key)
                    IS DISTINCT FROM ARRAY['amount_paid', 'entered_on', 'member', 'name', 'residential_address', 'shares']
                OR jsonb_typeof(item->'member') IS DISTINCT FROM 'string' OR item->>'member' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                OR jsonb_typeof(item->'name') IS DISTINCT FROM 'string' OR length(btrim(item->>'name')) = 0
                OR jsonb_typeof(item->'residential_address') IS DISTINCT FROM 'string'
                OR length(btrim(item->>'residential_address')) = 0
                OR jsonb_typeof(item->'shares') IS DISTINCT FROM 'string' OR item->>'shares' !~ '^[1-9][0-9]{0,77}$'
                OR jsonb_typeof(item->'entered_on') IS DISTINCT FROM 'string' OR item->>'entered_on' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
                OR (item->>'entered_on')::date > NEW.as_at
                OR (jsonb_typeof(item->'amount_paid') IS DISTINCT FROM 'string'
                    AND jsonb_typeof(item->'amount_paid') IS DISTINCT FROM 'null')
                OR (jsonb_typeof(item->'amount_paid') = 'string' AND item->>'amount_paid' !~ '^(0|[1-9][0-9]{0,17})([.][0-9]{1,2})?$')
                OR EXISTS (SELECT 1 FROM tokens_registermember m WHERE m.uuid::text = item->>'member'
                    AND m.company_id <> NEW.company_id)
                OR (opening.uuid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tokens_registermember m
                    WHERE m.uuid::text = item->>'member' AND m.company_id = NEW.company_id)))
            OR (SELECT count(DISTINCT item->>'member') FROM jsonb_array_elements(NEW.members) item)
                <> jsonb_array_length(NEW.members)
            OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.former_members) item
                WHERE jsonb_typeof(item) IS DISTINCT FROM 'object'
                OR (SELECT array_agg(key ORDER BY key COLLATE "C") FROM jsonb_object_keys(item) key)
                    IS DISTINCT FROM ARRAY['ceased_on', 'name', 'residential_address', 'shares']
                OR jsonb_typeof(item->'name') IS DISTINCT FROM 'string' OR length(btrim(item->>'name')) = 0
                OR jsonb_typeof(item->'residential_address') IS DISTINCT FROM 'string'
                OR length(btrim(item->>'residential_address')) = 0
                OR jsonb_typeof(item->'shares') IS DISTINCT FROM 'string' OR item->>'shares' !~ '^[1-9][0-9]{0,77}$'
                OR jsonb_typeof(item->'ceased_on') IS DISTINCT FROM 'string' OR item->>'ceased_on' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
                OR (item->>'ceased_on')::date > NEW.as_at
                OR (opening.uuid IS NOT NULL
                    AND ((item->>'ceased_on')::date < opening.effective_on) IS NOT TRUE))
            OR NEW.asic_issued_total IS DISTINCT FROM (SELECT sum((item->>'shares')::numeric)
                FROM jsonb_array_elements(NEW.members) item)
            OR NEW.asic_member_count IS DISTINCT FROM jsonb_array_length(NEW.members)
        THEN
            RAISE EXCEPTION 'Register imports require exact current intent, company authority and evidence'
                USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
    END IF;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR OLD.status <> 'submitted'
        OR NEW.status NOT IN ('applied', 'rejected')
        OR (to_jsonb(NEW) - ARRAY['status', 'reviewed_by_id', 'reviewed_at', 'rejection_reason',
            'register_sequence', 'updated_at'])
            IS DISTINCT FROM
            (to_jsonb(OLD) - ARRAY['status', 'reviewed_by_id', 'reviewed_at', 'rejection_reason',
            'register_sequence', 'updated_at'])
        OR NEW.reviewed_at IS NULL OR NEW.reviewed_by_id IS DISTINCT FROM principal
        OR NOT EXISTS (SELECT 1 FROM tokens_registerimportdecision decision
            WHERE decision.register_import_id = NEW.uuid AND decision.decided_by_id = NEW.reviewed_by_id
                AND decision.decided_at = NEW.reviewed_at
                AND decision.kind = CASE NEW.status WHEN 'applied' THEN 'apply' ELSE 'reject' END
                AND (NEW.status = 'applied' OR decision.reason = NEW.rejection_reason))
    THEN
        RAISE EXCEPTION 'Only the exact company decision may decide an immutable register import'
            USING ERRCODE = '23514';
    END IF;
    IF NEW.status = 'applied' THEN
        SELECT count(*), sum((item->>'shares')::numeric) INTO member_count, imported_total
            FROM jsonb_array_elements(NEW.members) item;
        SELECT COALESCE(jsonb_agg(jsonb_build_object('member', item->>'member', 'shares', item->>'shares')
                ORDER BY item->>'member' COLLATE "C"), '[]'::jsonb)
            INTO expected_changes FROM jsonb_array_elements(NEW.members) item;
        IF opening.uuid IS NULL OR (opening.operation_id = NEW.uuid AND (opening.sequence <> 1
            OR opening.corrects_id IS NOT NULL OR opening.previous_hash <> repeat('0', 64)
            OR opening.changes IS DISTINCT FROM expected_changes OR opening.effective_on <> NEW.as_at
            OR opening.recorded_by_id IS DISTINCT FROM NEW.reviewed_by_id
            OR NEW.register_sequence IS DISTINCT FROM 1
            OR EXISTS (SELECT 1 FROM tokens_registerentry e WHERE e.register_id = opening.register_id
                AND e.uuid <> opening.uuid)))
        THEN
            RAISE EXCEPTION 'An opening import must record exactly the register''s only entry'
                USING ERRCODE = '23514';
        END IF;
        IF opening.operation_id <> NEW.uuid AND EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.former_members) item
            WHERE (item->>'ceased_on')::date >= opening.effective_on)
        THEN
            RAISE EXCEPTION 'Imported former members must have ceased before the register''s opening'
                USING ERRCODE = '23514';
        END IF;
        IF NEW.rejection_reason <> '' OR NEW.register_sequence IS NULL
            OR NEW.asic_issued_total IS DISTINCT FROM imported_total
            OR NEW.asic_member_count IS DISTINCT FROM member_count
            OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.members) item
                WHERE NOT EXISTS (SELECT 1 FROM tokens_registermemberparticulars p
                    LEFT JOIN tokens_registerimport source ON source.uuid = p.source_import_id
                    WHERE p.member_id::text = item->>'member' AND (p.source_import_id = NEW.uuid
                        OR (source.status = 'applied' AND source.as_at > NEW.as_at)
                        OR ((p.source_change_id IS NOT NULL OR p.source_grant_id IS NOT NULL OR p.source_transfer_id IS NOT NULL) AND p.as_at > NEW.as_at))))
        THEN
            RAISE EXCEPTION 'Application must match the ASIC figures and record every member''s particulars'
                USING ERRCODE = '23514';
        END IF;
    ELSIF length(btrim(NEW.rejection_reason)) = 0 OR NEW.register_sequence IS NOT NULL THEN
        RAISE EXCEPTION 'Rejection requires a reason and records no register entry' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_import_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
    principal bigint;
    at_time timestamptz;
    proposal tokens_registerimport;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    IF TG_OP <> 'INSERT' THEN
        RAISE EXCEPTION 'Register import decisions are append-only' USING ERRCODE = '23514';
    END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    at_time := clock_timestamp();
    SELECT * INTO proposal FROM tokens_registerimport WHERE uuid = NEW.register_import_id;
    PERFORM 1 FROM companies_company WHERE uuid = proposal.company_id FOR UPDATE;
    SELECT * INTO proposal FROM tokens_registerimport WHERE uuid = NEW.register_import_id FOR UPDATE;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL OR proposal.uuid IS NULL
        OR NEW.decided_by_id IS DISTINCT FROM principal
        OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_import_' || NEW.kind
        OR current_setting('app.company_id', true) IS DISTINCT FROM proposal.company_id::text
        OR proposal.status <> 'submitted' OR NEW.kind NOT IN ('approve', 'apply', 'reject')
        OR (NEW.kind = 'reject') <> (length(btrim(NEW.reason)) > 0)
        OR (NEW.kind <> 'reject' AND proposal.preparing_appointment_id IS NULL)
        OR NEW.digest IS DISTINCT FROM tokens_register_import_decision_digest(proposal.uuid, NEW.kind, principal,
            NEW.appointment_id, NEW.reason)
        OR NOT tokens_register_appointment_current(NEW.appointment_id, proposal.company_id, principal,
            CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END, at_time)
        OR (NEW.kind = 'approve' AND tokens_register_import_approved(proposal.uuid, at_time))
        OR (NEW.kind = 'apply' AND NOT tokens_register_import_approved(proposal.uuid, at_time))
    THEN
        RAISE EXCEPTION 'Register import decisions need the exact current company authority'
            USING ERRCODE = '23514';
    END IF;
    NEW.decided_at := at_time;
    NEW.created_at := at_time;
    NEW.updated_at := at_time;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_instruction()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Wallets and the chain were removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_member()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    RAISE EXCEPTION 'Register member references cannot be rewritten or deleted' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_member_particulars()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
    principal bigint;
    proposal tokens_registerparticularschange;
    source tokens_registerimport;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) THEN
        RAISE EXCEPTION 'Only the register''s own commands write member particulars' USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'DELETE' THEN
        IF COALESCE(current_setting('app.company_operation', true), '') <> '' THEN
            RAISE EXCEPTION 'Only the retention purge removes member particulars' USING ERRCODE = '23514';
        END IF;
        IF EXISTS (SELECT 1 FROM tokens_registerposition position WHERE position.member_id = OLD.member_id AND position.shares > 0)
            OR tokens_register_member_left_on(OLD.member_id) IS NULL
            OR tokens_register_member_left_on(OLD.member_id) >= (clock_timestamp() AT TIME ZONE 'UTC')::date - 2557 THEN
            RAISE EXCEPTION 'Member particulars retain the actual exit clock and continued membership' USING ERRCODE = '23514';
        END IF;
        RETURN OLD;
    END IF;
    IF TG_OP = 'UPDATE' AND (OLD.member_id IS DISTINCT FROM NEW.member_id OR OLD.as_at > NEW.as_at) THEN
        RAISE EXCEPTION 'Member particulars stay with their member and never move to an earlier date'
            USING ERRCODE = '23514';
    END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    IF NEW.source_transfer_id IS NOT NULL THEN
        IF TG_OP <> 'INSERT' OR principal IS NULL OR NOT EXISTS (
            SELECT 1 FROM tokens_registertransfer transfer_record JOIN tokens_registertransferdecision decision ON decision.register_transfer_id = transfer_record.uuid
            WHERE transfer_record.uuid = NEW.source_transfer_id AND transfer_record.new_particulars AND transfer_record.status = 'submitted'
                AND transfer_record.to_member = NEW.member_id AND transfer_record.name = NEW.name AND transfer_record.residential_address = NEW.residential_address
                AND transfer_record.to_particulars IS NULL AND NEW.as_at = (clock_timestamp() AT TIME ZONE 'UTC')::date
                AND decision.kind = 'apply' AND decision.decided_by_id = principal
                AND current_setting('app.company_id', true) = transfer_record.company_id::text
                AND current_setting('app.company_operation', true) = 'register_transfer_apply'
                AND tokens_register_transfer_approved(transfer_record.uuid, clock_timestamp())
                AND tokens_register_appointment_current(decision.appointment_id, transfer_record.company_id, principal, 'apply', clock_timestamp()))
        THEN RAISE EXCEPTION 'Transfer particulars require the exact company application and original absence' USING ERRCODE = '23514'; END IF;
        RETURN NEW;
    END IF;
    IF NEW.source_grant_id IS NOT NULL THEN
        IF TG_OP <> 'INSERT' OR principal IS NULL OR NOT EXISTS (
            SELECT 1 FROM tokens_registergrant grant_record JOIN tokens_registergrantdecision decision ON decision.register_grant_id = grant_record.uuid
            WHERE grant_record.uuid = NEW.source_grant_id AND grant_record.new_member AND grant_record.status = 'submitted'
                AND grant_record.member = NEW.member_id AND grant_record.name = NEW.name AND grant_record.residential_address = NEW.residential_address
                AND NEW.as_at = (clock_timestamp() AT TIME ZONE 'UTC')::date AND decision.kind = 'apply' AND decision.decided_by_id = principal
                AND current_setting('app.company_id', true) = grant_record.company_id::text
                AND current_setting('app.company_operation', true) = 'register_grant_apply'
                AND tokens_register_grant_approved(grant_record.uuid, clock_timestamp())
                AND tokens_register_appointment_current(decision.appointment_id, grant_record.company_id, principal, 'apply', clock_timestamp()))
        THEN RAISE EXCEPTION 'Grant particulars require the exact company application' USING ERRCODE = '23514'; END IF;
        RETURN NEW;
    END IF;
    IF NEW.source_change_id IS NULL THEN
        SELECT * INTO source FROM tokens_registerimport WHERE uuid = NEW.source_import_id;
        IF principal IS NULL OR source.uuid IS NULL
            OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_import_apply'
            OR current_setting('app.company_id', true) IS DISTINCT FROM source.company_id::text
            OR source.status <> 'submitted' OR NEW.as_at IS DISTINCT FROM source.as_at
            OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(source.members) item
                WHERE item->>'member' = NEW.member_id::text AND item->>'name' = NEW.name
                    AND item->>'residential_address' = NEW.residential_address)
            OR NOT EXISTS (SELECT 1 FROM tokens_registerimportdecision decision
                WHERE decision.register_import_id = source.uuid AND decision.kind = 'apply'
                    AND decision.decided_by_id = principal)
        THEN
            RAISE EXCEPTION 'Imported particulars come only from the company''s application of that import'
                USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
    END IF;
    SELECT * INTO proposal FROM tokens_registerparticularschange WHERE uuid = NEW.source_change_id;
    IF principal IS NULL OR proposal.uuid IS NULL
        OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_particulars_apply'
        OR current_setting('app.company_id', true) IS DISTINCT FROM proposal.company_id::text
        OR proposal.status <> 'submitted'
        OR NEW.member_id IS DISTINCT FROM proposal.member_id OR NEW.name IS DISTINCT FROM proposal.name
        OR NEW.residential_address IS DISTINCT FROM proposal.residential_address
        OR NEW.as_at IS DISTINCT FROM proposal.as_at
        OR NOT EXISTS (SELECT 1 FROM tokens_registerparticularschangedecision decision
            WHERE decision.register_particulars_change_id = proposal.uuid AND decision.kind = 'apply'
                AND decision.decided_by_id = principal)
    THEN
        RAISE EXCEPTION 'Particulars from a change come only from the company''s application of that change'
            USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_particulars_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
    principal bigint;
    at_time timestamptz;
    previous jsonb;
    own users_userprofile;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    IF TG_OP <> 'INSERT' THEN
        RAISE EXCEPTION 'Retain particulars changes exactly as recorded' USING ERRCODE = '23514';
    END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    at_time := clock_timestamp();
    PERFORM 1 FROM companies_company WHERE uuid = NEW.company_id FOR UPDATE;
    previous := tokens_register_particulars_snapshot(NEW.member_id);
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL
        OR NEW.submitted_by_id IS DISTINCT FROM principal OR NEW.reviewed_by_id IS DISTINCT FROM principal
        OR current_setting('app.company_id', true) IS DISTINCT FROM NEW.company_id::text
        OR NEW.status <> 'applied' OR NEW.rejection_reason <> ''
        OR NOT EXISTS (SELECT 1 FROM tokens_registermember member WHERE member.uuid = NEW.member_id
            AND member.company_id = NEW.company_id)
        OR NEW.name !~ '[^[:space:]]' OR NEW.residential_address !~ '[^[:space:]]'
        OR NEW.as_at IS DISTINCT FROM (at_time AT TIME ZONE 'UTC')::date
        OR NEW.supporting_evidence_id IS NOT NULL OR NEW.evidence_fingerprint <> ''
        OR NEW.evidence_snapshot IS DISTINCT FROM '{}'::jsonb OR NEW.file <> ''
        OR (NEW.name IS NOT DISTINCT FROM previous->>'name'
            AND NEW.residential_address IS NOT DISTINCT FROM previous->>'residential_address')
    THEN
        RAISE EXCEPTION 'Particulars changes require exact current intent and new particulars'
            USING ERRCODE = '23514';
    END IF;
    IF NEW.member_association_id IS NULL THEN
        IF current_setting('app.company_operation', true) IS DISTINCT FROM 'register_particulars_edit'
            OR NOT tokens_register_appointment_current(NEW.preparing_appointment_id, NEW.company_id, principal,
                'prepare', at_time)
            OR NOT tokens_register_appointment_current(NEW.preparing_appointment_id, NEW.company_id, principal,
                'approve', at_time)
            OR NOT tokens_register_appointment_current(NEW.preparing_appointment_id, NEW.company_id, principal,
                'apply', at_time)
            OR EXISTS (SELECT 1 FROM tokens_memberassociation link WHERE link.company_id = NEW.company_id
                AND link.member = NEW.member_id AND link.current
                AND tokens_member_association_current(link.uuid, link.user_id))
        THEN
            RAISE EXCEPTION 'Particulars edits require exact current intent, company authority and an unlinked member'
                USING ERRCODE = '23514';
        END IF;
    ELSE
        SELECT * INTO own FROM users_userprofile WHERE user_id = principal;
        IF current_setting('app.company_operation', true) IS DISTINCT FROM 'member_particulars_profile'
            OR NEW.preparing_appointment_id IS NOT NULL OR NEW.reason <> '' OR previous IS NULL
            OR NOT EXISTS (SELECT 1 FROM tokens_memberassociation link WHERE link.uuid = NEW.member_association_id
                AND link.company_id = NEW.company_id AND link.member = NEW.member_id AND link.user_id = principal)
            OR NOT tokens_member_association_current(NEW.member_association_id, principal)
            OR (NEW.name IS DISTINCT FROM own.full_name AND NEW.name IS DISTINCT FROM previous->>'name')
            OR (NEW.residential_address IS DISTINCT FROM own.residential_address
                AND NEW.residential_address IS DISTINCT FROM previous->>'residential_address')
        THEN
            RAISE EXCEPTION 'A member changes only their own linked particulars, from their own profile'
                USING ERRCODE = '23514';
        END IF;
    END IF;
    NEW.previous_particulars := previous;
    NEW.reviewed_at := at_time;
    NEW.created_at := at_time;
    NEW.updated_at := at_time;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_register_particulars_edit()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
    IF NOT (CASE WHEN NEW.member_association_id IS NULL THEN
            tokens_register_appointment_current(NEW.preparing_appointment_id, NEW.company_id, NEW.reviewed_by_id,
                'prepare', clock_timestamp())
            AND tokens_register_appointment_current(NEW.preparing_appointment_id, NEW.company_id, NEW.reviewed_by_id,
                'approve', clock_timestamp())
            AND tokens_register_appointment_current(NEW.preparing_appointment_id, NEW.company_id, NEW.reviewed_by_id,
                'apply', clock_timestamp())
        ELSE tokens_member_association_current(NEW.member_association_id, NEW.reviewed_by_id) END)
        OR NOT EXISTS (SELECT 1 FROM tokens_registermemberparticulars held
            WHERE held.member_id = NEW.member_id AND held.source_change_id = NEW.uuid AND held.name = NEW.name
                AND held.residential_address = NEW.residential_address AND held.as_at = NEW.as_at)
    THEN
        RAISE EXCEPTION 'A particulars change must record its particulars under current authority at commit'
            USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_particulars_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    RAISE EXCEPTION 'Retain register particulars decisions exactly as recorded' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_position()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
        IF pg_trigger_depth() >= 2 AND companies_entry_disposal_register() IS NOT DISTINCT FROM OLD.register_id THEN
            RETURN OLD;
        END IF;
    END IF;
    IF pg_trigger_depth() < 2 THEN
        RAISE EXCEPTION 'Only register entries may change holdings' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_transfer()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE principal bigint;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Register transfers retain authority, instruments and history' USING ERRCODE = '23514'; END IF;
    PERFORM 1 FROM companies_company WHERE uuid = NEW.company_id FOR UPDATE;
    PERFORM 1 FROM tokens_sharetoken WHERE uuid = NEW.token_id AND company_id = NEW.company_id FOR UPDATE;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL OR NOT FOUND
        OR current_setting('app.company_id', true) IS DISTINCT FROM NEW.company_id::text THEN
        RAISE EXCEPTION 'A register transfer requires its exact current company command' USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'INSERT' THEN
        IF current_setting('app.company_operation', true) IS DISTINCT FROM 'register_transfer_prepare'
            OR NEW.submitted_by_id IS DISTINCT FROM principal OR NEW.status <> 'submitted'
            OR NEW.register_entry_id IS NOT NULL OR NEW.reviewed_by_id IS NOT NULL OR NEW.reviewed_at IS NOT NULL OR NEW.rejection_reason <> ''
            OR NOT tokens_register_appointment_current(NEW.preparing_appointment_id, NEW.company_id, principal, 'prepare', clock_timestamp())
            OR NEW.shares <= 0 OR NEW.shares <> trunc(NEW.shares) OR NEW.shares >= 2::numeric^256 OR NEW.from_member = NEW.to_member
            OR NEW.signed_on > NEW.lodged_on OR NEW.lodged_on > (clock_timestamp() AT TIME ZONE 'UTC')::date
            OR NEW.authority <> 'director_resolution' OR NEW.approving_director !~ '[^[:space:]]'
            OR NEW.name !~ '[^[:space:]]' OR NEW.from_name !~ '[^[:space:]]' OR NEW.residential_address !~ '[^[:space:]]'
            OR NEW.from_residential_address !~ '[^[:space:]]' OR length(NEW.residential_address) > 1000
            OR NEW.terms !~ '[^[:space:]]' OR NEW.authority_reference !~ '[^[:space:]]' OR NEW.reason !~ '[^[:space:]]'
            OR NEW.from_particulars IS NULL OR NEW.from_particulars->>'name' IS DISTINCT FROM NEW.from_name
            OR NEW.from_particulars->>'residential_address' IS DISTINCT FROM NEW.from_residential_address
            OR NEW.new_particulars IS DISTINCT FROM (NEW.to_particulars IS NULL) OR (NEW.new_member AND NOT NEW.new_particulars)
            OR (NOT NEW.new_particulars AND (NEW.to_particulars->>'name' IS DISTINCT FROM NEW.name OR NEW.to_particulars->>'residential_address' IS DISTINCT FROM NEW.residential_address))
            OR NOT tokens_register_transfer_ready(NEW, true)
            OR NOT tokens_register_transfer_evidence_matches(NEW.authority_evidence_id, NEW.company_id, principal, 'authority', NEW.evidence_fingerprint, NEW.evidence_snapshot, NEW.file, NEW.uuid)
            OR NOT tokens_register_transfer_evidence_matches(NEW.instrument_evidence_id, NEW.company_id, principal, 'supporting', NEW.instrument_fingerprint, NEW.instrument_snapshot, NEW.instrument_file, NEW.uuid)
        THEN RAISE EXCEPTION 'A direct transfer needs exact company identities, authority and signed instrument' USING ERRCODE = '23514'; END IF;
        RETURN NEW;
    END IF;
    IF OLD.status <> 'submitted' OR NEW.status NOT IN ('applied', 'rejected')
        OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_transfer_' || (CASE NEW.status WHEN 'applied' THEN 'apply' ELSE 'reject' END)
        OR (to_jsonb(NEW) - ARRAY['status', 'register_entry_id', 'reviewed_by_id', 'reviewed_at', 'rejection_reason', 'updated_at'])
            IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status', 'register_entry_id', 'reviewed_by_id', 'reviewed_at', 'rejection_reason', 'updated_at'])
        OR NEW.reviewed_by_id IS DISTINCT FROM principal OR NEW.reviewed_at IS NULL
        OR NOT EXISTS (SELECT 1 FROM tokens_registertransferdecision decision WHERE decision.register_transfer_id = NEW.uuid
            AND decision.decided_by_id = principal AND decision.decided_at = NEW.reviewed_at
            AND decision.kind = CASE NEW.status WHEN 'applied' THEN 'apply' ELSE 'reject' END
            AND tokens_register_appointment_current(decision.appointment_id, NEW.company_id, principal,
                CASE NEW.status WHEN 'applied' THEN 'apply' ELSE 'approve' END, clock_timestamp())
            AND (NEW.status = 'applied' OR decision.reason = NEW.rejection_reason))
        OR (NEW.status = 'applied' AND (NEW.rejection_reason <> '' OR NOT tokens_register_transfer_approved(NEW.uuid, clock_timestamp()) OR NOT EXISTS (
            SELECT 1 FROM tokens_registerentry entry JOIN tokens_shareregister register ON register.uuid = entry.register_id
            WHERE entry.uuid = NEW.register_entry_id AND register.token_id = NEW.token_id AND entry.operation_id = NEW.uuid
                AND entry.kind = 'transfer' AND entry.recorded_by_id = principal AND entry.created_at >= NEW.reviewed_at
                AND entry.effective_on = (to_jsonb(NEW)->>'company_event_on')::date AND entry.changes = tokens_register_transfer_changes(NEW))))
        OR (NEW.status = 'rejected' AND (NEW.register_entry_id IS NOT NULL OR NEW.rejection_reason !~ '[^[:space:]]'))
    THEN RAISE EXCEPTION 'Only its exact company decision may decide an immutable register transfer' USING ERRCODE = '23514'; END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_transfer_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE principal bigint; at_time timestamptz; proposal tokens_registertransfer;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'Register transfer decisions are append-only' USING ERRCODE = '23514'; END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint; at_time := clock_timestamp();
    SELECT * INTO proposal FROM tokens_registertransfer WHERE uuid = NEW.register_transfer_id;
    PERFORM 1 FROM companies_company WHERE uuid = proposal.company_id FOR UPDATE;
    PERFORM 1 FROM tokens_sharetoken WHERE uuid = proposal.token_id FOR UPDATE;
    PERFORM 1 FROM tokens_shareregister WHERE token_id = proposal.token_id FOR UPDATE;
    SELECT * INTO proposal FROM tokens_registertransfer WHERE uuid = NEW.register_transfer_id FOR UPDATE;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL OR proposal.uuid IS NULL
        OR NEW.decided_by_id IS DISTINCT FROM principal OR proposal.status <> 'submitted'
        OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_transfer_' || NEW.kind
        OR current_setting('app.company_id', true) IS DISTINCT FROM proposal.company_id::text
        OR NEW.kind NOT IN ('approve', 'apply', 'reject') OR (NEW.kind = 'reject') <> (NEW.reason ~ '[^[:space:]]')
        OR NEW.digest IS DISTINCT FROM tokens_register_transfer_decision_digest(proposal.uuid, NEW.kind, principal, NEW.appointment_id, NEW.reason)
        OR NOT tokens_register_appointment_current(NEW.appointment_id, proposal.company_id, principal, CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END, at_time)
        OR (NEW.kind = 'approve' AND tokens_register_transfer_approved(proposal.uuid, at_time))
        OR (NEW.kind = 'apply' AND NOT tokens_register_transfer_approved(proposal.uuid, at_time))
        OR (NEW.kind <> 'reject' AND NOT tokens_register_transfer_ready(proposal, true))
    THEN RAISE EXCEPTION 'Register transfer decisions need exact current company authority and effect' USING ERRCODE = '23514'; END IF;
    NEW.decided_at := at_time; NEW.created_at := at_time; NEW.updated_at := at_time;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_registered_class()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF NEW.company_id IS DISTINCT FROM OLD.company_id AND current_user NOT IN (__OPERATOR__, __MIGRATE__) THEN
        RAISE EXCEPTION 'Issuer changes require the bounded operator boundary' USING ERRCODE = '23514';
    END IF;
    IF NEW.company_id IS DISTINCT FROM OLD.company_id
        AND EXISTS (SELECT 1 FROM tokens_shareregister WHERE token_id = OLD.uuid) THEN
        RAISE EXCEPTION 'A registered share class cannot move to another company' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_share_register()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    IF TG_OP = 'INSERT' THEN
        PERFORM 1 FROM tokens_sharetoken WHERE uuid = NEW.token_id AND company_id = NEW.company_id FOR KEY SHARE;
        IF NOT FOUND OR NEW.sequence <> 0 OR NEW.issued_supply <> 0 OR NEW.head_hash <> repeat('0', 64) THEN
            RAISE EXCEPTION 'A register must start empty for its own company and share class' USING ERRCODE = '23514';
        END IF;
    ELSIF TG_OP = 'DELETE' OR pg_trigger_depth() < 2 THEN
        RAISE EXCEPTION 'Only register entries may advance the register' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_transfer_member()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE principal bigint;
BEGIN
    IF current_setting('app.company_operation', true) IS DISTINCT FROM 'register_transfer_apply' THEN RETURN NEW; END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    IF NOT EXISTS (SELECT 1 FROM tokens_registertransfer proposal JOIN tokens_registertransferdecision decision ON decision.register_transfer_id = proposal.uuid
        WHERE proposal.to_member = NEW.uuid AND proposal.new_member AND proposal.company_id = NEW.company_id AND proposal.status = 'submitted'
            AND decision.kind = 'apply' AND decision.decided_by_id = principal AND current_setting('app.company_id', true) = NEW.company_id::text
            AND tokens_register_transfer_ready(proposal, true) AND tokens_register_transfer_approved(proposal.uuid, clock_timestamp())
            AND tokens_register_appointment_current(decision.appointment_id, NEW.company_id, principal, 'apply', clock_timestamp()))
    THEN RAISE EXCEPTION 'A new transfer member needs its exact company application' USING ERRCODE = '23514'; END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_transfer_register_entry()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE proposal tokens_registertransfer; principal bigint; issuer uuid; token_uuid uuid;
BEGIN
    SELECT company_id, token_id INTO issuer, token_uuid FROM tokens_shareregister WHERE uuid = NEW.register_id;
    SELECT * INTO proposal FROM tokens_registertransfer WHERE uuid = NEW.operation_id;
    IF proposal.uuid IS NULL AND current_setting('app.company_operation', true) IS DISTINCT FROM 'register_transfer_apply'
        AND NOT (NEW.kind IN ('transfer', 'cessation') AND EXISTS (SELECT 1 FROM tokens_registerimport source
            WHERE source.token_id = token_uuid AND source.status = 'applied')) THEN RETURN NEW; END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL OR proposal.uuid IS NULL
        OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_transfer_apply'
        OR current_setting('app.company_id', true) IS DISTINCT FROM issuer::text OR proposal.company_id IS DISTINCT FROM issuer
        OR proposal.token_id IS DISTINCT FROM token_uuid OR proposal.status <> 'submitted' OR NEW.kind <> 'transfer' OR NEW.recorded_by_id IS DISTINCT FROM principal
        OR NEW.effective_on IS DISTINCT FROM (to_jsonb(proposal)->>'company_event_on')::date
        OR NEW.changes IS DISTINCT FROM tokens_register_transfer_changes(proposal)
        OR NOT tokens_register_transfer_ready(proposal, false) OR NOT tokens_register_transfer_approved(proposal.uuid, clock_timestamp())
        OR NOT EXISTS (SELECT 1 FROM tokens_registertransferdecision decision WHERE decision.register_transfer_id = proposal.uuid AND decision.kind = 'apply'
            AND decision.decided_by_id = principal AND tokens_register_appointment_current(decision.appointment_id, issuer, principal, 'apply', clock_timestamp()))
    THEN RAISE EXCEPTION 'A direct transfer entry needs its exact current company application' USING ERRCODE = '23514'; END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_project_register_entry()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    effect jsonb;
    delta numeric;
    total numeric := 0;
BEGIN
    FOR effect IN SELECT value FROM jsonb_array_elements(NEW.changes) LOOP
        delta := (effect->>'shares')::numeric;
        UPDATE tokens_registerposition SET shares = shares + delta,
            entered_on = CASE WHEN shares = 0 THEN tokens_register_transition_on(NEW) ELSE entered_on END,
            last_entry_id = NEW.uuid, updated_at = NEW.created_at
            WHERE register_id = NEW.register_id AND member_id = (effect->>'member')::uuid;
        IF NOT FOUND THEN
            INSERT INTO tokens_registerposition
                (uuid, created_at, updated_at, register_id, member_id, shares, entered_on, last_entry_id)
            VALUES (gen_random_uuid(), NEW.created_at, NEW.created_at, NEW.register_id,
                (effect->>'member')::uuid, delta, tokens_register_transition_on(NEW), NEW.uuid);
        END IF;
        total := total + delta;
    END LOOP;
    UPDATE tokens_shareregister SET sequence = NEW.sequence, head_hash = NEW.entry_hash,
        issued_supply = issued_supply + total, updated_at = NEW.created_at WHERE uuid = NEW.register_id;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_record_member_cessations()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE effect jsonb; held numeric; snapshot jsonb; issuer uuid; member_uuid uuid; at_time timestamptz;
BEGIN
    SELECT company_id INTO issuer FROM tokens_shareregister WHERE uuid = NEW.register_id;
    IF NOT EXISTS (SELECT 1 FROM tokens_shareregister register JOIN tokens_registerimport source ON source.token_id = register.token_id
        WHERE register.uuid = NEW.register_id AND source.status = 'applied') THEN RETURN NEW; END IF;
    at_time := clock_timestamp();
    FOR effect IN SELECT value FROM jsonb_array_elements(NEW.changes) LOOP
        member_uuid := (effect->>'member')::uuid;
        SELECT shares INTO held FROM tokens_registerposition WHERE register_id = NEW.register_id AND member_id = member_uuid;
        snapshot := tokens_register_particulars_snapshot(member_uuid);
        IF COALESCE(held, 0) = 0 AND (effect->>'shares')::numeric > 0 THEN
            UPDATE tokens_registermembercessation SET returned_entry_id = NEW.uuid, returned_on = (at_time AT TIME ZONE 'UTC')::date,
                returned_at = at_time, updated_at = at_time WHERE register_id = NEW.register_id AND member_id = member_uuid AND returned_entry_id IS NULL;
        END IF;
        IF held > 0 AND held + (effect->>'shares')::numeric = 0 AND snapshot IS NOT NULL THEN
            INSERT INTO tokens_registermembercessation(uuid, created_at, updated_at, company_id, register_id, member_id, entry_id,
                ceased_on, shares_at_cessation, name, residential_address, identity_source, particulars_snapshot)
            VALUES(gen_random_uuid(), at_time, at_time, issuer, NEW.register_id, member_uuid, NEW.uuid,
                (at_time AT TIME ZONE 'UTC')::date, held, snapshot->>'name', snapshot->>'residential_address', 'particulars', snapshot);
        END IF;
    END LOOP;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_appointment_current(appointment_uuid uuid, issuer uuid, actor bigint, capability text, at_time timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT EXISTS (SELECT 1 FROM companies_companyappointment appointment
        JOIN authentication_customuser person ON person.id = appointment.appointee_id
        JOIN users_userprofile profile ON profile.uuid = appointment.appointee_profile_id
            AND profile.user_id = person.id
        WHERE appointment.uuid = appointment_uuid AND appointment.company_id = issuer
            AND appointment.appointee_id = actor AND person.is_active AND person.is_email_verified
            AND (appointment.expires_at IS NULL OR appointment.expires_at > at_time)
            AND NOT EXISTS (SELECT 1 FROM companies_companyappointmentrevocation revocation
                WHERE revocation.appointment_id = appointment.uuid)
            AND (appointment.capabilities @> jsonb_build_array('admin')
                OR appointment.capabilities @> jsonb_build_array(capability)));
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_entry_hash(entry tokens_registerentry)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
    SELECT encode(sha256(convert_to(jsonb_build_array(
        'ledova-register-v1', entry.uuid, entry.register_id, entry.operation_id,
        entry.sequence, entry.kind, to_char(entry.effective_on, 'YYYY-MM-DD'),
        entry.changes, entry.corrects_id, entry.recorded_by_id, entry.previous_hash,
        to_char(entry.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
    )::text, 'UTF8')), 'hex');
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_entry_preimage(entry tokens_registerentry)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
    SELECT jsonb_build_array(
        'ledova-register-v1', entry.uuid, entry.register_id, entry.operation_id,
        entry.sequence, entry.kind, to_char(entry.effective_on, 'YYYY-MM-DD'),
        entry.changes, entry.corrects_id, entry.recorded_by_id, entry.previous_hash,
        to_char(entry.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
    )::text;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_evidence_snapshot(evidence tokens_registerevidence)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT jsonb_build_object('provided_by', 'company', 'evidence', evidence.uuid::text,
        'company', evidence.company_id::text, 'document_type', evidence.kind, 'name', evidence.original_filename,
        'file_size', evidence.file_size, 'mime_type', evidence.mime_type, 'sha256', evidence.sha256);
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_grant_approved(grant_uuid uuid, at_time timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT EXISTS (SELECT 1 FROM tokens_registergrantdecision decision
        JOIN tokens_registergrant proposal ON proposal.uuid = decision.register_grant_id
        WHERE proposal.uuid = grant_uuid AND decision.kind = 'approve'
            AND tokens_register_appointment_current(decision.appointment_id, proposal.company_id,
                decision.decided_by_id, 'approve', at_time));
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_grant_decision_digest(grant_uuid uuid, decision_kind text, actor bigint, appointment_uuid uuid, decision_reason text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT encode(sha256(convert_to(jsonb_build_object('version', '1', 'grant', (to_jsonb(proposal) - CASE WHEN to_jsonb(proposal)->>'company_event_on' IS NULL THEN 'company_event_on' ELSE '' END),
        'effective_on', CASE WHEN to_jsonb(proposal)->>'company_event_on' IS NULL THEN (clock_timestamp() AT TIME ZONE 'UTC')::date ELSE (to_jsonb(proposal)->>'company_event_on')::date END,
        'kind', decision_kind, 'actor', actor, 'appointment', appointment_uuid, 'reason', decision_reason,
        'register', to_jsonb(register),
        'token_status', 'draft', 'deployment', NULL, 'contract', NULL,
        'legacy_hash', NULL, 'deployed_at', NULL, 'chain', NULL,
        'particulars', (SELECT to_jsonb(held) FROM tokens_registermemberparticulars held
            WHERE held.member_id = proposal.member))::text, 'UTF8')), 'hex')
    FROM tokens_registergrant proposal JOIN tokens_sharetoken token ON token.uuid = proposal.token_id
        LEFT JOIN tokens_shareregister register ON register.token_id = token.uuid WHERE proposal.uuid = grant_uuid;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_grant_evidence_matches(evidence_uuid uuid, issuer uuid, actor bigint, evidence_kind text, fingerprint text, snapshot jsonb, retained_file text, grant_uuid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT EXISTS (SELECT 1 FROM tokens_registerevidence evidence WHERE evidence.uuid = evidence_uuid
        AND evidence.company_id = issuer AND evidence.uploaded_by_id = actor AND evidence.kind = evidence_kind
        AND fingerprint = evidence.sha256 AND snapshot = tokens_register_evidence_snapshot(evidence)
        AND retained_file ~ ('^companies/' || issuer || '/register-grants/' || grant_uuid || '/[0-9a-f-]{36}[.]bin$'));
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_grant_ready(proposal tokens_registergrant, before_effect boolean)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT EXISTS (SELECT 1 FROM tokens_sharetoken token JOIN tokens_shareregister register ON register.token_id = token.uuid
        WHERE token.uuid = proposal.token_id AND token.company_id = proposal.company_id AND register.sequence > 0
            AND register.issued_supply + proposal.shares < 2::numeric^256
            AND EXISTS (SELECT 1 FROM tokens_registerimport source WHERE source.token_id = token.uuid AND source.status = 'applied')
            AND tokens_register_company_date_ready(to_jsonb(proposal)))
        AND lower(btrim(regexp_replace(proposal.approving_director, '[[:space:]]+', ' ', 'g')))
            <> lower(btrim(regexp_replace(proposal.name, '[[:space:]]+', ' ', 'g')))
        AND CASE WHEN proposal.new_member AND before_effect THEN
            NOT EXISTS (SELECT 1 FROM tokens_registermember member WHERE member.uuid = proposal.member)
        ELSE EXISTS (SELECT 1 FROM tokens_registermember member JOIN tokens_registermemberparticulars held ON held.member_id = member.uuid
            WHERE member.uuid = proposal.member AND member.company_id = proposal.company_id
                AND held.name = proposal.name AND held.residential_address = proposal.residential_address
                AND (NOT proposal.new_member OR (held.source_grant_id = proposal.uuid
                    AND held.as_at = (clock_timestamp() AT TIME ZONE 'UTC')::date))) END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_import_approved(import_uuid uuid, at_time timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT EXISTS (SELECT 1 FROM tokens_registerimportdecision decision
        JOIN tokens_registerimport proposal ON proposal.uuid = decision.register_import_id
        WHERE decision.register_import_id = import_uuid AND decision.kind = 'approve'
            AND tokens_register_appointment_current(decision.appointment_id, proposal.company_id,
                decision.decided_by_id, 'approve', at_time));
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_import_decision_digest(import_uuid uuid, decision_kind text, actor bigint, appointment_uuid uuid, decision_reason text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT encode(sha256(convert_to(jsonb_build_object('version', '1', 'import', import_uuid::text,
        'kind', decision_kind, 'actor', actor, 'appointment', appointment_uuid::text, 'reason', decision_reason,
        'register', CASE WHEN decision_kind = 'apply' THEN (SELECT jsonb_build_object('sequence', register.sequence,
            'head', register.head_hash) FROM tokens_shareregister register
            JOIN tokens_registerimport proposal ON proposal.token_id = register.token_id
            WHERE proposal.uuid = import_uuid) END)::text, 'UTF8')), 'hex');
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_issue_ready(proposal tokens_registerinstruction)
 RETURNS boolean
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Wallets and the chain were removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_member_left_on(member_uuid uuid)
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT max(COALESCE(cessation.ceased_on, entry.effective_on)) FROM tokens_registerposition position
        JOIN tokens_registerentry entry ON entry.uuid = position.last_entry_id
        LEFT JOIN tokens_registermembercessation cessation ON cessation.entry_id = entry.uuid AND cessation.member_id = position.member_id
    WHERE position.member_id = member_uuid AND position.shares = 0;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_particulars_approved(change_uuid uuid, at_time timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT EXISTS (SELECT 1 FROM tokens_registerparticularschangedecision decision
        JOIN tokens_registerparticularschange proposal ON proposal.uuid = decision.register_particulars_change_id
        WHERE decision.register_particulars_change_id = change_uuid AND decision.kind = 'approve'
            AND tokens_register_appointment_current(decision.appointment_id, proposal.company_id,
                decision.decided_by_id, 'approve', at_time));
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_particulars_decision_digest(change_uuid uuid, decision_kind text, actor bigint, appointment_uuid uuid, decision_reason text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT encode(sha256(convert_to(jsonb_build_object('version', '1', 'change', change_uuid::text,
        'kind', decision_kind, 'actor', actor, 'appointment', appointment_uuid::text, 'reason', decision_reason,
        'particulars', CASE WHEN decision_kind = 'apply' THEN (SELECT jsonb_build_object('name', held.name,
            'residential_address', held.residential_address, 'as_at', held.as_at,
            'source_import', held.source_import_id, 'source_change', held.source_change_id)
            FROM tokens_registermemberparticulars held
            JOIN tokens_registerparticularschange proposal ON proposal.member_id = held.member_id
            WHERE proposal.uuid = change_uuid) END)::text, 'UTF8')), 'hex');
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_particulars_snapshot(member_uuid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT jsonb_build_object('uuid', held.uuid, 'name', held.name, 'residential_address', held.residential_address,
        'as_at', to_char(held.as_at, 'YYYY-MM-DD'), 'source_import', held.source_import_id,
        'source_change', held.source_change_id, 'source_grant', held.source_grant_id, 'source_transfer', held.source_transfer_id)
    FROM tokens_registermemberparticulars held WHERE held.member_id = member_uuid;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_transfer_approved(transfer_uuid uuid, at_time timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT EXISTS (SELECT 1 FROM tokens_registertransferdecision decision JOIN tokens_registertransfer proposal ON proposal.uuid = decision.register_transfer_id
        WHERE proposal.uuid = transfer_uuid AND decision.kind = 'approve'
            AND tokens_register_appointment_current(decision.appointment_id, proposal.company_id, decision.decided_by_id, 'approve', at_time));
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_transfer_changes(proposal tokens_registertransfer)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT jsonb_agg(jsonb_build_object('member', member::text, 'shares', shares::text) ORDER BY member::text)
    FROM (VALUES (proposal.from_member, -proposal.shares), (proposal.to_member, proposal.shares)) AS effects(member, shares);
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_transfer_decision_digest(transfer_uuid uuid, decision_kind text, actor bigint, appointment_uuid uuid, decision_reason text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT encode(sha256(convert_to(jsonb_build_object('version', '1', 'transfer', (to_jsonb(proposal) - CASE WHEN to_jsonb(proposal)->>'company_event_on' IS NULL THEN 'company_event_on' ELSE '' END),
        'kind', decision_kind, 'actor', actor, 'appointment', appointment_uuid, 'reason', decision_reason,
        'register', to_jsonb(register), 'token_status', 'draft',
        'is_transferable', token.is_transferable,
        'deployment', NULL, 'transaction', NULL, 'contract', NULL,
        'legacy_hash', NULL, 'deployed_at', NULL, 'chain', NULL,
        'from_particulars', tokens_register_particulars_snapshot(proposal.from_member),
        'to_particulars', tokens_register_particulars_snapshot(proposal.to_member),
        'effective_on', CASE WHEN to_jsonb(proposal)->>'company_event_on' IS NULL THEN (clock_timestamp() AT TIME ZONE 'UTC')::date ELSE (to_jsonb(proposal)->>'company_event_on')::date END)::text, 'UTF8')), 'hex')
    FROM tokens_registertransfer proposal JOIN tokens_sharetoken token ON token.uuid = proposal.token_id
        LEFT JOIN tokens_shareregister register ON register.token_id = token.uuid WHERE proposal.uuid = transfer_uuid;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_transfer_evidence_matches(evidence_uuid uuid, issuer uuid, actor bigint, evidence_kind text, fingerprint text, snapshot jsonb, retained_file text, transfer_uuid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT EXISTS (SELECT 1 FROM tokens_registerevidence evidence WHERE evidence.uuid = evidence_uuid AND evidence.company_id = issuer
        AND evidence.uploaded_by_id = actor AND evidence.kind = evidence_kind AND fingerprint = evidence.sha256
        AND snapshot = tokens_register_evidence_snapshot(evidence)
        AND retained_file ~ ('^companies/' || issuer || '/register-transfers/' || transfer_uuid || '/[0-9a-f-]{36}[.]bin$'));
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_transfer_ready(proposal tokens_registertransfer, before_effect boolean)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT EXISTS (SELECT 1 FROM tokens_sharetoken token JOIN tokens_shareregister register ON register.token_id = token.uuid
        WHERE token.uuid = proposal.token_id AND token.company_id = proposal.company_id AND token.is_transferable
            AND register.sequence > 0 AND EXISTS (SELECT 1 FROM tokens_registerimport source WHERE source.token_id = token.uuid AND source.status = 'applied')
            AND COALESCE((SELECT shares FROM tokens_registerposition WHERE register_id = register.uuid AND member_id = proposal.from_member), 0) >= proposal.shares
            AND COALESCE((SELECT shares FROM tokens_registerposition WHERE register_id = register.uuid AND member_id = proposal.to_member), 0) + proposal.shares < 2::numeric^256
            AND tokens_register_company_date_ready(to_jsonb(proposal)))
        AND EXISTS (SELECT 1 FROM tokens_registermember member WHERE member.uuid = proposal.from_member AND member.company_id = proposal.company_id)
        AND tokens_register_particulars_snapshot(proposal.from_member) IS NOT DISTINCT FROM proposal.from_particulars
        AND lower(btrim(regexp_replace(proposal.approving_director, '[[:space:]]+', ' ', 'g'))) NOT IN
            (lower(btrim(regexp_replace(proposal.from_name, '[[:space:]]+', ' ', 'g'))), lower(btrim(regexp_replace(proposal.name, '[[:space:]]+', ' ', 'g'))))
        AND CASE WHEN proposal.new_member AND before_effect THEN
            NOT EXISTS (SELECT 1 FROM tokens_registermember member WHERE member.uuid = proposal.to_member)
        ELSE EXISTS (SELECT 1 FROM tokens_registermember member WHERE member.uuid = proposal.to_member AND member.company_id = proposal.company_id) END
        AND CASE WHEN proposal.new_particulars AND NOT before_effect THEN
            EXISTS (SELECT 1 FROM tokens_registermemberparticulars held WHERE held.member_id = proposal.to_member
                AND held.source_transfer_id = proposal.uuid AND held.name = proposal.name AND held.residential_address = proposal.residential_address
                AND held.as_at = (clock_timestamp() AT TIME ZONE 'UTC')::date)
        ELSE tokens_register_particulars_snapshot(proposal.to_member) IS NOT DISTINCT FROM proposal.to_particulars END
        AND (NOT proposal.new_particulars OR NOT EXISTS (SELECT 1 FROM tokens_registerposition position WHERE position.member_id = proposal.to_member AND position.shares > 0));
$function$;

CREATE OR REPLACE FUNCTION public.tokens_trading_command()
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Trading was removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_trading_binding(command jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Trading was removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_trading_current(command jsonb, checked_at timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Trading was removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_lock_trading_admission(command jsonb)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Trading was removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_trading_action()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Trading was removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_trading_log()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Trading was removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_trading_order()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Trading was removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_trading_submission()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Trading was removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_trading_swap()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Trading was removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_trading_birth()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Trading was removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_trading_modification()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Trading was removed' USING ERRCODE = '23514';
END;
$function$;

CREATE TRIGGER tokens_register_correction_identity BEFORE INSERT OR DELETE OR UPDATE ON tokens_registercorrection FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_correction();

CREATE TRIGGER tokens_register_correction_decision_guard BEFORE INSERT OR DELETE OR UPDATE ON tokens_registercorrectiondecision FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_correction_decision();

CREATE TRIGGER tokens_register_entry_cessation AFTER INSERT ON tokens_registerentry FOR EACH ROW EXECUTE FUNCTION tokens_record_member_cessations();

CREATE TRIGGER tokens_register_entry_identity BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerentry FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_entry();

CREATE TRIGGER tokens_register_entry_projection AFTER INSERT ON tokens_registerentry FOR EACH ROW EXECUTE FUNCTION tokens_project_register_entry();

CREATE TRIGGER tokens_register_grant_entry BEFORE INSERT ON tokens_registerentry FOR EACH ROW EXECUTE FUNCTION tokens_guard_grant_register_entry();

CREATE TRIGGER tokens_register_transfer_entry BEFORE INSERT ON tokens_registerentry FOR EACH ROW EXECUTE FUNCTION tokens_guard_transfer_register_entry();

CREATE TRIGGER tokens_register_evidence_guard BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerevidence FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_evidence();

CREATE TRIGGER tokens_register_export_record BEFORE UPDATE ON tokens_registerexport FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_export();

CREATE TRIGGER tokens_register_grant_identity BEFORE INSERT OR DELETE OR UPDATE ON tokens_registergrant FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_grant();

CREATE CONSTRAINT TRIGGER tokens_register_grant_decision_effect AFTER INSERT ON tokens_registergrantdecision DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_register_grant_decision();

CREATE TRIGGER tokens_register_grant_decision_guard BEFORE INSERT OR DELETE OR UPDATE ON tokens_registergrantdecision FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_grant_decision();

CREATE TRIGGER tokens_register_import_identity BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerimport FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_import();

CREATE CONSTRAINT TRIGGER tokens_register_import_decision_effect AFTER INSERT ON tokens_registerimportdecision DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_register_import_decision();

CREATE TRIGGER tokens_register_import_decision_guard BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerimportdecision FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_import_decision();

CREATE TRIGGER tokens_register_grant_member BEFORE INSERT ON tokens_registermember FOR EACH ROW EXECUTE FUNCTION tokens_guard_grant_member();

CREATE TRIGGER tokens_register_member_identity BEFORE DELETE OR UPDATE ON tokens_registermember FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_member();

CREATE TRIGGER tokens_register_transfer_member BEFORE INSERT ON tokens_registermember FOR EACH ROW EXECUTE FUNCTION tokens_guard_transfer_member();

CREATE TRIGGER tokens_register_member_cessation_guard BEFORE INSERT OR DELETE OR UPDATE ON tokens_registermembercessation FOR EACH ROW EXECUTE FUNCTION tokens_guard_member_cessation();

CREATE TRIGGER tokens_register_member_particulars_source BEFORE INSERT OR DELETE OR UPDATE ON tokens_registermemberparticulars FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_member_particulars();

CREATE TRIGGER tokens_register_particulars_change_identity BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerparticularschange FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_particulars_change();

CREATE CONSTRAINT TRIGGER tokens_register_particulars_edit_commit AFTER INSERT ON tokens_registerparticularschange DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_register_particulars_edit();

CREATE TRIGGER tokens_register_particulars_decision_guard BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerparticularschangedecision FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_particulars_decision();

CREATE TRIGGER tokens_register_position_projection BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerposition FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_position();

CREATE TRIGGER tokens_register_transfer_identity BEFORE INSERT OR DELETE OR UPDATE ON tokens_registertransfer FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_transfer();

CREATE CONSTRAINT TRIGGER tokens_register_transfer_decision_effect AFTER INSERT ON tokens_registertransferdecision DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_register_transfer_decision();

CREATE TRIGGER tokens_register_transfer_decision_guard BEFORE INSERT OR DELETE OR UPDATE ON tokens_registertransferdecision FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_transfer_decision();

CREATE TRIGGER tokens_share_register_identity BEFORE INSERT OR DELETE OR UPDATE ON tokens_shareregister FOR EACH ROW EXECUTE FUNCTION tokens_guard_share_register();

CREATE TRIGGER tokens_registered_class_company BEFORE UPDATE OF company_id ON tokens_sharetoken FOR EACH ROW EXECUTE FUNCTION tokens_guard_registered_class();

