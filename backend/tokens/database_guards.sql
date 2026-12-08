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

CREATE UNIQUE INDEX tokens_registermemberwallet_company_address_ci ON public.tokens_registermemberwallet USING btree (company_id, lower((address)::text));

CREATE OR REPLACE FUNCTION public.protect_capital_execution()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    request tokens_capitalincreaserequest%ROWTYPE;
    token tokens_sharetoken%ROWTYPE;
    operation blockchain_outgoingoperation%ROWTYPE;
    attempt blockchain_signedattempt%ROWTYPE;
    projected blockchain_blockchaintransaction%ROWTYPE;
    previous blockchain_blockchaintransaction%ROWTYPE;
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Admitted capital execution history cannot be deleted';
    END IF;
    SELECT * INTO request FROM tokens_capitalincreaserequest WHERE uuid = NEW.request_id;
    IF NOT FOUND OR request.dispatch_id IS DISTINCT FROM NEW.uuid
        OR request.token_id IS DISTINCT FROM NEW.token_id OR request.company_id IS DISTINCT FROM NEW.company_id THEN
        RAISE EXCEPTION 'Capital execution must retain its original request identity';
    END IF;
    IF TG_OP = 'INSERT' THEN
        IF request.status <> 'approved' OR NEW.operation_id IS NOT NULL OR NEW.transaction_id IS NOT NULL
            OR NEW.retry_of IS NOT NULL OR NEW.attribution_evidence IS NOT NULL OR NEW.projected_at IS NOT NULL THEN
            RAISE EXCEPTION 'Capital admission requires an approved request without an execution outcome';
        END IF;
        SELECT * INTO token FROM tokens_sharetoken WHERE uuid = NEW.token_id;
        IF NOT FOUND OR token.company_id IS DISTINCT FROM NEW.company_id
            OR NEW.intent->>'to' IS DISTINCT FROM lower(token.contract_address)
            OR NEW.intent->>'token_chain' IS DISTINCT FROM token.chain
            OR NEW.intent->>'prior_authorized_total' IS DISTINCT FROM token.total_supply::numeric::text THEN
            RAISE EXCEPTION 'Capital admission must capture the current token identity and cap';
        END IF;
    END IF;
    IF jsonb_typeof(NEW.intent) IS DISTINCT FROM 'object'
        OR NOT (NEW.intent ?& ARRAY['chain_id', 'sender', 'to', 'value', 'data', 'token_chain',
                                   'prior_authorized_total', 'new_authorized_total', 'additional_shares'])
        OR NEW.intent->>'value' IS DISTINCT FROM '0'
        OR NEW.intent->>'new_authorized_total' IS DISTINCT FROM request.new_authorized_total::text
        OR NEW.intent->>'additional_shares' IS DISTINCT FROM request.additional_shares::text THEN
        RAISE EXCEPTION 'Capital admission requires immutable approved cap terms';
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF ROW(NEW.uuid, NEW.created_at, NEW.request_id, NEW.token_id, NEW.company_id, NEW.executed_by_id, NEW.intent)
            IS DISTINCT FROM
            ROW(OLD.uuid, OLD.created_at, OLD.request_id, OLD.token_id, OLD.company_id, OLD.executed_by_id, OLD.intent) THEN
            RAISE EXCEPTION 'Capital execution intent and authority are immutable';
        END IF;
        IF OLD.operation_id IS NOT NULL AND NEW.operation_id IS DISTINCT FROM OLD.operation_id THEN
            RAISE EXCEPTION 'Capital execution retains its original outgoing operation';
        END IF;
        IF OLD.attribution_evidence IS NOT NULL
            AND NEW.attribution_evidence IS DISTINCT FROM OLD.attribution_evidence THEN
            RAISE EXCEPTION 'Capital attribution evidence cannot be cleared or replaced';
        END IF;
        IF OLD.transaction_id IS NOT NULL AND NEW.transaction_id IS DISTINCT FROM OLD.transaction_id THEN
            SELECT * INTO previous FROM blockchain_blockchaintransaction WHERE uuid = OLD.transaction_id;
            IF NEW.transaction_id IS NULL OR previous.status IS DISTINCT FROM 'reverted' THEN
                RAISE EXCEPTION 'An unresolved capital transaction cannot be replaced';
            END IF;
        END IF;
    END IF;
    IF NEW.attribution_evidence IS NOT NULL AND (
        jsonb_typeof(NEW.attribution_evidence) IS DISTINCT FROM 'object'
        OR NOT (NEW.attribution_evidence ?& ARRAY['reason', 'source', 'expected', 'observed', 'observed_at'])
        OR NEW.projected_at IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'A capital attribution hold requires retained structured evidence';
    END IF;
    IF NEW.operation_id IS NOT NULL THEN
        SELECT * INTO operation FROM blockchain_outgoingoperation WHERE uuid = NEW.operation_id;
        IF NOT FOUND OR operation.operation_key <> 'capital-increase:' || NEW.request_id::text || ':' || NEW.uuid::text
            OR operation.intent IS DISTINCT FROM jsonb_build_object(
                'chain_id', NEW.intent->'chain_id', 'sender', NEW.intent->'sender', 'to', NEW.intent->'to',
                'value', NEW.intent->'value', 'data', NEW.intent->'data'
            ) THEN
            RAISE EXCEPTION 'Capital execution must reference its own immutable operation';
        END IF;
        IF NEW.transaction_id IS NOT NULL THEN
            SELECT * INTO projected FROM blockchain_blockchaintransaction WHERE uuid = NEW.transaction_id;
            IF NOT FOUND OR projected.related_model IS DISTINCT FROM 'tokens.CapitalIncreaseRequest'
                OR projected.related_uuid IS DISTINCT FROM NEW.request_id
                OR projected.function_name IS DISTINCT FROM 'setAuthorizedShares'
                OR lower(projected.from_address) IS DISTINCT FROM NEW.intent->>'sender'
                OR lower(projected.to_address) IS DISTINCT FROM NEW.intent->>'to'
                OR projected.function_args->>'newAuthorizedShares' IS DISTINCT FROM NEW.intent->>'new_authorized_total'
            THEN
                RAISE EXCEPTION 'Capital projection must identify its original request and approved terms';
            END IF;
            IF operation.current_attempt_id IS NOT NULL THEN
                SELECT * INTO attempt FROM blockchain_signedattempt WHERE uuid = operation.current_attempt_id;
                IF projected.tx_hash IS DISTINCT FROM attempt.tx_hash THEN
                    RAISE EXCEPTION 'Capital projection must identify the original signed attempt';
                END IF;
            ELSIF projected.status IS DISTINCT FROM 'reverted' THEN
                RAISE EXCEPTION 'Only a retained revert can precede an unsigned capital retry';
            END IF;
        END IF;
        IF NEW.projected_at IS NOT NULL AND (
            operation.status NOT IN ('confirmed', 'failed', 'reverted')
            OR NEW.retry_of IS NOT DISTINCT FROM operation.claim_id
            OR (operation.status = 'confirmed' AND projected.status IS DISTINCT FROM 'confirmed')
            OR (operation.status = 'reverted' AND projected.status IS DISTINCT FROM 'reverted')
        ) THEN
            RAISE EXCEPTION 'Capital projection requires an attributable terminal operation without a pending retry';
        END IF;
    ELSIF NEW.transaction_id IS NOT NULL OR NEW.retry_of IS NOT NULL OR (
        NEW.projected_at IS NOT NULL AND (
            (NEW.intent->>'new_authorized_total')::numeric > (NEW.intent->>'prior_authorized_total')::numeric
            OR NEW.attribution_evidence IS NOT NULL
        )
    ) THEN
        RAISE EXCEPTION 'Capital execution outcomes require their original operation';
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF NEW.retry_of IS DISTINCT FROM OLD.retry_of AND (
            NEW.retry_of IS DISTINCT FROM operation.claim_id OR operation.status NOT IN ('failed', 'reverted')
            OR OLD.projected_at IS NULL OR NEW.projected_at IS NOT NULL OR request.status <> 'failed'
            OR NEW.attribution_evidence IS NOT NULL
        ) THEN
            RAISE EXCEPTION 'A capital retry must authorize the exact projected failed claim';
        END IF;
        IF OLD.projected_at IS NOT NULL AND NEW.projected_at IS DISTINCT FROM OLD.projected_at AND (
            NEW.projected_at IS NOT NULL OR NEW.retry_of IS NOT DISTINCT FROM OLD.retry_of
        ) THEN
            RAISE EXCEPTION 'A capital projection can reopen only with explicit retry admission';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.protect_capital_request()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    execution tokens_capitalincreaseexecution%ROWTYPE;
    operation blockchain_outgoingoperation%ROWTYPE;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.status <> 'draft' THEN
            RAISE EXCEPTION 'Only draft capital requests can be deleted';
        END IF;
        RETURN OLD;
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF ROW(NEW.uuid, NEW.created_at, NEW.dispatch_id, NEW.token_id, NEW.company_id)
            IS DISTINCT FROM ROW(OLD.uuid, OLD.created_at, OLD.dispatch_id, OLD.token_id, OLD.company_id) THEN
            RAISE EXCEPTION 'Capital request identity cannot be changed or backfilled';
        END IF;
        IF OLD.status <> 'draft' AND ROW(NEW.additional_shares, NEW.new_authorized_total, NEW.purpose,
            NEW.board_resolution_reference, NEW.shareholder_approval_reference)
            IS DISTINCT FROM ROW(OLD.additional_shares, OLD.new_authorized_total, OLD.purpose,
            OLD.board_resolution_reference, OLD.shareholder_approval_reference) THEN
            RAISE EXCEPTION 'Only draft capital request terms can be edited';
        END IF;
        IF NEW.status = 'draft' AND OLD.status <> 'draft' THEN
            RAISE EXCEPTION 'Submitted capital requests cannot return to draft';
        END IF;
    END IF;
    IF NEW.dispatch_id IS NULL THEN
        RETURN NEW;
    END IF;
    IF TG_OP = 'INSERT' AND NEW.status NOT IN ('executing', 'executed', 'failed') THEN
        RETURN NEW;
    END IF;
    IF TG_OP = 'UPDATE' AND OLD.status NOT IN ('executing', 'executed', 'failed', 'superseded')
        AND NEW.status NOT IN ('executing', 'executed', 'failed', 'superseded') THEN
        RETURN NEW;
    END IF;
    SELECT * INTO execution FROM tokens_capitalincreaseexecution WHERE request_id = NEW.uuid;
    IF NOT FOUND THEN
        IF NEW.status IN ('executing', 'executed', 'failed') THEN
            RAISE EXCEPTION 'New capital execution requires its admitted private record';
        END IF;
        RETURN NEW;
    END IF;
    IF NEW.dispatch_id IS DISTINCT FROM execution.uuid THEN
        RAISE EXCEPTION 'A capital request retains its original execution identity';
    END IF;
    IF execution.projected_at IS NULL THEN
        IF NEW.status <> 'executing' OR NEW.executed_at IS NOT NULL THEN
            RAISE EXCEPTION 'Unresolved capital execution must retain its in-flight slot';
        END IF;
    ELSE
        SELECT * INTO operation FROM blockchain_outgoingoperation WHERE uuid = execution.operation_id;
        IF execution.operation_id IS NULL THEN
            IF NEW.status <> 'superseded' OR NEW.executed_at IS NOT NULL THEN
                RAISE EXCEPTION 'Unsigned capital retirement must retain its superseded outcome';
            END IF;
        ELSIF operation.status = 'confirmed' THEN
            IF NEW.status <> 'executed' OR NEW.executed_at IS NULL THEN
                RAISE EXCEPTION 'Confirmed capital execution retains its completed outcome';
            END IF;
        ELSIF operation.status IN ('failed', 'reverted') THEN
            IF NEW.status NOT IN ('failed', 'superseded') OR NEW.executed_at IS NOT NULL THEN
                RAISE EXCEPTION 'Failed capital execution requires explicit retry admission';
            END IF;
        ELSE
            RAISE EXCEPTION 'Capital execution cannot release unresolved signed work';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.protect_capital_token()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF ROW(NEW.uuid, NEW.company_id, NEW.contract_address, NEW.chain, NEW.total_supply, NEW.decimals)
        IS DISTINCT FROM ROW(OLD.uuid, OLD.company_id, OLD.contract_address, OLD.chain, OLD.total_supply, OLD.decimals)
        AND EXISTS (
            SELECT 1 FROM tokens_capitalincreaserequest
            WHERE token_id = OLD.uuid AND dispatch_id IS NOT NULL AND status = 'executing'
        ) THEN
        RAISE EXCEPTION 'A token retains its identity and cap while capital execution is unresolved';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.protect_issuance_execution()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    request tokens_shareissuancerequest%ROWTYPE;
    token tokens_sharetoken%ROWTYPE;
    issuance tokens_shareissuance%ROWTYPE;
    operation blockchain_outgoingoperation%ROWTYPE;
    attempt blockchain_signedattempt%ROWTYPE;
    projected blockchain_blockchaintransaction%ROWTYPE;
    previous blockchain_blockchaintransaction%ROWTYPE;
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Admitted issuance history cannot be deleted';
    END IF;
    IF (TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND OLD.status = 'failed' AND NEW.status = 'queued'))
        AND EXISTS (SELECT 1 FROM tokens_registerimport i
        JOIN tokens_shareregister r ON r.token_id = i.token_id
        JOIN tokens_registerentry e ON e.register_id = r.uuid AND e.operation_id = i.uuid AND e.kind = 'opening'
        WHERE i.status = 'applied' AND i.token_id = NEW.token_id) THEN
        RAISE EXCEPTION 'Imported registers require attributed issuance execution' USING ERRCODE = '23514';
    END IF;
    SELECT * INTO request FROM tokens_shareissuancerequest WHERE uuid = NEW.request_id;
    IF NOT FOUND OR request.dispatch_id IS DISTINCT FROM NEW.uuid
        OR request.token_id IS DISTINCT FROM NEW.token_id OR request.company_id IS DISTINCT FROM NEW.company_id THEN
        RAISE EXCEPTION 'Issuance execution must retain its original request identity';
    END IF;
    IF jsonb_typeof(NEW.intent) IS DISTINCT FROM 'object'
        OR NOT (NEW.intent ?& ARRAY['chain_id', 'sender', 'to', 'value', 'data', 'token_chain', 'recipient', 'amount'])
        OR NEW.intent->>'value' IS DISTINCT FROM '0'
        OR NEW.intent->>'amount' IS DISTINCT FROM request.amount::text
        OR NEW.intent->>'recipient' IS DISTINCT FROM lower(request.recipient_address)
        OR NEW.status NOT IN ('queued', 'executing', 'executed', 'failed') THEN
        RAISE EXCEPTION 'Issuance admission requires immutable approved mint terms';
    END IF;
    IF NEW.authority <> 'tokens.change_shareissuancerequest' AND NOT (NEW.authority = 'company' AND NEW.source_instruction_id IS NOT NULL) THEN
        RAISE EXCEPTION 'Issuance requires its original operator authority';
    END IF;
    IF TG_OP = 'INSERT' THEN
        IF request.status <> 'approved' OR NEW.status <> 'queued' OR NEW.issuance_id IS NOT NULL
            OR NEW.operation_id IS NOT NULL OR NEW.transaction_id IS NOT NULL OR NEW.retry_of IS NOT NULL THEN
            RAISE EXCEPTION 'Issuance admission requires an approved request without an execution outcome';
        END IF;
        SELECT * INTO token FROM tokens_sharetoken WHERE uuid = NEW.token_id;
        IF NOT FOUND OR token.company_id IS DISTINCT FROM NEW.company_id
            OR NEW.intent->>'to' IS DISTINCT FROM lower(token.contract_address)
            OR NEW.intent->>'token_chain' IS DISTINCT FROM token.chain OR token.decimals <> 0 THEN
            RAISE EXCEPTION 'Issuance admission must capture the current token identity';
        END IF;
    ELSE
        IF ROW(NEW.uuid, NEW.created_at, NEW.request_id, NEW.token_id, NEW.company_id,
               NEW.executed_by_id, NEW.authority, NEW.intent)
            IS DISTINCT FROM
            ROW(OLD.uuid, OLD.created_at, OLD.request_id, OLD.token_id, OLD.company_id,
                OLD.executed_by_id, OLD.authority, OLD.intent) THEN
            RAISE EXCEPTION 'Issuance execution intent and authority are immutable';
        END IF;
        IF (OLD.operation_id IS NOT NULL AND NEW.operation_id IS DISTINCT FROM OLD.operation_id)
            OR (OLD.issuance_id IS NOT NULL AND NEW.issuance_id IS DISTINCT FROM OLD.issuance_id) THEN
            RAISE EXCEPTION 'Issuance execution retains its original operation and public issuance';
        END IF;
        IF OLD.transaction_id IS NOT NULL AND NEW.transaction_id IS DISTINCT FROM OLD.transaction_id THEN
            SELECT * INTO previous FROM blockchain_blockchaintransaction WHERE uuid = OLD.transaction_id;
            IF NEW.transaction_id IS NULL OR previous.status IS DISTINCT FROM 'reverted' THEN
                RAISE EXCEPTION 'An unresolved issuance transaction cannot be replaced';
            END IF;
        END IF;
        IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
            (OLD.status = 'queued' AND NEW.status = 'executing')
            OR (OLD.status = 'executing' AND NEW.status IN ('executed', 'failed'))
            OR (OLD.status = 'failed' AND NEW.status = 'queued')
        ) THEN
            RAISE EXCEPTION 'Issuance execution cannot reopen a completed outcome';
        END IF;
    END IF;
    IF NEW.issuance_id IS NOT NULL THEN
        SELECT * INTO issuance FROM tokens_shareissuance WHERE uuid = NEW.issuance_id;
        IF NOT FOUND OR issuance.idempotency_key IS DISTINCT FROM 'issuance-request:' || NEW.request_id::text
            OR issuance.token_id IS DISTINCT FROM NEW.token_id OR issuance.mint_journal IS NOT NULL
            OR lower(issuance.recipient_address) IS DISTINCT FROM NEW.intent->>'recipient'
            OR issuance.amount IS DISTINCT FROM NEW.intent->>'amount' THEN
            RAISE EXCEPTION 'Issuance execution must retain its original public mint identity';
        END IF;
    ELSIF NEW.status IN ('executing', 'executed', 'failed') OR NEW.operation_id IS NOT NULL THEN
        RAISE EXCEPTION 'Claimed issuance must retain its public mint identity';
    END IF;
    IF NEW.operation_id IS NOT NULL THEN
        SELECT * INTO operation FROM blockchain_outgoingoperation WHERE uuid = NEW.operation_id;
        IF NOT FOUND OR operation.operation_key <> 'share-issuance:' || NEW.request_id::text || ':' || NEW.uuid::text
            OR operation.intent IS DISTINCT FROM jsonb_build_object(
                'chain_id', NEW.intent->'chain_id', 'sender', NEW.intent->'sender', 'to', NEW.intent->'to',
                'value', NEW.intent->'value', 'data', NEW.intent->'data'
            ) THEN
            RAISE EXCEPTION 'Issuance execution must reference its own immutable operation';
        END IF;
        IF NEW.transaction_id IS NOT NULL THEN
            SELECT * INTO projected FROM blockchain_blockchaintransaction WHERE uuid = NEW.transaction_id;
            IF NOT FOUND OR projected.related_model IS DISTINCT FROM 'tokens.ShareIssuanceRequest'
                OR projected.related_uuid IS DISTINCT FROM NEW.request_id OR projected.function_name <> 'mint'
                OR lower(projected.from_address) IS DISTINCT FROM NEW.intent->>'sender'
                OR lower(projected.to_address) IS DISTINCT FROM NEW.intent->>'to'
                OR projected.function_args IS DISTINCT FROM jsonb_build_object(
                    'recipient', NEW.intent->'recipient', 'amount', NEW.intent->'amount'
                ) THEN
                RAISE EXCEPTION 'Issuance transaction must identify its original request and approved mint';
            END IF;
            IF operation.current_attempt_id IS NOT NULL THEN
                SELECT * INTO attempt FROM blockchain_signedattempt WHERE uuid = operation.current_attempt_id;
                IF projected.tx_hash IS DISTINCT FROM attempt.tx_hash THEN
                    RAISE EXCEPTION 'Issuance transaction must identify the original signed attempt';
                END IF;
            ELSIF projected.status IS DISTINCT FROM 'reverted' THEN
                RAISE EXCEPTION 'Only a retained revert can precede an unsigned issuance retry';
            END IF;
        END IF;
        IF NEW.status = 'executed' AND (
            operation.status <> 'confirmed' OR projected.status IS DISTINCT FROM 'confirmed'
            OR NEW.retry_of IS NOT DISTINCT FROM operation.claim_id
        ) THEN
            RAISE EXCEPTION 'Completed issuance requires its original confirmed transaction';
        END IF;
        IF NEW.status IN ('failed', 'queued') AND (
            operation.status NOT IN ('failed', 'reverted')
            OR (operation.status = 'reverted' AND projected.status IS DISTINCT FROM 'reverted')
            OR (NEW.status = 'failed' AND NEW.retry_of IS NOT DISTINCT FROM operation.claim_id)
        ) THEN
            RAISE EXCEPTION 'Unsigned or reverted issuance outcomes must precede release or retry';
        END IF;
    ELSIF NEW.transaction_id IS NOT NULL OR NEW.retry_of IS NOT NULL OR NEW.status IN ('executed', 'failed') THEN
        RAISE EXCEPTION 'Issuance outcomes require their original operation';
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF NEW.retry_of IS DISTINCT FROM OLD.retry_of AND (
            NEW.retry_of IS DISTINCT FROM operation.claim_id OR operation.status NOT IN ('failed', 'reverted')
            OR OLD.status <> 'failed' OR NEW.status <> 'queued' OR request.status <> 'failed'
        ) THEN
            RAISE EXCEPTION 'An issuance retry must authorize the exact projected failed claim';
        END IF;
        IF OLD.status = 'failed' AND NEW.status = 'queued' AND NEW.retry_of IS NOT DISTINCT FROM OLD.retry_of THEN
            RAISE EXCEPTION 'A failed issuance requires explicit retry admission';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.protect_issuance_projection()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    request tokens_shareissuancerequest%ROWTYPE;
    execution tokens_shareissuanceexecution%ROWTYPE;
    projected blockchain_blockchaintransaction%ROWTYPE;
BEGIN
    IF TG_OP = 'UPDATE' AND to_jsonb(NEW) - 'initiated_by_id' - 'updated_at'
        IS NOT DISTINCT FROM to_jsonb(OLD) - 'initiated_by_id' - 'updated_at' THEN
        RETURN NEW;
    END IF;
    SELECT * INTO request FROM tokens_shareissuancerequest
        WHERE 'issuance-request:' || uuid::text = CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN OLD.idempotency_key
            ELSE NEW.idempotency_key END;
    IF NOT FOUND OR request.dispatch_id IS NULL THEN
        IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
        RETURN NEW;
    END IF;
    SELECT * INTO execution FROM tokens_shareissuanceexecution WHERE request_id = request.uuid;
    IF NOT FOUND OR TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'New issuance must retain its admitted execution and public record';
    END IF;
    IF TG_OP = 'UPDATE' AND ROW(NEW.uuid, NEW.created_at, NEW.token_id, NEW.recipient_address,
        NEW.recipient_name, NEW.recipient_residential_address, NEW.identity_stamped_at,
        NEW.amount, NEW.issuance_type, NEW.reason, NEW.idempotency_key, NEW.mint_journal)
        IS DISTINCT FROM ROW(OLD.uuid, OLD.created_at, OLD.token_id, OLD.recipient_address,
        OLD.recipient_name, OLD.recipient_residential_address, OLD.identity_stamped_at,
        OLD.amount, OLD.issuance_type, OLD.reason, OLD.idempotency_key, OLD.mint_journal) THEN
        RAISE EXCEPTION 'Admitted issuance terms and stamped holder identity are immutable';
    END IF;
    IF NEW.token_id IS DISTINCT FROM execution.token_id OR NEW.amount IS DISTINCT FROM execution.intent->>'amount'
        OR lower(NEW.recipient_address) IS DISTINCT FROM execution.intent->>'recipient'
        OR NEW.mint_journal IS NOT NULL OR NEW.transaction_id IS DISTINCT FROM execution.transaction_id THEN
        RAISE EXCEPTION 'Issuance projection must identify its original admitted mint';
    END IF;
    IF NEW.transaction_id IS NOT NULL THEN
        SELECT * INTO projected FROM blockchain_blockchaintransaction WHERE uuid = NEW.transaction_id;
        IF NEW.tx_hash IS DISTINCT FROM projected.tx_hash THEN
            RAISE EXCEPTION 'Issuance retains its original transaction hash';
        END IF;
    ELSIF NEW.tx_hash IS NOT NULL THEN
        RAISE EXCEPTION 'A new issuance hash requires its original transaction association';
    END IF;
    IF NEW.status = 'completed' AND execution.status <> 'executed' THEN
        RAISE EXCEPTION 'Issuance completion requires its confirmed execution';
    END IF;
    IF TG_OP = 'UPDATE' AND OLD.status = 'completed' AND (
        NEW.status <> 'completed' OR ROW(NEW.completed_at, NEW.block_number, NEW.gas_used)
        IS DISTINCT FROM ROW(OLD.completed_at, OLD.block_number, OLD.gas_used)
    ) THEN
        RAISE EXCEPTION 'Completed issuance retains its original outcome';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.protect_issuance_request()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    execution tokens_shareissuanceexecution%ROWTYPE;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.status NOT IN ('draft', 'submitted') THEN
            RAISE EXCEPTION 'Only unreviewed issuance requests can be deleted';
        END IF;
        RETURN OLD;
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF ROW(NEW.uuid, NEW.created_at, NEW.dispatch_id, NEW.token_id, NEW.company_id)
            IS DISTINCT FROM ROW(OLD.uuid, OLD.created_at, OLD.dispatch_id, OLD.token_id, OLD.company_id) THEN
            RAISE EXCEPTION 'Issuance request identity cannot be changed or backfilled';
        END IF;
        IF OLD.status NOT IN ('draft', 'submitted') AND ROW(NEW.amount, NEW.recipient_address,
            NEW.recipient_name, NEW.issuance_type, NEW.reason)
            IS DISTINCT FROM ROW(OLD.amount, OLD.recipient_address, OLD.recipient_name, OLD.issuance_type, OLD.reason) THEN
            RAISE EXCEPTION 'Reviewed issuance terms cannot be edited';
        END IF;
        IF OLD.status NOT IN ('draft', 'submitted') AND NEW.status IN ('draft', 'submitted', 'under_review')
            AND NEW.status IS DISTINCT FROM OLD.status THEN
            RAISE EXCEPTION 'Reviewed issuance requests cannot return to review';
        END IF;
        IF OLD.status = 'rejected' AND NEW.status <> 'rejected' THEN
            RAISE EXCEPTION 'Rejected issuance requests cannot be reopened';
        END IF;
    END IF;
    IF NEW.dispatch_id IS NULL THEN
        RETURN NEW;
    END IF;
    IF NEW.status <> 'executed' AND (NEW.executed_at IS NOT NULL OR NEW.executed_issuance_id IS NOT NULL) THEN
        RAISE EXCEPTION 'Unexecuted issuance cannot claim a completed projection';
    END IF;
    IF TG_OP = 'INSERT' AND NEW.status NOT IN ('executing', 'executed', 'failed') THEN
        RETURN NEW;
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.status = OLD.status
        AND NEW.status NOT IN ('executing', 'executed', 'failed') THEN
        RETURN NEW;
    END IF;
    IF TG_OP = 'UPDATE' AND OLD.status IN ('draft', 'submitted', 'under_review')
        AND NEW.status IN ('submitted', 'under_review', 'approved', 'rejected') THEN
        RETURN NEW;
    END IF;
    SELECT * INTO execution FROM tokens_shareissuanceexecution WHERE request_id = NEW.uuid;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'New issuance execution requires its admitted private record';
    END IF;
    IF NEW.status IS DISTINCT FROM (CASE execution.status
        WHEN 'queued' THEN 'approved' WHEN 'executing' THEN 'executing' WHEN 'executed' THEN 'executed'
        WHEN 'failed' THEN 'failed' END) THEN
        RAISE EXCEPTION 'Issuance request state must follow its original admitted execution';
    END IF;
    IF execution.status = 'executed' THEN
        IF NEW.executed_at IS NULL OR NEW.executed_issuance_id IS DISTINCT FROM execution.issuance_id THEN
            RAISE EXCEPTION 'Executed issuance retains its original public projection';
        END IF;
    ELSIF NEW.executed_at IS NOT NULL OR NEW.executed_issuance_id IS NOT NULL THEN
        RAISE EXCEPTION 'Unexecuted issuance cannot claim a completed projection';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.protect_issuance_token()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF ROW(NEW.uuid, NEW.company_id, NEW.contract_address, NEW.chain, NEW.decimals)
        IS DISTINCT FROM ROW(OLD.uuid, OLD.company_id, OLD.contract_address, OLD.chain, OLD.decimals)
        AND EXISTS (SELECT 1 FROM tokens_shareissuancerequest
            WHERE token_id = OLD.uuid AND dispatch_id IS NOT NULL AND status IN ('approved', 'executing', 'failed')) THEN
        RAISE EXCEPTION 'A token retains its identity while admitted issuance can execute';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.protect_pause_change()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    operation blockchain_outgoingoperation%ROWTYPE;
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Pause submission history cannot be deleted';
    END IF;
    IF TG_OP = 'INSERT' AND (NEW.operation_id IS NOT NULL OR NEW.observation IS NOT NULL
        OR NOT ((NEW.status = 'pending' AND NEW.completed_at IS NULL)
            OR (NEW.status = 'failed' AND NEW.completed_at IS NOT NULL))) THEN
        RAISE EXCEPTION 'Pause admission starts pending or with a completed unsigned refusal';
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF ROW(NEW.uuid, NEW.created_at, NEW.token_id, NEW.company_id, NEW.initiated_by_id,
            NEW.authority, NEW.paused, NEW.chain_id, NEW.contract_address, NEW.intent)
            IS DISTINCT FROM ROW(OLD.uuid, OLD.created_at, OLD.token_id, OLD.company_id, OLD.initiated_by_id,
            OLD.authority, OLD.paused, OLD.chain_id, OLD.contract_address, OLD.intent) THEN
            RAISE EXCEPTION 'Pause identity, authority and intent are immutable';
        END IF;
        IF OLD.operation_id IS NOT NULL AND NEW.operation_id IS DISTINCT FROM OLD.operation_id THEN
            RAISE EXCEPTION 'Pause submissions retain their original operation';
        END IF;
        IF OLD.observation IS NOT NULL AND NEW.observation IS DISTINCT FROM OLD.observation THEN
            RAISE EXCEPTION 'Pause submissions retain their original observation';
        END IF;
        IF OLD.completed_at IS NOT NULL AND ROW(NEW.status, NEW.operation_id, NEW.observation, NEW.completed_at)
            IS DISTINCT FROM ROW(OLD.status, OLD.operation_id, OLD.observation, OLD.completed_at) THEN
            RAISE EXCEPTION 'Completed pause outcomes cannot be replaced';
        END IF;
        IF NEW.status <> OLD.status AND NOT (
            (OLD.status = 'pending' AND NEW.status IN ('executing', 'observed', 'failed'))
            OR (OLD.status = 'executing' AND NEW.status IN ('confirmed', 'failed'))
        ) THEN
            RAISE EXCEPTION 'A pause outcome cannot be reopened or replaced';
        END IF;
    END IF;
    IF jsonb_typeof(NEW.intent) IS DISTINCT FROM 'object'
        OR NEW.intent IS DISTINCT FROM jsonb_build_object(
            'chain_id', NEW.chain_id, 'sender', NEW.intent->'sender', 'to', NEW.contract_address,
            'value', '0', 'data', CASE WHEN NEW.paused THEN '0x8456cb59' ELSE '0x3f4ba83a' END
        ) OR coalesce(NEW.intent->>'sender', '') !~ '^0x[0-9a-f]{40}$' THEN
        RAISE EXCEPTION 'Pause admission requires its exact chain, signer, contract and action';
    END IF;
    IF NEW.operation_id IS NOT NULL THEN
        SELECT * INTO operation FROM blockchain_outgoingoperation WHERE uuid = NEW.operation_id;
        IF NOT FOUND OR operation.operation_key <> 'token-pause:' || NEW.uuid::text
            OR operation.intent IS DISTINCT FROM NEW.intent THEN
            RAISE EXCEPTION 'A pause submission must name its original outgoing operation';
        END IF;
        IF NEW.status IN ('pending', 'observed') THEN
            RAISE EXCEPTION 'A pause observation cannot replace signing admission';
        END IF;
        IF NEW.status = 'confirmed' AND (operation.status <> 'confirmed' OR operation.current_attempt_id IS NULL) THEN
            RAISE EXCEPTION 'Pause confirmation requires its original confirmed transaction';
        END IF;
        IF NEW.status = 'failed' AND operation.status NOT IN ('failed', 'reverted') THEN
            RAISE EXCEPTION 'A pause failure requires its original failed operation';
        END IF;
    ELSIF NEW.status = 'confirmed' OR (NEW.status = 'failed' AND (
        (TG_OP = 'UPDATE' AND OLD.status NOT IN ('pending', 'failed'))
        OR EXISTS (SELECT 1 FROM blockchain_outgoingoperation WHERE operation_key = 'token-pause:' || NEW.uuid::text)
    )) THEN
        RAISE EXCEPTION 'Signed pause outcomes require their original operation';
    END IF;
    IF NEW.status = 'observed' THEN
        IF NEW.observation IS NULL OR jsonb_typeof(NEW.observation) IS DISTINCT FROM 'object'
            OR NOT (NEW.observation ?& ARRAY['block_number', 'block_hash', 'observed_at'])
            OR coalesce(NEW.observation->>'block_number', '') !~ '^[0-9]+$'
            OR coalesce(NEW.observation->>'block_hash', '') !~ '^0x[0-9a-f]{64}$'
            OR coalesce(NEW.observation->>'observed_at', '') = ''
            OR EXISTS (SELECT 1 FROM blockchain_outgoingoperation
                WHERE operation_key = 'token-pause:' || NEW.uuid::text) THEN
            RAISE EXCEPTION 'Observed pause outcomes require initial evidence without an outgoing operation';
        END IF;
    ELSIF NEW.observation IS NOT NULL THEN
        RAISE EXCEPTION 'Only observed pause outcomes carry observation evidence';
    END IF;
    IF NEW.completed_at IS NOT NULL AND NEW.status NOT IN ('observed', 'confirmed', 'failed') THEN
        RAISE EXCEPTION 'Only resolved pause outcomes release the next submission';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.protect_pause_operation()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    command tokens_pausechange%ROWTYPE;
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.operation_key LIKE 'token-pause:%' THEN
            SELECT * INTO command FROM tokens_pausechange
                WHERE 'token-pause:' || uuid::text = NEW.operation_key FOR UPDATE;
            IF NOT FOUND OR command.status <> 'executing' OR command.completed_at IS NOT NULL
                OR NEW.intent IS DISTINCT FROM command.intent THEN
                RAISE EXCEPTION 'Only an executing pause submission admits its original operation';
            END IF;
        END IF;
        RETURN NEW;
    END IF;
    IF NEW.claim_id IS DISTINCT FROM OLD.claim_id AND EXISTS (
        SELECT 1 FROM tokens_pausechange WHERE 'token-pause:' || uuid::text = OLD.operation_key
    ) THEN
        RAISE EXCEPTION 'A new pause attempt requires a new submission';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.protect_swap_approval()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    operation blockchain_outgoingoperation%ROWTYPE;
    attempt blockchain_signedattempt%ROWTYPE;
    projected blockchain_blockchaintransaction%ROWTYPE;
    previous blockchain_blockchaintransaction%ROWTYPE;
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.approval_outcome <> '' OR NEW.approval_intent IS NOT NULL
            OR NEW.approval_operation_id IS NOT NULL OR NEW.approval_transaction_id IS NOT NULL
            OR NEW.approval_retry_of IS NOT NULL OR NEW.approval_observation IS NOT NULL THEN
            RAISE EXCEPTION 'Swap approval can only be admitted with deployment projection';
        END IF;
        RETURN NEW;
    END IF;
    IF OLD.approval_outcome = '' AND NEW.approval_outcome <> '' THEN
        IF OLD.projected_at IS NOT NULL OR NEW.projected_at IS NULL
            OR NEW.approval_outcome NOT IN ('pending', 'not_configured') THEN
            RAISE EXCEPTION 'Historical deployments cannot acquire approval authority';
        END IF;
    ELSIF ROW(NEW.approval_intent, NEW.approval_observation)
        IS DISTINCT FROM ROW(OLD.approval_intent, OLD.approval_observation)
        AND NOT (OLD.approval_outcome = 'pending' AND NEW.approval_outcome = 'observed_approved'
            AND NEW.approval_intent IS NOT DISTINCT FROM OLD.approval_intent) THEN
        RAISE EXCEPTION 'Admitted approval intent and observation are immutable';
    END IF;
    IF OLD.projected_at IS NULL AND NEW.projected_at IS NOT NULL AND NEW.approval_outcome = '' THEN
        RAISE EXCEPTION 'Deployment completion must retain its approval disposition';
    END IF;
    IF NEW.approval_outcome = '' OR NEW.approval_outcome = 'not_configured' THEN
        IF NEW.approval_intent IS NOT NULL OR NEW.approval_operation_id IS NOT NULL
            OR NEW.approval_transaction_id IS NOT NULL OR NEW.approval_retry_of IS NOT NULL
            OR NEW.approval_observation IS NOT NULL THEN
            RAISE EXCEPTION 'Unadmitted approval cannot retain execution authority';
        END IF;
    ELSE
        IF NEW.projected_at IS NULL OR NEW.attribution_required
            OR jsonb_typeof(NEW.approval_intent) IS DISTINCT FROM 'object'
            OR NOT (NEW.approval_intent ?& ARRAY['chain_id', 'sender', 'to', 'value', 'data', 'token'])
            OR NEW.approval_intent->'chain_id' IS DISTINCT FROM NEW.intent->'chain_id'
            OR NEW.approval_intent->'sender' IS DISTINCT FROM NEW.intent->'sender'
            OR NEW.approval_intent->>'value' IS DISTINCT FROM '0'
            OR NEW.approval_intent->>'token' IS DISTINCT FROM lower(NEW.contract_address)
            OR jsonb_typeof(NEW.approval_intent->'to') IS DISTINCT FROM 'string'
            OR NEW.approval_intent->>'to' !~ '^0x[0-9a-f]{40}$'
            OR NEW.approval_intent->>'to' = '0x0000000000000000000000000000000000000000'
            OR NEW.approval_intent->>'data' IS DISTINCT FROM '0xebbb1961' || repeat('0', 24)
                || substring(lower(NEW.contract_address) from 3) || repeat('0', 63) || '1' THEN
            RAISE EXCEPTION 'Swap approval requires the original deployed token and immutable call';
        END IF;
    END IF;
    IF NEW.approval_outcome IS DISTINCT FROM OLD.approval_outcome AND NOT (
        (OLD.approval_outcome = '' AND NEW.approval_outcome IN ('pending', 'not_configured'))
        OR (OLD.approval_outcome = 'pending' AND NEW.approval_outcome IN ('executing', 'observed_approved'))
        OR (OLD.approval_outcome = 'executing' AND NEW.approval_outcome IN ('confirmed', 'failed'))
        OR (OLD.approval_outcome = 'failed' AND NEW.approval_outcome = 'executing')
    ) THEN
        RAISE EXCEPTION 'Approval cannot replace a completed disposition';
    END IF;
    IF OLD.approval_operation_id IS NOT NULL
        AND NEW.approval_operation_id IS DISTINCT FROM OLD.approval_operation_id THEN
        RAISE EXCEPTION 'Approval retains its original outgoing operation';
    END IF;
    IF OLD.approval_transaction_id IS NOT NULL
        AND NEW.approval_transaction_id IS DISTINCT FROM OLD.approval_transaction_id THEN
        SELECT * INTO previous FROM blockchain_blockchaintransaction WHERE uuid = OLD.approval_transaction_id;
        IF NEW.approval_transaction_id IS NULL OR previous.status IS DISTINCT FROM 'reverted'
            OR previous.block_number IS NULL OR previous.block_hash = '' OR previous.gas_used IS NULL THEN
            RAISE EXCEPTION 'Approval must retain the previous reverted receipt before replacement';
        END IF;
    END IF;
    IF NEW.approval_outcome = 'observed_approved' THEN
        IF NEW.approval_operation_id IS NOT NULL OR NEW.approval_transaction_id IS NOT NULL
            OR NEW.approval_retry_of IS NOT NULL
            OR EXISTS (SELECT 1 FROM blockchain_outgoingoperation WHERE operation_key = 'swap-approval:' || NEW.uuid::text)
            OR jsonb_typeof(NEW.approval_observation) IS DISTINCT FROM 'object'
            OR NOT (NEW.approval_observation ?& ARRAY['block_number', 'block_hash', 'observed_at'])
            OR jsonb_typeof(NEW.approval_observation->'block_number') IS DISTINCT FROM 'number'
            OR NEW.approval_observation->>'block_number' !~ '^(0|[1-9][0-9]*)$'
            OR jsonb_typeof(NEW.approval_observation->'block_hash') IS DISTINCT FROM 'string'
            OR NEW.approval_observation->>'block_hash' !~ '^0x[0-9a-f]{64}$'
            OR jsonb_typeof(NEW.approval_observation->'observed_at') IS DISTINCT FROM 'string' THEN
            RAISE EXCEPTION 'Observed approval requires its evidence and no outgoing operation';
        END IF;
    ELSIF NEW.approval_observation IS NOT NULL THEN
        RAISE EXCEPTION 'A transaction outcome cannot be replaced by an observation';
    END IF;
    IF NEW.approval_operation_id IS NOT NULL THEN
        SELECT * INTO operation FROM blockchain_outgoingoperation WHERE uuid = NEW.approval_operation_id;
        IF NOT FOUND OR operation.operation_key <> 'swap-approval:' || NEW.uuid::text
            OR NEW.approval_outcome NOT IN ('executing', 'confirmed', 'failed')
            OR operation.intent IS DISTINCT FROM NEW.approval_intent - 'token' THEN
            RAISE EXCEPTION 'Approval must reference its own original operation';
        END IF;
        IF NEW.approval_transaction_id IS NOT NULL THEN
            SELECT * INTO projected FROM blockchain_blockchaintransaction WHERE uuid = NEW.approval_transaction_id;
            IF NOT FOUND OR projected.related_model IS DISTINCT FROM 'tokens.TokenDeployment'
                OR projected.related_uuid IS DISTINCT FROM NEW.uuid
                OR projected.function_name IS DISTINCT FROM 'setShareTokenApproval'
                OR lower(projected.from_address) IS DISTINCT FROM NEW.approval_intent->>'sender'
                OR lower(projected.to_address) IS DISTINCT FROM NEW.approval_intent->>'to'
                OR projected.function_args IS DISTINCT FROM jsonb_build_object(
                    'token', NEW.approval_intent->'token', 'approved', true
                ) THEN
                RAISE EXCEPTION 'Approval transaction must identify the original approval call';
            END IF;
            IF operation.current_attempt_id IS NOT NULL THEN
                SELECT * INTO attempt FROM blockchain_signedattempt WHERE uuid = operation.current_attempt_id;
                IF projected.tx_hash IS DISTINCT FROM attempt.tx_hash THEN
                    RAISE EXCEPTION 'Approval transaction must identify its current signed attempt';
                END IF;
            ELSIF projected.status IS DISTINCT FROM 'reverted' THEN
                RAISE EXCEPTION 'Only a retained reverted approval can precede an unsigned retry';
            END IF;
        ELSIF operation.current_attempt_id IS NOT NULL THEN
            RAISE EXCEPTION 'A signed approval requires its transaction association';
        END IF;
        IF NEW.approval_outcome = 'confirmed' AND (
            operation.status <> 'confirmed' OR projected.status IS DISTINCT FROM 'confirmed'
            OR NEW.approval_retry_of IS NOT DISTINCT FROM operation.claim_id
        ) THEN
            RAISE EXCEPTION 'Approval completion requires its original confirmed transaction';
        END IF;
        IF NEW.approval_outcome = 'failed' AND (
            operation.status NOT IN ('failed', 'reverted')
            OR (operation.status = 'reverted' AND (projected.status IS DISTINCT FROM 'reverted'
                OR projected.block_hash IS DISTINCT FROM operation.block_hash
                OR projected.block_number IS DISTINCT FROM operation.block_number
                OR projected.gas_used IS DISTINCT FROM operation.gas_used))
            OR NEW.approval_retry_of IS NOT DISTINCT FROM operation.claim_id
        ) THEN
            RAISE EXCEPTION 'Approval failure requires its retained terminal outcome';
        END IF;
    ELSIF NEW.approval_transaction_id IS NOT NULL OR NEW.approval_retry_of IS NOT NULL
        OR NEW.approval_outcome IN ('confirmed', 'failed') THEN
        RAISE EXCEPTION 'Approval outcomes require their original operation';
    END IF;
    IF NEW.approval_retry_of IS DISTINCT FROM OLD.approval_retry_of AND (
        OLD.approval_outcome <> 'failed' OR NEW.approval_outcome <> 'executing'
        OR NEW.approval_retry_of IS DISTINCT FROM operation.claim_id OR operation.status NOT IN ('failed', 'reverted')
    ) THEN
        RAISE EXCEPTION 'Approval retry must authorize the exact completed failed claim';
    END IF;
    IF OLD.approval_outcome = 'failed' AND NEW.approval_outcome = 'executing'
        AND NEW.approval_retry_of IS NOT DISTINCT FROM OLD.approval_retry_of THEN
        RAISE EXCEPTION 'Failed approval requires explicit retry admission';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.protect_token_deployment()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    operation blockchain_outgoingoperation%ROWTYPE;
    attempt blockchain_signedattempt%ROWTYPE;
    projected blockchain_blockchaintransaction%ROWTYPE;
    previous blockchain_blockchaintransaction%ROWTYPE;
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Admitted deployment history cannot be deleted';
    END IF;
    IF TG_OP = 'INSERT' AND (NEW.operation_id IS NOT NULL OR NEW.transaction_id IS NOT NULL
        OR NEW.contract_address <> '' OR NEW.projected_at IS NOT NULL OR NEW.attribution_required) THEN
        RAISE EXCEPTION 'A deployment admission must start without a recorded outcome';
    END IF;
    IF TG_OP = 'INSERT' AND NEW.source_deployment_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM tokens_registerdeployment proposal JOIN tokens_sharetoken token ON token.uuid = proposal.token_id
        WHERE proposal.uuid = NEW.source_deployment_id AND proposal.status = 'applied'
            AND proposal.deployment_id = NEW.uuid AND token.deployment_id = NEW.uuid
            AND proposal.token_id = NEW.token_id AND proposal.company_id = NEW.company_id
            AND NEW.principal_id = proposal.reviewed_by_id AND NEW.intent = proposal.intent
    ) THEN RAISE EXCEPTION 'Deployment journals retain their original applied source' USING ERRCODE = '23514'; END IF;
    IF TG_OP = 'INSERT' AND NEW.source_deployment_id IS NULL AND EXISTS (
        SELECT 1 FROM tokens_registerdeployment WHERE deployment_id = NEW.uuid
    ) THEN RAISE EXCEPTION 'Company deployments retain their exact source' USING ERRCODE = '23514'; END IF;
    IF TG_OP = 'UPDATE' AND NEW.source_deployment_id IS DISTINCT FROM OLD.source_deployment_id THEN
        RAISE EXCEPTION 'Deployment source cannot be replaced or backfilled' USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF ROW(NEW.uuid, NEW.created_at, NEW.token_id, NEW.company_id, NEW.principal_id, NEW.intent)
            IS DISTINCT FROM ROW(OLD.uuid, OLD.created_at, OLD.token_id, OLD.company_id, OLD.principal_id, OLD.intent) THEN
            RAISE EXCEPTION 'Deployment submission identity, intent and authority are immutable';
        END IF;
        IF OLD.operation_id IS NOT NULL AND NEW.operation_id IS DISTINCT FROM OLD.operation_id THEN
            RAISE EXCEPTION 'A deployment retains its original outgoing operation';
        END IF;
        IF OLD.contract_address <> '' AND NEW.contract_address IS DISTINCT FROM OLD.contract_address THEN
            RAISE EXCEPTION 'A deployment retains its original contract outcome';
        END IF;
        IF OLD.projected_at IS NOT NULL AND NEW.projected_at IS DISTINCT FROM OLD.projected_at THEN
            RAISE EXCEPTION 'A deployment retains its projection outcome';
        END IF;
        IF OLD.attribution_required AND NOT NEW.attribution_required THEN
            RAISE EXCEPTION 'Unattributed deployments require an explicit attribution workflow';
        END IF;
        IF OLD.transaction_id IS NOT NULL AND NEW.transaction_id IS DISTINCT FROM OLD.transaction_id THEN
            SELECT * INTO previous FROM blockchain_blockchaintransaction WHERE uuid = OLD.transaction_id;
            IF NEW.transaction_id IS NULL OR previous.status IS DISTINCT FROM 'reverted' THEN
                RAISE EXCEPTION 'An unresolved deployment transaction cannot be replaced';
            END IF;
        END IF;
    END IF;
    IF jsonb_typeof(NEW.intent) <> 'object'
        OR NOT (NEW.intent ?& ARRAY['chain_id', 'sender', 'to', 'value', 'data', 'name', 'symbol',
                                   'identifier', 'authorized_shares', 'issuer_wallet', 'decimals'])
        OR NEW.intent->>'value' IS DISTINCT FROM '0' THEN
        RAISE EXCEPTION 'Deployment admission requires immutable factory call terms';
    END IF;
    IF NEW.operation_id IS NOT NULL THEN
        SELECT * INTO operation FROM blockchain_outgoingoperation WHERE uuid = NEW.operation_id;
        IF NOT FOUND OR operation.operation_key <> 'token-deployment:' || NEW.uuid::text
            OR operation.intent IS DISTINCT FROM jsonb_build_object(
                'chain_id', NEW.intent->'chain_id', 'sender', NEW.intent->'sender', 'to', NEW.intent->'to',
                'value', NEW.intent->'value', 'data', NEW.intent->'data'
            ) THEN
            RAISE EXCEPTION 'A deployment must reference its own immutable outgoing operation';
        END IF;
        IF NEW.transaction_id IS NOT NULL THEN
            SELECT * INTO projected FROM blockchain_blockchaintransaction WHERE uuid = NEW.transaction_id;
            IF projected.related_model IS DISTINCT FROM 'tokens.ShareToken'
                OR projected.related_uuid IS DISTINCT FROM NEW.token_id
                OR projected.tx_type IS DISTINCT FROM 'share_token_deploy' THEN
                RAISE EXCEPTION 'Deployment projection must name its original token';
            END IF;
            IF operation.current_attempt_id IS NOT NULL THEN
                SELECT * INTO attempt FROM blockchain_signedattempt WHERE uuid = operation.current_attempt_id;
                IF projected.tx_hash IS DISTINCT FROM attempt.tx_hash THEN
                    RAISE EXCEPTION 'Deployment projection must name its current signed attempt';
                END IF;
            ELSIF projected.status IS DISTINCT FROM 'reverted' THEN
                RAISE EXCEPTION 'Only a reverted deployment can precede an unsigned retry';
            END IF;
        END IF;
        IF NEW.contract_address <> '' AND (operation.status <> 'confirmed' OR NEW.transaction_id IS NULL) THEN
            RAISE EXCEPTION 'Deployment completion requires its confirmed original transaction';
        END IF;
    ELSIF NEW.transaction_id IS NOT NULL OR NEW.contract_address <> '' THEN
        RAISE EXCEPTION 'Deployment outcomes require their durable operation';
    END IF;
    IF NEW.projected_at IS NOT NULL AND NEW.contract_address = '' THEN
        RAISE EXCEPTION 'Deployment projection requires its attributed contract';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.protect_token_deployment_identity()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF OLD.deployment_id IS NOT NULL AND NEW.deployment_id IS DISTINCT FROM OLD.deployment_id THEN
        RAISE EXCEPTION 'The deployment submission identity cannot be replaced';
    END IF;
    IF OLD.deployment_id IS NULL AND NEW.deployment_id IS NOT NULL AND (
        OLD.status <> 'draft' OR NEW.status <> 'deploying'
        OR coalesce(OLD.deployment_tx_hash, '') <> '' OR OLD.deployment_transaction_id IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'Historical deployments cannot acquire new submission authority';
    END IF;
    IF OLD.deployment_id IS NULL AND NEW.deployment_id IS NOT NULL THEN
        IF NOT EXISTS (
        SELECT 1 FROM tokens_registerdeployment proposal JOIN tokens_registerdeploymentdecision decision
            ON decision.register_deployment_id = proposal.uuid AND decision.kind = 'apply'
        WHERE proposal.token_id = NEW.uuid AND proposal.company_id = NEW.company_id AND proposal.status = 'submitted'
            AND current_user IN (__OPERATOR__, __MIGRATE__)
            AND current_setting('app.company_operation', true) = 'register_deployment_apply'
            AND current_setting('app.company_id', true) = NEW.company_id::text
            AND decision.decided_by_id::text = current_setting('app.user_id', true)
            AND tokens_register_deployment_ready(proposal, true)
            AND tokens_register_deployment_approved(proposal.uuid, clock_timestamp())
            AND tokens_register_appointment_current(decision.appointment_id, NEW.company_id, decision.decided_by_id, 'apply', clock_timestamp())
        ) THEN RAISE EXCEPTION 'New deployment admission requires its exact company decision' USING ERRCODE = '23514'; END IF;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_capitalincreaserequest_company_id_is_derived()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    parent_owner_id uuid;
BEGIN
    SELECT parent.company_id INTO parent_owner_id
    FROM tokens_sharetoken AS parent
    WHERE parent.uuid = NEW.token_id;

    IF parent_owner_id IS NULL THEN
        RAISE EXCEPTION 'tokens_capitalincreaserequest.company_id cannot be derived: tokens_sharetoken % has no company_id', NEW.token_id;
    END IF;

    IF NEW.company_id IS NULL THEN
        NEW.company_id := parent_owner_id;
    ELSIF NEW.company_id <> parent_owner_id THEN
        RAISE EXCEPTION 'tokens_capitalincreaserequest.company_id % does not match tokens_sharetoken.company_id %',
            NEW.company_id, parent_owner_id;
    END IF;

    IF TG_OP = 'UPDATE' AND OLD.company_id IS NOT NULL AND OLD.company_id <> NEW.company_id THEN
        RAISE EXCEPTION 'tokens_capitalincreaserequest.company_id cannot change, from % to %', OLD.company_id, NEW.company_id;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_company_capital_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE proposal tokens_registercapitalincrease;
BEGIN
    SELECT * INTO proposal FROM tokens_registercapitalincrease WHERE uuid = NEW.capital_increase_id;
    IF NOT tokens_register_appointment_current(NEW.appointment_id,proposal.company_id,NEW.decided_by_id,CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END,clock_timestamp())
        OR (NEW.kind <> 'reject' AND NOT tokens_register_capital_ready(proposal))
        OR (NEW.kind = 'reject' AND (proposal.status <> 'rejected' OR proposal.reviewed_by_id IS DISTINCT FROM NEW.decided_by_id OR proposal.reviewed_at IS DISTINCT FROM NEW.decided_at
            OR NOT EXISTS (SELECT 1 FROM tokens_capitalincreaserequest request WHERE request.uuid = proposal.request_id AND request.status = 'rejected' AND request.reviewed_by_id = NEW.decided_by_id AND request.reviewed_at = NEW.decided_at AND request.rejection_reason = NEW.reason)))
        OR (NEW.kind = 'apply' AND (NOT tokens_register_capital_source_current(proposal.uuid) OR NOT EXISTS (
            SELECT 1 FROM tokens_capitalincreaseexecution execution JOIN tokens_capitalincreaserequest request ON request.uuid = execution.request_id
            WHERE execution.source_increase_id = proposal.uuid AND execution.uuid = request.dispatch_id AND request.status = 'executing'
                AND execution.company_id = proposal.company_id AND execution.token_id = proposal.token_id AND execution.request_id = proposal.request_id
                AND execution.executed_by_id = NEW.decided_by_id AND execution.intent = proposal.intent))) THEN
        RAISE EXCEPTION 'Capital decisions commit with current authority and their exact atomic outcome' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_company_capital_execution()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
    IF (TG_OP = 'INSERT' OR NEW.retry_of IS DISTINCT FROM OLD.retry_of) AND NOT tokens_register_capital_source_current(NEW.source_increase_id) THEN
        RAISE EXCEPTION 'Fresh capital admission commits only with current original company source' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_company_capital_preparation()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
    IF NOT tokens_register_capital_ready(NEW) OR NOT tokens_register_appointment_current(NEW.preparing_appointment_id,NEW.company_id,NEW.submitted_by_id,'prepare',clock_timestamp()) THEN
        RAISE EXCEPTION 'Capital preparation commits only with its current exact company source' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_company_capital_request()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
    IF TG_OP = 'INSERT' AND NEW.status = 'under_review' AND NOT EXISTS (SELECT 1 FROM tokens_registercapitalincrease proposal
        WHERE proposal.request_id = NEW.uuid AND tokens_register_capital_ready(proposal)
        AND tokens_register_appointment_current(proposal.preparing_appointment_id,proposal.company_id,proposal.submitted_by_id,'prepare',clock_timestamp())) THEN
        RAISE EXCEPTION 'Capital preparation retains its exact company source at commit' USING ERRCODE = '23514';
    END IF;
    IF NEW.status = 'approved' AND (TG_OP = 'INSERT' OR OLD.status IN ('draft','submitted','under_review')) AND NOT EXISTS (
        SELECT 1 FROM tokens_registercapitalincrease proposal JOIN tokens_registercapitalincreasedecision decision ON decision.capital_increase_id = proposal.uuid AND decision.kind = 'apply'
        WHERE proposal.request_id = NEW.uuid AND proposal.status = 'applied' AND decision.decided_by_id = NEW.reviewed_by_id AND decision.decided_at = NEW.reviewed_at
            AND tokens_register_capital_source_current(proposal.uuid)) THEN
        RAISE EXCEPTION 'Fresh capital approval commits only with actual company application' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_company_capital_signature()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE operation blockchain_outgoingoperation; execution tokens_capitalincreaseexecution;
BEGIN
    SELECT * INTO operation FROM blockchain_outgoingoperation WHERE uuid = NEW.operation_id;
    IF operation.operation_key NOT LIKE 'capital-increase:%' THEN RETURN NEW; END IF;
    SELECT * INTO execution FROM tokens_capitalincreaseexecution WHERE operation_id = NEW.operation_id;
    IF operation.operation_key LIKE 'capital-increase:%' AND execution.uuid IS NULL THEN
        RAISE EXCEPTION 'Fresh capital signatures require their original private journal' USING ERRCODE = '23514';
    END IF;
    IF execution.uuid IS NULL THEN RETURN NEW; END IF;
    IF NEW.claim_id IS DISTINCT FROM operation.claim_id OR NOT tokens_register_capital_source_current(execution.source_increase_id) THEN
        RAISE EXCEPTION 'Fresh capital signatures require the current consumed company source' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_company_issue_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE proposal tokens_registerinstruction;
BEGIN
    SELECT * INTO proposal FROM tokens_registerinstruction WHERE uuid = NEW.instruction_id;
    IF NOT tokens_register_appointment_current(NEW.appointment_id, proposal.company_id, NEW.decided_by_id, CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END, clock_timestamp())
        OR (NEW.kind = 'approve' AND (proposal.status <> 'submitted' OR NOT tokens_register_issue_ready(proposal)))
        OR (NEW.kind = 'reject' AND (proposal.status <> 'rejected' OR proposal.reviewed_by_id <> NEW.decided_by_id OR proposal.reviewed_at <> NEW.decided_at OR proposal.rejection_reason <> NEW.reason))
        OR (NEW.kind = 'apply' AND (NOT tokens_register_issue_source_current(proposal.uuid)
            OR proposal.reviewed_by_id <> NEW.decided_by_id OR proposal.reviewed_at <> NEW.decided_at OR NOT EXISTS (
                SELECT 1 FROM tokens_shareissuanceexecution execution WHERE execution.source_instruction_id = proposal.uuid AND execution.uuid = (
                    SELECT dispatch_id FROM tokens_shareissuancerequest WHERE uuid = proposal.request_id)
                    AND execution.request_id = proposal.request_id AND execution.company_id = proposal.company_id AND execution.token_id = proposal.token_id
                    AND execution.executed_by_id = NEW.decided_by_id AND execution.authority = 'company' AND execution.intent = proposal.intent))) THEN
        RAISE EXCEPTION 'Grant decisions retain current authority and their atomic original outcome at commit' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_company_issue_execution()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
    IF (TG_OP = 'INSERT' OR (OLD.status = 'failed' AND NEW.status = 'queued'))
        AND NOT tokens_register_issue_source_current(NEW.source_instruction_id) THEN
        RAISE EXCEPTION 'Fresh issue admission and retry commit only with the original current company source' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_company_issue_preparation()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
    IF NEW.preparing_appointment_id IS NOT NULL AND (NOT tokens_register_issue_ready(NEW)
        OR NOT tokens_register_appointment_current(NEW.preparing_appointment_id, NEW.company_id, NEW.submitted_by_id, 'prepare', clock_timestamp())) THEN
        RAISE EXCEPTION 'Grant preparation commits only with its current exact company source' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_company_issue_request()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
    IF NEW.status = 'approved' AND (TG_OP = 'INSERT' OR OLD.status IN ('draft','submitted','under_review'))
        AND NOT EXISTS (SELECT 1 FROM tokens_registerinstruction proposal JOIN tokens_registerinstructiondecision application
            ON application.instruction_id = proposal.uuid AND application.kind = 'apply'
            WHERE proposal.request_id = NEW.uuid AND proposal.preparing_appointment_id IS NOT NULL AND proposal.status = 'applied'
                AND application.decided_by_id = NEW.reviewed_by_id AND application.decided_at = NEW.reviewed_at
                AND tokens_register_issue_source_current(proposal.uuid))
 THEN
        RAISE EXCEPTION 'Fresh issuance approval requires its exact original company decision at commit' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_company_issue_signature()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE operation blockchain_outgoingoperation; execution tokens_shareissuanceexecution;
BEGIN
    SELECT * INTO operation FROM blockchain_outgoingoperation WHERE uuid = NEW.operation_id;
    SELECT * INTO execution FROM tokens_shareissuanceexecution WHERE operation_id = NEW.operation_id;
    IF operation.operation_key LIKE 'share-issuance:%' AND execution.uuid IS NULL THEN RAISE EXCEPTION 'A fresh issuance signature requires its genuine retained journal' USING ERRCODE = '23514'; END IF;
    IF execution.uuid IS NULL THEN RETURN NEW; END IF;
    IF execution.source_instruction_id IS NULL OR execution.authority <> 'company' OR NEW.claim_id IS DISTINCT FROM operation.claim_id
        OR NOT tokens_register_issue_source_current(execution.source_instruction_id) THEN
        RAISE EXCEPTION 'Fresh issuance signatures require the current original company source' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_company_pause_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE proposal tokens_registerpausechange;
BEGIN
    SELECT * INTO proposal FROM tokens_registerpausechange WHERE uuid = NEW.pause_change_id;
    IF NOT tokens_register_appointment_current(NEW.appointment_id,proposal.company_id,NEW.decided_by_id,CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END,clock_timestamp())
        OR (NEW.kind <> 'reject' AND NOT tokens_register_pause_ready(proposal))
        OR (NEW.kind = 'reject' AND (proposal.status <> 'rejected' OR proposal.reviewed_by_id IS DISTINCT FROM NEW.decided_by_id OR proposal.reviewed_at IS DISTINCT FROM NEW.decided_at OR proposal.rejection_reason <> NEW.reason))
        OR (NEW.kind = 'apply' AND (NOT tokens_register_pause_source_current(proposal.uuid) OR NOT EXISTS (
            SELECT 1 FROM tokens_pausechange execution WHERE execution.source_pause_id = proposal.uuid AND execution.uuid = proposal.uuid
                AND execution.status = 'pending' AND execution.completed_at IS NULL AND execution.company_id = proposal.company_id
                AND execution.token_id = proposal.token_id AND execution.initiated_by_id = NEW.decided_by_id AND execution.intent = proposal.intent))) THEN
        RAISE EXCEPTION 'Pause decisions commit with current authority and their exact atomic outcome' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_company_pause_execution()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
    IF (TG_OP = 'INSERT' OR (NEW.source_pause_id IS NOT NULL AND OLD.status = 'pending' AND NEW.status IN ('executing','observed')))
        AND NOT tokens_register_pause_source_current(NEW.source_pause_id) THEN
        RAISE EXCEPTION 'Fresh pause admission commits only with current original company source' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_company_pause_preparation()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
    IF NOT tokens_register_pause_ready(NEW) OR NOT tokens_register_appointment_current(NEW.preparing_appointment_id,NEW.company_id,NEW.submitted_by_id,'prepare',clock_timestamp()) THEN
        RAISE EXCEPTION 'Pause preparation commits only with its current exact company source' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_company_pause_signature()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE operation blockchain_outgoingoperation; execution tokens_pausechange;
BEGIN
    SELECT * INTO operation FROM blockchain_outgoingoperation WHERE uuid = NEW.operation_id;
    IF operation.operation_key NOT LIKE 'token-pause:%' THEN RETURN NEW; END IF;
    SELECT * INTO execution FROM tokens_pausechange WHERE operation_id = NEW.operation_id;
    IF execution.uuid IS NULL OR NEW.claim_id IS DISTINCT FROM operation.claim_id OR execution.status <> 'executing'
        OR execution.intent IS DISTINCT FROM operation.intent OR NOT tokens_register_pause_source_current(execution.source_pause_id) THEN
        RAISE EXCEPTION 'Fresh pause signatures require their original journal and current consumed company source' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_deployment_signature()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE journal tokens_tokendeployment; source tokens_registerdeployment; operation blockchain_outgoingoperation;
BEGIN
    SELECT * INTO journal FROM tokens_tokendeployment WHERE operation_id = NEW.operation_id;
    IF journal.uuid IS NULL AND EXISTS (SELECT 1 FROM blockchain_outgoingoperation
        WHERE uuid = NEW.operation_id AND operation_key LIKE 'token-deployment:%') THEN
        RAISE EXCEPTION 'Fresh deployments require their retained execution source' USING ERRCODE = '23514';
    END IF;
    IF journal.uuid IS NOT NULL THEN
        SELECT * INTO source FROM tokens_registerdeployment WHERE uuid = journal.source_deployment_id;
        SELECT * INTO operation FROM blockchain_outgoingoperation WHERE uuid = NEW.operation_id;
        IF source.uuid IS NULL OR journal.uuid IS DISTINCT FROM source.deployment_id OR journal.intent IS DISTINCT FROM source.intent
            OR journal.token_id IS DISTINCT FROM source.token_id OR journal.company_id IS DISTINCT FROM source.company_id
            OR operation.claim_id IS DISTINCT FROM NEW.claim_id
            OR NOT tokens_register_deployment_source_current(source.uuid, clock_timestamp())
            OR NOT tokens_register_deployment_ready(source, false) THEN
            RAISE EXCEPTION 'A fresh deployment signature requires its original current company source' USING ERRCODE = '23514';
        END IF;
    END IF;
    IF EXISTS (SELECT 1 FROM tokens_shareissuanceexecution execution WHERE execution.operation_id = NEW.operation_id
        AND EXISTS (SELECT 1 FROM tokens_registerimport imported JOIN tokens_shareregister register ON register.token_id = imported.token_id
            JOIN tokens_registerentry entry ON entry.register_id = register.uuid AND entry.operation_id = imported.uuid AND entry.kind = 'opening'
            WHERE imported.status = 'applied' AND imported.token_id = execution.token_id)) THEN
        RAISE EXCEPTION 'Imported registers require attributed issuance before a fresh signature' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_register_deployment_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE proposal tokens_registerdeployment; at_time timestamptz;
BEGIN
    SELECT * INTO proposal FROM tokens_registerdeployment WHERE uuid = NEW.register_deployment_id;
    at_time := clock_timestamp();
    IF NOT tokens_register_appointment_current(NEW.appointment_id, proposal.company_id, NEW.decided_by_id,
            CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END, at_time)
        OR (NEW.kind = 'apply' AND (NOT tokens_register_deployment_source_current(proposal.uuid, at_time)
            OR NOT tokens_register_deployment_ready(proposal, false)))
        OR (NEW.kind = 'approve' AND proposal.status <> 'submitted')
        OR (NEW.kind <> 'approve' AND (proposal.status <> CASE NEW.kind WHEN 'apply' THEN 'applied' ELSE 'rejected' END
            OR proposal.reviewed_by_id IS DISTINCT FROM NEW.decided_by_id OR proposal.reviewed_at IS DISTINCT FROM NEW.decided_at
            OR (NEW.kind = 'reject' AND proposal.rejection_reason IS DISTINCT FROM NEW.reason))) THEN
        RAISE EXCEPTION 'Deployment decisions retain their exact current authority and atomic outcome' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_register_deployment_preparation()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
    IF NOT tokens_register_appointment_current(NEW.preparing_appointment_id, NEW.company_id,
            NEW.submitted_by_id, 'prepare', clock_timestamp()) OR NOT tokens_register_deployment_ready(NEW, true) THEN
        RAISE EXCEPTION 'Deployment preparation retains current authority and exact terms at commit' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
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
    IF NOT tokens_register_appointment_current(NEW.appointment_id, proposal.company_id, NEW.decided_by_id,
            CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END, at_time)
        OR (NEW.kind = 'apply' AND NOT tokens_register_grant_approved(proposal.uuid, at_time))
    THEN
        RAISE EXCEPTION 'Register grant authority and approval must remain current at commit' USING ERRCODE = '23514';
    END IF;
    IF (NEW.kind = 'approve' AND proposal.status <> 'submitted')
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
BEGIN
    SELECT * INTO proposal FROM tokens_registerimport WHERE uuid = NEW.register_import_id;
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

CREATE OR REPLACE FUNCTION public.tokens_check_register_link_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
    proposal tokens_registerwalletlink;
BEGIN
    SELECT * INTO proposal FROM tokens_registerwalletlink WHERE uuid = NEW.register_wallet_link_id;
    IF (NEW.kind = 'approve' AND proposal.status <> 'submitted')
        OR (NEW.kind <> 'approve' AND (proposal.status <> CASE NEW.kind WHEN 'apply' THEN 'applied' ELSE 'rejected' END
            OR proposal.reviewed_by_id IS DISTINCT FROM NEW.decided_by_id
            OR proposal.reviewed_at IS DISTINCT FROM NEW.decided_at
            OR (NEW.kind = 'reject' AND proposal.rejection_reason IS DISTINCT FROM NEW.reason)))
    THEN
        RAISE EXCEPTION 'A register wallet link decision must carry exactly its own effect' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_check_register_opening_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
    proposal tokens_registeropening;
BEGIN
    SELECT * INTO proposal FROM tokens_registeropening WHERE uuid = NEW.register_opening_id;
    IF (NEW.kind = 'approve' AND proposal.status <> 'submitted')
        OR (NEW.kind <> 'approve' AND (proposal.status <> CASE NEW.kind WHEN 'apply' THEN 'applied' ELSE 'rejected' END
            OR proposal.reviewed_by_id IS DISTINCT FROM NEW.decided_by_id
            OR proposal.reviewed_at IS DISTINCT FROM NEW.decided_at
            OR (NEW.kind = 'reject' AND proposal.rejection_reason IS DISTINCT FROM NEW.reason)))
    THEN
        RAISE EXCEPTION 'A register opening decision must carry exactly its own effect' USING ERRCODE = '23514';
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

CREATE OR REPLACE FUNCTION public.tokens_formerholder_owner_id_is_derived()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    parent_owner_id companies_company.owner_id%TYPE;
BEGIN
    SELECT grandparent.owner_id INTO parent_owner_id
    FROM tokens_sharetoken AS parent
    JOIN companies_company AS grandparent ON grandparent.uuid = parent.company_id
    WHERE parent.uuid = NEW.token_id;

    IF parent_owner_id IS NULL THEN
        RAISE EXCEPTION 'tokens_formerholder.owner_id cannot be derived: tokens_sharetoken % has no owner', NEW.token_id;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NEW.token_id IS DISTINCT FROM OLD.token_id
           AND parent_owner_id IS DISTINCT FROM OLD.owner_id THEN
            RAISE EXCEPTION 'tokens_formerholder cannot move this row to another owner, from % to %',
                OLD.owner_id, parent_owner_id;
        END IF;

        IF NEW.owner_id IS NULL OR NEW.owner_id IS NOT DISTINCT FROM OLD.owner_id THEN
            NEW.owner_id := parent_owner_id;
        ELSIF NEW.owner_id <> parent_owner_id THEN
            RAISE EXCEPTION 'tokens_formerholder.owner_id cannot be moved to %: tokens_sharetoken % names %',
                NEW.owner_id, NEW.token_id, parent_owner_id;
        END IF;
    ELSE
        IF NEW.owner_id IS NULL THEN
            NEW.owner_id := parent_owner_id;
        ELSIF NEW.owner_id <> parent_owner_id THEN
            RAISE EXCEPTION 'tokens_formerholder.owner_id % does not match the owner of tokens_sharetoken %',
                NEW.owner_id, parent_owner_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_company_capital()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE principal bigint;
BEGIN
    IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Retain company capital sources' USING ERRCODE = '23514'; END IF;
    principal := NULLIF(current_setting('app.user_id',true),'')::bigint;
    IF current_user NOT IN (__OPERATOR__,__MIGRATE__) OR principal IS NULL OR current_setting('app.company_id',true) IS DISTINCT FROM NEW.company_id::text THEN
        RAISE EXCEPTION 'Capital sources require a bounded current personal company command' USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'INSERT' THEN
        IF current_setting('app.company_operation',true) IS DISTINCT FROM 'register_capital_prepare'
            OR NEW.submitted_by_id IS DISTINCT FROM principal OR NEW.status <> 'submitted'
            OR NEW.reviewed_by_id IS NOT NULL OR NEW.reviewed_at IS NOT NULL OR NEW.approval_decision_id IS NOT NULL OR NEW.rejection_reason <> ''
            OR NOT tokens_register_appointment_current(NEW.preparing_appointment_id,NEW.company_id,principal,'prepare',clock_timestamp())
            OR NOT tokens_register_capital_ready(NEW)
            OR NOT EXISTS (SELECT 1 FROM tokens_capitalincreaserequest request WHERE request.uuid = NEW.request_id AND request.status = 'under_review' AND request.reviewed_by_id IS NULL AND request.reviewed_at IS NULL) THEN
            RAISE EXCEPTION 'Capital preparation binds its exact current terms and company evidence' USING ERRCODE = '23514';
        END IF;
    ELSE
        IF OLD.status <> 'submitted' OR NEW.status NOT IN ('applied','rejected') OR NEW.reviewed_by_id IS DISTINCT FROM principal OR NEW.reviewed_at IS NULL
            OR current_setting('app.company_operation',true) IS DISTINCT FROM 'register_capital_' || (CASE NEW.status WHEN 'applied' THEN 'apply' ELSE 'reject' END)
            OR (to_jsonb(NEW) - ARRAY['status','approval_decision_id','reviewed_by_id','reviewed_at','rejection_reason','updated_at']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status','approval_decision_id','reviewed_by_id','reviewed_at','rejection_reason','updated_at'])
            OR NOT EXISTS (SELECT 1 FROM tokens_registercapitalincreasedecision decision WHERE decision.capital_increase_id = NEW.uuid
                AND decision.decided_by_id = principal AND decision.decided_at = NEW.reviewed_at AND decision.kind = CASE NEW.status WHEN 'applied' THEN 'apply' ELSE 'reject' END)
            OR (NEW.status = 'applied' AND (NEW.rejection_reason <> '' OR NEW.approval_decision_id IS DISTINCT FROM tokens_register_capital_approval(NEW.uuid,clock_timestamp()) OR NOT tokens_register_capital_ready(NEW)))
            OR (NEW.status = 'rejected' AND (NEW.rejection_reason !~ '[^[:space:]]' OR NEW.approval_decision_id IS NOT NULL)) THEN
            RAISE EXCEPTION 'Capital source retains its exact immutable decision and outcome' USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_company_capital_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE proposal tokens_registercapitalincrease; principal bigint;
BEGIN
    IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'Retain append-only capital decisions' USING ERRCODE = '23514'; END IF;
    SELECT * INTO proposal FROM tokens_registercapitalincrease WHERE uuid = NEW.capital_increase_id FOR UPDATE;
    principal := NULLIF(current_setting('app.user_id',true),'')::bigint;
    IF current_user NOT IN (__OPERATOR__,__MIGRATE__) OR proposal.uuid IS NULL OR proposal.status <> 'submitted'
        OR NEW.decided_by_id IS DISTINCT FROM principal OR current_setting('app.company_id',true) IS DISTINCT FROM proposal.company_id::text
        OR current_setting('app.company_operation',true) IS DISTINCT FROM 'register_capital_' || NEW.kind
        OR NEW.kind NOT IN ('approve','apply','reject')
        OR NOT tokens_register_appointment_current(NEW.appointment_id,proposal.company_id,principal,CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END,clock_timestamp())
        OR NEW.digest IS DISTINCT FROM tokens_register_capital_decision_digest(proposal.uuid,NEW.kind,principal,NEW.appointment_id,NEW.reason)
        OR (NEW.kind = 'reject' AND NEW.reason !~ '[^[:space:]]')
        OR (NEW.kind <> 'reject' AND (NEW.reason <> '' OR NOT tokens_register_capital_ready(proposal)))
        OR (NEW.kind = 'approve' AND tokens_register_capital_approved(proposal.uuid,clock_timestamp()))
        OR (NEW.kind = 'apply' AND NOT tokens_register_capital_approved(proposal.uuid,clock_timestamp())) THEN
        RAISE EXCEPTION 'Capital decision requires its exact current personal mandate and terms' USING ERRCODE = '23514';
    END IF;
    NEW.decided_at := clock_timestamp();
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_company_capital_execution()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE proposal tokens_registercapitalincrease;
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.source_increase_id IS DISTINCT FROM OLD.source_increase_id THEN
        RAISE EXCEPTION 'Retain the original capital source association' USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'INSERT' OR NEW.retry_of IS DISTINCT FROM OLD.retry_of THEN
        SELECT * INTO proposal FROM tokens_registercapitalincrease WHERE uuid = NEW.source_increase_id;
        IF proposal.uuid IS NULL OR NOT tokens_register_capital_source_current(proposal.uuid)
            OR proposal.request_id IS DISTINCT FROM NEW.request_id OR proposal.token_id IS DISTINCT FROM NEW.token_id OR proposal.company_id IS DISTINCT FROM NEW.company_id
            OR proposal.intent IS DISTINCT FROM NEW.intent OR proposal.reviewed_by_id IS DISTINCT FROM NEW.executed_by_id
            OR (TG_OP = 'INSERT' AND (current_setting('app.company_operation',true) IS DISTINCT FROM 'register_capital_apply'
                OR current_setting('app.company_id',true) IS DISTINCT FROM proposal.company_id::text OR current_setting('app.user_id',true) IS DISTINCT FROM proposal.reviewed_by_id::text)) THEN
            RAISE EXCEPTION 'Fresh capital admission and retries require the exact original company source' USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_company_capital_request()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE proposal tokens_registercapitalincrease; principal bigint;
BEGIN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    IF current_user NOT IN (__OPERATOR__,__MIGRATE__) THEN
        RAISE EXCEPTION 'Fresh customer capital writes require the bounded company command' USING ERRCODE = '23514';
    END IF;
    principal := NULLIF(current_setting('app.user_id',true),'')::bigint;
    SELECT * INTO proposal FROM tokens_registercapitalincrease WHERE request_id = NEW.uuid;
    IF TG_OP = 'INSERT' AND NEW.status <> 'draft' THEN
        IF NEW.status <> 'under_review' OR current_user NOT IN (__OPERATOR__,__MIGRATE__) OR principal IS NULL
            OR current_setting('app.company_id',true) IS DISTINCT FROM NEW.company_id::text OR current_setting('app.company_operation',true) IS DISTINCT FROM 'register_capital_prepare'
            OR NEW.submitted_by_id IS DISTINCT FROM principal OR NEW.reviewed_by_id IS NOT NULL OR NEW.reviewed_at IS NOT NULL THEN
            RAISE EXCEPTION 'Fresh capital preparation requires a current company instruction' USING ERRCODE = '23514';
        END IF;
    END IF;
    IF (proposal.uuid IS NOT NULL OR (TG_OP = 'INSERT' AND NEW.status = 'under_review')) AND NEW.executed_issuance_id IS NOT NULL THEN
        RAISE EXCEPTION 'Company capital raises only the authorised cap and retains no issue' USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'UPDATE' AND proposal.uuid IS NOT NULL THEN
        IF ROW(NEW.submitted_by_id,NEW.submitted_at,NEW.dilution_percentage,NEW.review_notes) IS DISTINCT FROM ROW(OLD.submitted_by_id,OLD.submitted_at,OLD.dilution_percentage,OLD.review_notes) THEN
            RAISE EXCEPTION 'Retain the original company capital preparer and review terms' USING ERRCODE = '23514';
        END IF;
        IF ROW(NEW.reviewed_by_id,NEW.reviewed_at,NEW.rejection_reason) IS DISTINCT FROM ROW(OLD.reviewed_by_id,OLD.reviewed_at,OLD.rejection_reason)
            OR (OLD.status = 'under_review' AND NEW.status IS DISTINCT FROM OLD.status) THEN
            IF current_user NOT IN (__OPERATOR__,__MIGRATE__) OR NOT EXISTS (
                SELECT 1 FROM tokens_registercapitalincreasedecision decision WHERE decision.capital_increase_id = proposal.uuid
                AND decision.decided_by_id = NEW.reviewed_by_id AND decision.decided_at = NEW.reviewed_at
                AND decision.kind = CASE NEW.status WHEN 'approved' THEN 'apply' WHEN 'rejected' THEN 'reject' ELSE '' END
                AND current_setting('app.company_operation',true) = 'register_capital_' || decision.kind AND principal = decision.decided_by_id
                AND (NEW.status <> 'rejected' OR NEW.rejection_reason = decision.reason)
                AND tokens_register_appointment_current(decision.appointment_id,proposal.company_id,decision.decided_by_id,CASE decision.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END,clock_timestamp())) THEN
                RAISE EXCEPTION 'Capital review requires the exact current company decision' USING ERRCODE = '23514';
            END IF;
        END IF;
    ELSIF TG_OP = 'UPDATE' AND OLD.status IN ('draft','submitted','under_review') AND NEW.status IS DISTINCT FROM OLD.status THEN
        RAISE EXCEPTION 'Fresh owner and staff capital decisions are retired' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_company_issue()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE principal bigint;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.preparing_appointment_id IS NOT NULL THEN RAISE EXCEPTION 'Retain company grant sources' USING ERRCODE = '23514'; END IF;
        RETURN OLD;
    END IF;
    IF NEW.preparing_appointment_id IS NULL THEN
        IF NEW.member_id IS NOT NULL OR NEW.nomination_id IS NOT NULL OR NEW.wallet_approval_id IS NOT NULL OR NEW.request_id IS NOT NULL
            OR NEW.snapshot IS NOT NULL OR NEW.intent IS NOT NULL OR NEW.approval_decision_id IS NOT NULL
            OR NEW.terms_on IS NOT NULL OR NEW.terms IS NOT NULL OR NEW.acceptance_required IS NOT NULL
            OR NEW.terms_evidence_id IS NOT NULL OR NEW.terms_fingerprint IS NOT NULL
            OR NEW.terms_snapshot IS NOT NULL OR NULLIF(NEW.terms_file, '') IS NOT NULL OR NEW.acceptance_evidence_id IS NOT NULL
            OR NEW.acceptance_fingerprint IS NOT NULL OR NEW.acceptance_snapshot IS NOT NULL OR NULLIF(NEW.acceptance_file, '') IS NOT NULL
            OR NEW.intent_digest IS NOT NULL THEN
            RAISE EXCEPTION 'Company issue provenance cannot be partial' USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
    END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL OR current_setting('app.company_id', true) IS DISTINCT FROM NEW.company_id::text THEN
        RAISE EXCEPTION 'Company issues require a bounded current personal company command' USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'INSERT' THEN
        IF current_setting('app.company_operation', true) IS DISTINCT FROM 'register_issue_prepare' OR NEW.submitted_by_id IS DISTINCT FROM principal
            OR NEW.status <> 'submitted' OR NEW.reviewed_by_id IS NOT NULL OR NEW.reviewed_at IS NOT NULL OR NEW.approval_decision_id IS NOT NULL
            OR NEW.source_document IS NOT NULL OR NEW.rejection_reason <> ''
            OR NOT EXISTS (SELECT 1 FROM tokens_shareissuancerequest request WHERE request.uuid = NEW.request_id
                AND request.status = 'under_review' AND request.reviewed_by_id IS NULL AND request.reviewed_at IS NULL)
            OR NOT tokens_register_appointment_current(NEW.preparing_appointment_id, NEW.company_id, principal, 'prepare', clock_timestamp())
            OR NOT tokens_register_issue_ready(NEW) THEN
            RAISE EXCEPTION 'Company preparation binds exact current grant terms and sources' USING ERRCODE = '23514';
        END IF;
    ELSE
        IF OLD.preparing_appointment_id IS NULL OR OLD.status <> 'submitted' OR NEW.status NOT IN ('applied', 'rejected')
            OR NEW.reviewed_by_id IS DISTINCT FROM principal OR NEW.reviewed_at IS NULL
            OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_issue_' || (CASE NEW.status WHEN 'applied' THEN 'apply' ELSE 'reject' END)
            OR (to_jsonb(NEW) - ARRAY['status','approval_decision_id','reviewed_by_id','reviewed_at','rejection_reason','updated_at'])
                IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status','approval_decision_id','reviewed_by_id','reviewed_at','rejection_reason','updated_at'])
            OR NOT EXISTS (SELECT 1 FROM tokens_registerinstructiondecision decision WHERE decision.instruction_id = NEW.uuid
                AND decision.decided_by_id = principal AND decision.decided_at = NEW.reviewed_at
                AND decision.kind = (CASE NEW.status WHEN 'applied' THEN 'apply' ELSE 'reject' END))
            OR (NEW.status = 'applied' AND (NEW.rejection_reason <> '' OR NEW.approval_decision_id IS DISTINCT FROM tokens_register_issue_approval(NEW.uuid, clock_timestamp())
                OR NOT tokens_register_issue_ready(NEW)))
            OR (NEW.status = 'rejected' AND (NEW.rejection_reason !~ '[^[:space:]]' OR NEW.approval_decision_id IS NOT NULL)) THEN
            RAISE EXCEPTION 'Company grant retains its exact immutable decision and outcome' USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_company_issue_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE proposal tokens_registerinstruction; principal bigint;
BEGIN
    IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'Company grant decisions are append-only' USING ERRCODE = '23514'; END IF;
    SELECT * INTO proposal FROM tokens_registerinstruction WHERE uuid = NEW.instruction_id;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL OR proposal.preparing_appointment_id IS NULL OR proposal.status <> 'submitted'
        OR NEW.decided_by_id IS DISTINCT FROM principal OR current_setting('app.company_id', true) IS DISTINCT FROM proposal.company_id::text
        OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_issue_' || NEW.kind
        OR NEW.kind NOT IN ('approve','apply','reject') OR (NEW.kind = 'reject') <> (NEW.reason ~ '[^[:space:]]')
        OR NEW.digest IS DISTINCT FROM tokens_register_issue_decision_digest(proposal.uuid, NEW.kind, principal, NEW.appointment_id, NEW.reason)
        OR NOT tokens_register_appointment_current(NEW.appointment_id, proposal.company_id, principal, CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END, clock_timestamp())
        OR (NEW.kind <> 'reject' AND NOT tokens_register_issue_ready(proposal))
        OR (NEW.kind = 'approve' AND tokens_register_issue_approved(proposal.uuid, clock_timestamp()))
        OR (NEW.kind = 'apply' AND NOT tokens_register_issue_approved(proposal.uuid, clock_timestamp())) THEN
        RAISE EXCEPTION 'Grant decisions bind exact current personal authority and source' USING ERRCODE = '23514';
    END IF;
    NEW.decided_at := clock_timestamp();
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_company_issue_entry()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE execution tokens_shareissuanceexecution; proposal tokens_registerinstruction;
BEGIN
    IF NEW.kind <> 'issue' THEN RETURN NEW; END IF;
    SELECT * INTO execution FROM tokens_shareissuanceexecution WHERE issuance_id = NEW.operation_id AND source_instruction_id IS NOT NULL;
    IF execution.uuid IS NULL THEN RETURN NEW; END IF;
    SELECT * INTO proposal FROM tokens_registerinstruction WHERE uuid = execution.source_instruction_id;
    IF execution.status <> 'executed' OR proposal.status <> 'applied' OR execution.finalized_receipt IS NULL
        OR NEW.recorded_by_id IS DISTINCT FROM proposal.reviewed_by_id OR NEW.corrects_id IS NOT NULL
        OR NEW.effective_on IS DISTINCT FROM (clock_timestamp() AT TIME ZONE 'UTC')::date
        OR NEW.changes IS DISTINCT FROM jsonb_build_array(jsonb_build_object('member', proposal.member_id, 'shares', execution.intent->>'amount'))
        OR NOT EXISTS (SELECT 1 FROM tokens_shareregister register WHERE register.uuid = NEW.register_id AND register.token_id = execution.token_id
            AND register.company_id = execution.company_id AND register.uuid::text = proposal.snapshot->'register'->>'uuid') THEN
        RAISE EXCEPTION 'Finalised company issue retains its original member, journal and actual entry day' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_company_issue_execution()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE proposal tokens_registerinstruction;
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.source_instruction_id IS DISTINCT FROM OLD.source_instruction_id THEN
        RAISE EXCEPTION 'Retain the original company issue execution source' USING ERRCODE = '23514';
    END IF;

    IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND OLD.status = 'failed' AND NEW.status = 'queued') THEN
        PERFORM 1 FROM tokens_sharetoken WHERE uuid = NEW.token_id FOR UPDATE;
        PERFORM 1 FROM tokens_shareregister WHERE token_id = NEW.token_id FOR UPDATE;
        SELECT * INTO proposal FROM tokens_registerinstruction WHERE uuid = NEW.source_instruction_id;
        IF proposal.uuid IS NULL OR NEW.authority <> 'company' OR NOT tokens_register_issue_source_current(proposal.uuid)
            OR proposal.request_id IS DISTINCT FROM NEW.request_id OR proposal.company_id IS DISTINCT FROM NEW.company_id
            OR proposal.token_id IS DISTINCT FROM NEW.token_id OR proposal.intent IS DISTINCT FROM NEW.intent OR proposal.reviewed_by_id IS DISTINCT FROM NEW.executed_by_id
            OR (TG_OP = 'INSERT' AND (current_setting('app.company_operation', true) IS DISTINCT FROM 'register_issue_apply'
                OR current_setting('app.company_id', true) IS DISTINCT FROM proposal.company_id::text
                OR current_setting('app.user_id', true) IS DISTINCT FROM proposal.reviewed_by_id::text)) THEN
            RAISE EXCEPTION 'Fresh corporate issuance requires its exact current original company admission' USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_company_pause()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE principal bigint;
BEGIN
    IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Retain company pause sources' USING ERRCODE = '23514'; END IF;
    principal := NULLIF(current_setting('app.user_id',true),'')::bigint;
    IF current_user NOT IN (__OPERATOR__,__MIGRATE__) OR principal IS NULL OR current_setting('app.company_id',true) IS DISTINCT FROM NEW.company_id::text THEN
        RAISE EXCEPTION 'Pause sources require a bounded current personal company command' USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'INSERT' THEN
        IF current_setting('app.company_operation',true) IS DISTINCT FROM 'register_pause_prepare'
            OR NEW.submitted_by_id IS DISTINCT FROM principal OR NEW.status <> 'submitted'
            OR NEW.reviewed_by_id IS NOT NULL OR NEW.reviewed_at IS NOT NULL OR NEW.approval_decision_id IS NOT NULL OR NEW.rejection_reason <> ''
            OR NOT tokens_register_appointment_current(NEW.preparing_appointment_id,NEW.company_id,principal,'prepare',clock_timestamp())
            OR NOT tokens_register_pause_ready(NEW)
            OR EXISTS (SELECT 1 FROM tokens_pausechange WHERE uuid = NEW.uuid) THEN
            RAISE EXCEPTION 'Pause preparation binds its exact current terms and company evidence' USING ERRCODE = '23514';
        END IF;
    ELSE
        IF OLD.status <> 'submitted' OR NEW.status NOT IN ('applied','rejected') OR NEW.reviewed_by_id IS DISTINCT FROM principal OR NEW.reviewed_at IS NULL
            OR current_setting('app.company_operation',true) IS DISTINCT FROM 'register_pause_' || (CASE NEW.status WHEN 'applied' THEN 'apply' ELSE 'reject' END)
            OR (to_jsonb(NEW) - ARRAY['status','approval_decision_id','reviewed_by_id','reviewed_at','rejection_reason','updated_at']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status','approval_decision_id','reviewed_by_id','reviewed_at','rejection_reason','updated_at'])
            OR NOT EXISTS (SELECT 1 FROM tokens_registerpausechangedecision decision WHERE decision.pause_change_id = NEW.uuid
                AND decision.decided_by_id = principal AND decision.decided_at = NEW.reviewed_at AND decision.kind = CASE NEW.status WHEN 'applied' THEN 'apply' ELSE 'reject' END)
            OR (NEW.status = 'applied' AND (NEW.rejection_reason <> '' OR NEW.approval_decision_id IS DISTINCT FROM tokens_register_pause_approval(NEW.uuid,clock_timestamp()) OR NOT tokens_register_pause_ready(NEW)))
            OR (NEW.status = 'rejected' AND (NEW.rejection_reason !~ '[^[:space:]]' OR NEW.approval_decision_id IS NOT NULL)) THEN
            RAISE EXCEPTION 'Pause source retains its exact immutable decision and outcome' USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_company_pause_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE proposal tokens_registerpausechange; principal bigint;
BEGIN
    IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'Retain append-only pause decisions' USING ERRCODE = '23514'; END IF;
    SELECT * INTO proposal FROM tokens_registerpausechange WHERE uuid = NEW.pause_change_id FOR UPDATE;
    principal := NULLIF(current_setting('app.user_id',true),'')::bigint;
    IF current_user NOT IN (__OPERATOR__,__MIGRATE__) OR proposal.uuid IS NULL OR proposal.status <> 'submitted'
        OR NEW.decided_by_id IS DISTINCT FROM principal OR current_setting('app.company_id',true) IS DISTINCT FROM proposal.company_id::text
        OR current_setting('app.company_operation',true) IS DISTINCT FROM 'register_pause_' || NEW.kind
        OR NEW.digest IS DISTINCT FROM tokens_register_pause_decision_digest(proposal.uuid,NEW.kind,NEW.decided_by_id,NEW.appointment_id,NEW.reason)
        OR NOT tokens_register_appointment_current(NEW.appointment_id,proposal.company_id,principal,CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END,clock_timestamp())
        OR (NEW.kind = 'reject' AND NEW.reason !~ '[^[:space:]]')
        OR (NEW.kind <> 'reject' AND (NEW.reason <> '' OR NOT tokens_register_pause_ready(proposal)))
        OR (NEW.kind = 'approve' AND tokens_register_pause_approved(proposal.uuid,clock_timestamp()))
        OR (NEW.kind = 'apply' AND NOT tokens_register_pause_approved(proposal.uuid,clock_timestamp())) THEN
        RAISE EXCEPTION 'Pause decision requires its exact current personal mandate and terms' USING ERRCODE = '23514';
    END IF;
    NEW.decided_at := clock_timestamp();
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_company_pause_execution()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE proposal tokens_registerpausechange;
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.source_pause_id IS DISTINCT FROM OLD.source_pause_id THEN
        RAISE EXCEPTION 'Retain the original pause source association' USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'INSERT' THEN
        SELECT * INTO proposal FROM tokens_registerpausechange WHERE uuid = NEW.source_pause_id;
        IF proposal.uuid IS NULL OR NOT tokens_register_pause_source_current(proposal.uuid)
            OR proposal.uuid IS DISTINCT FROM NEW.uuid OR proposal.token_id IS DISTINCT FROM NEW.token_id OR proposal.company_id IS DISTINCT FROM NEW.company_id
            OR NEW.authority <> 'company' OR proposal.paused IS DISTINCT FROM NEW.paused OR proposal.intent IS DISTINCT FROM NEW.intent
            OR proposal.reviewed_by_id IS DISTINCT FROM NEW.initiated_by_id OR NEW.status <> 'pending' OR NEW.completed_at IS NOT NULL
            OR current_setting('app.company_operation',true) IS DISTINCT FROM 'register_pause_apply'
            OR current_setting('app.company_id',true) IS DISTINCT FROM proposal.company_id::text OR current_setting('app.user_id',true) IS DISTINCT FROM proposal.reviewed_by_id::text THEN
            RAISE EXCEPTION 'Fresh pause admission requires the exact original company source' USING ERRCODE = '23514';
        END IF;
    ELSE
        IF NEW.source_pause_id IS NOT NULL AND OLD.status = 'pending' AND NEW.status IN ('executing','observed') AND NOT tokens_register_pause_source_current(NEW.source_pause_id) THEN
            RAISE EXCEPTION 'Unsigned pause observation or execution requires current company authority' USING ERRCODE = '23514';
        END IF;
        IF NEW.source_pause_id IS NOT NULL AND NEW.status = 'failed' AND OLD.status <> 'failed' AND NEW.operation_id IS NULL
            AND NOT tokens_register_pause_source_lapsed(NEW.source_pause_id) THEN
            RAISE EXCEPTION 'Unsigned source retirement requires actual consumed appointment revocation or expiry' USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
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
        AND NOT (NEW.kind = 'issue' AND EXISTS (SELECT 1 FROM tokens_registerimport source JOIN tokens_sharetoken token ON token.uuid = source.token_id
            WHERE source.token_id = token_uuid AND source.status = 'applied' AND NULLIF(token.contract_address, '') IS NULL)) THEN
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
        RAISE EXCEPTION 'A non-tokenised grant entry requires its exact current company application' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_issuance_finalized_receipt()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    journal blockchain_blockchaintransaction%ROWTYPE;
    evidence jsonb;
    policy jsonb;
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.finalized_receipt IS NOT NULL THEN
            RAISE EXCEPTION 'Fresh issuance executions cannot claim finalized receipt evidence';
        END IF;
        RETURN NEW;
    END IF;
    IF OLD.finalized_receipt IS NOT NULL OR OLD.status = 'executed' THEN
        IF NEW.finalized_receipt IS DISTINCT FROM OLD.finalized_receipt THEN
            RAISE EXCEPTION 'Completed issuances retain their recorded finality evidence';
        END IF;
        RETURN NEW;
    END IF;
    IF NEW.status <> 'executed' THEN
        IF NEW.finalized_receipt IS NOT NULL THEN
            RAISE EXCEPTION 'Issuance finality evidence belongs to its completion';
        END IF;
        RETURN NEW;
    END IF;
    IF NEW.finalized_receipt IS NULL THEN
        RAISE EXCEPTION 'A completed issuance requires finalized receipt evidence';
    END IF;
    evidence := NEW.finalized_receipt;
    IF jsonb_typeof(evidence) IS DISTINCT FROM 'object'
        OR NOT (evidence ?& ARRAY['block_number', 'block_hash', 'gas_used', 'policy'])
        OR evidence - ARRAY['block_number', 'block_hash', 'gas_used', 'policy', 'transaction_index'] <> '{}'::jsonb THEN
        RAISE EXCEPTION 'Issuance finality evidence requires its exact block, gas and policy';
    END IF;
    IF jsonb_typeof(evidence->'block_number') IS DISTINCT FROM 'number'
        OR evidence->>'block_number' !~ '^(0|[1-9][0-9]*)$'
        OR jsonb_typeof(evidence->'gas_used') IS DISTINCT FROM 'number'
        OR evidence->>'gas_used' !~ '^(0|[1-9][0-9]*)$'
        OR jsonb_typeof(evidence->'block_hash') IS DISTINCT FROM 'string'
        OR evidence->>'block_hash' !~ '^0x[0-9a-f]{64}$'
        OR (evidence->>'block_number')::numeric > 9223372036854775807
        OR (evidence->>'gas_used')::numeric > 9223372036854775807 THEN
        RAISE EXCEPTION 'Issuance finality evidence requires exact nonnegative quantities and a block hash';
    END IF;
    IF evidence ? 'transaction_index' AND (
        jsonb_typeof(evidence->'transaction_index') IS DISTINCT FROM 'number'
        OR evidence->>'transaction_index' !~ '^(0|[1-9][0-9]{0,6})$') THEN
        RAISE EXCEPTION 'Finalized receipt evidence requires an exact transaction index';
    END IF;
    policy := evidence->'policy';
    IF jsonb_typeof(policy) IS DISTINCT FROM 'object' OR policy->'version' IS DISTINCT FROM '1'::jsonb
        OR NOT (policy ? 'mode') THEN
        RAISE EXCEPTION 'Issuance finality evidence requires an approved policy shape';
    END IF;
    IF policy->>'mode' = 'finalized' THEN
        IF policy - ARRAY['version', 'mode'] <> '{}'::jsonb THEN
            RAISE EXCEPTION 'Issuance finality evidence requires an exact finalized policy';
        END IF;
    ELSIF policy->>'mode' = 'depth' THEN
        IF jsonb_typeof(policy->'depth') IS DISTINCT FROM 'number'
            OR policy->>'depth' !~ '^[1-9][0-9]*$'
            OR policy - ARRAY['version', 'mode', 'depth'] <> '{}'::jsonb
            OR (policy->>'depth')::numeric > 9223372036854775807 THEN
            RAISE EXCEPTION 'Issuance finality evidence requires an exact positive depth policy';
        END IF;
    ELSE
        RAISE EXCEPTION 'Issuance finality evidence requires an approved policy mode';
    END IF;
    SELECT * INTO journal FROM blockchain_blockchaintransaction WHERE uuid = NEW.transaction_id;
    IF OLD.status <> 'executing' OR NEW.transaction_id IS NULL OR journal.uuid IS NULL
        OR journal.related_model <> 'tokens.ShareIssuanceRequest'
        OR journal.related_uuid IS DISTINCT FROM NEW.request_id
        OR journal.tx_type <> 'token_mint' OR journal.status <> 'confirmed'
        OR coalesce(journal.tx_hash, '') = ''
        OR journal.block_number IS DISTINCT FROM (evidence->>'block_number')::bigint
        OR journal.gas_used IS DISTINCT FROM (evidence->>'gas_used')::bigint
        OR lower(coalesce(journal.block_hash, '')) IS DISTINCT FROM evidence->>'block_hash' THEN
        RAISE EXCEPTION 'Finality evidence belongs to the original confirmed mint journal';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_issuance_review()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF EXISTS (SELECT 1 FROM tokens_registerinstruction proposal WHERE proposal.request_id = NEW.uuid AND proposal.preparing_appointment_id IS NOT NULL) THEN
        IF TG_OP = 'UPDATE' AND ROW(NEW.uuid, NEW.created_at, NEW.dispatch_id, NEW.company_id, NEW.token_id, NEW.amount,
            NEW.recipient_address, NEW.recipient_name, NEW.issuance_type, NEW.reason, NEW.submitted_by_id, NEW.submitted_at,
            NEW.dilution_percentage, NEW.review_notes) IS DISTINCT FROM ROW(OLD.uuid, OLD.created_at, OLD.dispatch_id,
            OLD.company_id, OLD.token_id, OLD.amount, OLD.recipient_address, OLD.recipient_name, OLD.issuance_type, OLD.reason,
            OLD.submitted_by_id, OLD.submitted_at, OLD.dilution_percentage, OLD.review_notes) THEN
            RAISE EXCEPTION 'Prepared company grant request terms and original actor are immutable' USING ERRCODE = '23514';
        END IF;
        IF TG_OP = 'UPDATE' AND (ROW(NEW.reviewed_by_id, NEW.reviewed_at, NEW.rejection_reason)
            IS DISTINCT FROM ROW(OLD.reviewed_by_id, OLD.reviewed_at, OLD.rejection_reason)
            OR (OLD.status = 'under_review' AND NEW.status IS DISTINCT FROM OLD.status)) AND NOT EXISTS (
            SELECT 1 FROM tokens_registerinstruction proposal JOIN tokens_registerinstructiondecision decision ON decision.instruction_id = proposal.uuid
            WHERE proposal.request_id = NEW.uuid AND decision.decided_by_id = NEW.reviewed_by_id AND decision.decided_at = NEW.reviewed_at
                AND decision.kind = (CASE NEW.status WHEN 'approved' THEN 'apply' WHEN 'rejected' THEN 'reject' ELSE '' END)
                AND current_setting('app.company_operation', true) = 'register_issue_' || decision.kind
                AND current_setting('app.user_id', true) = decision.decided_by_id::text
                AND (NEW.status <> 'rejected' OR NEW.rejection_reason = decision.reason)
                AND tokens_register_appointment_current(decision.appointment_id, proposal.company_id, decision.decided_by_id,
                    CASE decision.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END, clock_timestamp())) THEN
            RAISE EXCEPTION 'Request review requires its exact company grant decision' USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
    END IF;
    IF NEW.status = 'approved' AND (TG_OP = 'INSERT' OR OLD.status IN ('draft','submitted','under_review')) THEN
        RAISE EXCEPTION 'Fresh approval requires its retained company decision' USING ERRCODE = '23514';
    END IF;
    IF current_user = __APP__ AND (
        (TG_OP = 'INSERT' AND (NEW.status NOT IN ('draft', 'submitted') OR NEW.reviewed_by_id IS NOT NULL
            OR NEW.reviewed_at IS NOT NULL OR NEW.review_notes <> '' OR NEW.rejection_reason <> ''))
        OR (TG_OP = 'UPDATE' AND (
            (NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('under_review', 'approved', 'rejected'))
            OR ROW(NEW.reviewed_by_id, NEW.reviewed_at, NEW.review_notes, NEW.rejection_reason)
                IS DISTINCT FROM ROW(OLD.reviewed_by_id, OLD.reviewed_at, OLD.review_notes, OLD.rejection_reason)))
    ) THEN
        RAISE EXCEPTION 'Only operator review may decide an issuance request' USING ERRCODE = '23514';
    END IF;
    IF NEW.status = 'approved' AND (TG_OP = 'INSERT' OR OLD.status IN ('draft', 'submitted', 'under_review'))
        AND NOT EXISTS (SELECT 1 FROM authentication_customuser
            WHERE id = NEW.reviewed_by_id AND is_active AND is_staff) THEN
        RAISE EXCEPTION 'An issuance approval requires an active staff reviewer' USING ERRCODE = '23514';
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

CREATE OR REPLACE FUNCTION public.tokens_guard_pause_projection()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
    IF current_user IN (__OPERATOR__,__MIGRATE__) AND current_setting('app.company_operation',true) = 'register_pause_project' THEN
        IF OLD.status IS DISTINCT FROM NEW.status AND NOT EXISTS (SELECT 1 FROM tokens_pausechange execution
            WHERE execution.token_id = NEW.uuid AND execution.company_id = NEW.company_id
                AND execution.company_id::text = current_setting('app.company_id',true)
                AND execution.initiated_by_id::text = current_setting('app.user_id',true)
                AND execution.source_pause_id IS NOT NULL AND execution.authority = 'company'
                AND execution.chain_id IN (31337,84532) AND execution.contract_address = lower(NEW.contract_address)
                AND execution.completed_at IS NULL AND execution.status IN ('observed','confirmed')
                AND execution.paused = (NEW.status = 'paused') AND NEW.status IN ('deployed','paused')) THEN
            RAISE EXCEPTION 'Company pause projection requires its original observed or confirmed outcome' USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_acknowledgement()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
    acknowledged tokens_registerreconciliation;
    principal bigint;
    issuer uuid;
    at_time timestamptz;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    IF TG_OP <> 'INSERT' THEN
        RAISE EXCEPTION 'Retain register acknowledgements as recorded' USING ERRCODE = '23514';
    END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    at_time := clock_timestamp();
    SELECT company_id INTO issuer FROM tokens_sharetoken WHERE uuid = NEW.token_id;
    PERFORM 1 FROM companies_company WHERE uuid = issuer FOR UPDATE;
    PERFORM 1 FROM tokens_sharetoken WHERE uuid = NEW.token_id FOR UPDATE;
    SELECT * INTO acknowledged FROM tokens_registerreconciliation WHERE uuid = NEW.reconciliation_id;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__)
        OR NEW.acknowledged_by_id IS DISTINCT FROM principal
        OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_discrepancy_acknowledge'
        OR current_setting('app.company_id', true) IS DISTINCT FROM issuer::text
        OR NEW.idempotency_key IS NULL
        OR NOT tokens_register_appointment_current(NEW.appointment_id, issuer, principal, 'approve', at_time)
        OR EXISTS (SELECT 1 FROM tokens_registerreconciliation later
            WHERE later.token_id = acknowledged.token_id
                AND (later.created_at, later.uuid) > (acknowledged.created_at, acknowledged.uuid))
        OR acknowledged.token_id IS DISTINCT FROM NEW.token_id
        OR COALESCE(NEW.discrepancy->>'kind', '') NOT IN ('unrecognised_transfer', 'member', 'unlinked', 'supply')
        OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(acknowledged.discrepancies) item
            WHERE item = NEW.discrepancy)
        OR NEW.reason !~ '[^[:space:]]'
    THEN
        RAISE EXCEPTION 'A current company approver acknowledges one exact current discrepancy, with a reason'
            USING ERRCODE = '23514';
    END IF;
    NEW.created_at := at_time;
    NEW.updated_at := at_time;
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

CREATE OR REPLACE FUNCTION public.tokens_guard_register_deployment()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE principal bigint;
BEGIN
    IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Retain company deployment sources' USING ERRCODE = '23514'; END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL
        OR current_setting('app.company_id', true) IS DISTINCT FROM NEW.company_id::text THEN
        RAISE EXCEPTION 'Deployment sources require a bounded current company command' USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'INSERT' THEN
        IF current_setting('app.company_operation', true) IS DISTINCT FROM 'register_deployment_prepare'
            OR NEW.submitted_by_id IS DISTINCT FROM principal OR NEW.status <> 'submitted'
            OR NEW.reviewed_by_id IS NOT NULL OR NEW.reviewed_at IS NOT NULL OR NEW.rejection_reason <> ''
            OR NEW.approval_decision_id IS NOT NULL OR NEW.deployment_id IS NOT NULL
            OR NOT tokens_register_appointment_current(NEW.preparing_appointment_id, NEW.company_id, principal, 'prepare', clock_timestamp())
            OR NOT tokens_register_deployment_ready(NEW, true) THEN
            RAISE EXCEPTION 'Preparation requires exact empty-class terms and company authority' USING ERRCODE = '23514';
        END IF;
    ELSE
        IF OLD.status <> 'submitted' OR NEW.status NOT IN ('applied', 'rejected') OR NEW.reviewed_at IS NULL
            OR NEW.reviewed_by_id IS DISTINCT FROM principal
            OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_deployment_' || (CASE NEW.status WHEN 'applied' THEN 'apply' ELSE 'reject' END)
            OR (to_jsonb(NEW) - ARRAY['status', 'approval_decision_id', 'deployment_id', 'reviewed_by_id', 'reviewed_at', 'rejection_reason', 'updated_at'])
                IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status', 'approval_decision_id', 'deployment_id', 'reviewed_by_id', 'reviewed_at', 'rejection_reason', 'updated_at'])
            OR NOT EXISTS (SELECT 1 FROM tokens_registerdeploymentdecision decision WHERE decision.register_deployment_id = NEW.uuid
                AND decision.decided_by_id = principal AND decision.decided_at = NEW.reviewed_at
                AND decision.kind = CASE NEW.status WHEN 'applied' THEN 'apply' ELSE 'reject' END
                AND (NEW.status = 'applied' OR decision.reason = NEW.rejection_reason))
            OR (NEW.status = 'applied' AND (NEW.deployment_id IS NULL OR NEW.rejection_reason <> ''
                OR NEW.approval_decision_id IS DISTINCT FROM tokens_register_deployment_approval(NEW.uuid, clock_timestamp())
                OR NOT tokens_register_deployment_ready(NEW, false)))
            OR (NEW.status = 'rejected' AND (NEW.deployment_id IS NOT NULL OR NEW.approval_decision_id IS NOT NULL
                OR NEW.rejection_reason !~ '[^[:space:]]')) THEN
            RAISE EXCEPTION 'Deployment sources are immutable except for their exact company outcome' USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_deployment_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE principal bigint; proposal tokens_registerdeployment; at_time timestamptz;
BEGIN
    IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'Deployment decisions are append-only' USING ERRCODE = '23514'; END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    at_time := clock_timestamp();
    SELECT * INTO proposal FROM tokens_registerdeployment WHERE uuid = NEW.register_deployment_id;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL OR proposal.uuid IS NULL
        OR current_setting('app.company_id', true) IS DISTINCT FROM proposal.company_id::text
        OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_deployment_' || NEW.kind
        OR NEW.decided_by_id IS DISTINCT FROM principal OR proposal.status <> 'submitted'
        OR NEW.kind NOT IN ('approve', 'apply', 'reject') OR (NEW.kind = 'reject') <> (NEW.reason ~ '[^[:space:]]')
        OR NEW.digest IS DISTINCT FROM tokens_register_deployment_decision_digest(proposal.uuid, NEW.kind, principal, NEW.appointment_id, NEW.reason)
        OR NOT tokens_register_appointment_current(NEW.appointment_id, proposal.company_id, principal,
            CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END, at_time)
        OR (NEW.kind = 'approve' AND tokens_register_deployment_approved(proposal.uuid, at_time))
        OR (NEW.kind = 'apply' AND NOT tokens_register_deployment_approved(proposal.uuid, at_time))
        OR (NEW.kind <> 'reject' AND NOT tokens_register_deployment_ready(proposal, true)) THEN
        RAISE EXCEPTION 'Deployment decisions require exact current authority and frozen terms' USING ERRCODE = '23514';
    END IF;
    NEW.decided_at := at_time; NEW.created_at := at_time; NEW.updated_at := at_time;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_entry()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    head tokens_shareregister;
    deployment_source tokens_registerdeployment;
    deployment_journal tokens_tokendeployment;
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
    SELECT proposal.* INTO deployment_source FROM tokens_registerdeployment proposal JOIN tokens_sharetoken token
        ON token.uuid = proposal.token_id AND token.deployment_id = proposal.deployment_id
        WHERE token.uuid = head.token_id AND proposal.status = 'applied';
    IF deployment_source.uuid IS NOT NULL THEN
        SELECT journal.* INTO deployment_journal FROM tokens_tokendeployment journal
            JOIN tokens_sharetoken token ON token.uuid = journal.token_id
            JOIN blockchain_outgoingoperation operation ON operation.uuid = journal.operation_id
            JOIN blockchain_signedattempt attempt ON attempt.uuid = operation.current_attempt_id
            JOIN blockchain_blockchaintransaction transaction ON transaction.uuid = journal.transaction_id
            WHERE journal.source_deployment_id = deployment_source.uuid AND journal.uuid = deployment_source.deployment_id
                AND journal.token_id = head.token_id AND journal.company_id = head.company_id
                AND NOT journal.attribution_required AND journal.projected_at IS NOT NULL
                AND operation.status = 'confirmed' AND transaction.status = 'confirmed'
                AND transaction.uuid = token.deployment_transaction_id AND transaction.tx_hash = token.deployment_tx_hash
                AND attempt.tx_hash = transaction.tx_hash AND attempt.claim_id = operation.claim_id
                AND operation.block_number = transaction.block_number AND operation.block_hash = transaction.block_hash
                AND lower(journal.contract_address) = lower(token.contract_address) AND journal.contract_address <> '';
        IF deployment_journal.uuid IS NULL THEN
            RAISE EXCEPTION 'An admitted deployment freezes its empty register until original projection' USING ERRCODE = '23514';
        END IF;
        IF NEW.kind = 'opening' AND NOT EXISTS (
            SELECT 1 FROM tokens_registeropening opening JOIN tokens_registeropeningdecision decision
                ON decision.register_opening_id = opening.uuid AND decision.kind = 'apply'
            JOIN blockchain_blockchaintransaction transaction ON transaction.uuid = deployment_journal.transaction_id
            WHERE opening.uuid = NEW.operation_id AND opening.token_id = head.token_id AND opening.company_id = head.company_id
                AND opening.status = 'submitted' AND opening.preparing_appointment_id IS NOT NULL
                AND current_setting('app.company_operation', true) = 'register_opening_apply'
                AND current_setting('app.company_id', true) = head.company_id::text
                AND decision.decided_by_id = NEW.recorded_by_id
                AND decision.decided_by_id::text = current_setting('app.user_id', true)
                AND tokens_register_opening_approved(opening.uuid, clock_timestamp())
                AND tokens_register_appointment_current(decision.appointment_id, head.company_id, NEW.recorded_by_id, 'apply', clock_timestamp())
                AND opening.boundary->>'deployment' = deployment_journal.uuid::text
                AND lower(opening.boundary->>'contract_address') = lower(deployment_journal.contract_address)
                AND opening.boundary->>'deployment_transaction' = transaction.tx_hash
                AND (opening.boundary->>'deployment_block')::bigint = transaction.block_number
                AND opening.boundary->>'deployment_hash' = transaction.block_hash
                AND (opening.boundary->>'chain_id')::bigint = (deployment_journal.intent->>'chain_id')::bigint
        ) THEN RAISE EXCEPTION 'A company deployment requires its genuine original chain opening' USING ERRCODE = '23514'; END IF;
    END IF;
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
            OR (opening.uuid IS NULL AND (EXISTS (SELECT 1 FROM tokens_shareissuancerequest r
                WHERE r.token_id = NEW.token_id AND r.status IN ('approved', 'executing', 'executed', 'failed'))
                OR EXISTS (SELECT 1 FROM tokens_registerinstruction i
                    WHERE i.token_id = NEW.token_id AND i.status = 'applied')))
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
                AND e.uuid <> opening.uuid)
            OR (EXISTS (SELECT 1 FROM tokens_shareissuancerequest r
                WHERE r.token_id = NEW.token_id AND r.status IN ('approved', 'executing', 'executed', 'failed'))
                OR EXISTS (SELECT 1 FROM tokens_registerinstruction i
                    WHERE i.token_id = NEW.token_id AND i.status = 'applied'))))
        THEN
            RAISE EXCEPTION 'An opening import must record exactly the register''s only entry, with nothing approved'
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
DECLARE
    owner bigint;
    item_count bigint;
    principal bigint;
    authority_copy tokens_registerevidence;
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Retain register instructions and their authority evidence' USING ERRCODE = '23514';
    END IF;
    IF NEW.preparing_appointment_id IS NOT NULL THEN RETURN NEW; END IF;
    IF TG_OP = 'INSERT' AND NEW.kind = 'issue' AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(NEW.items) item JOIN tokens_shareissuancerequest request
            ON request.uuid::text = item->>'request' WHERE request.status IN ('draft','submitted','under_review')) THEN
        RAISE EXCEPTION 'New grants require their retained company decision' USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'INSERT' THEN
        IF jsonb_typeof(NEW.items) IS DISTINCT FROM 'array' THEN
            RAISE EXCEPTION 'Register instructions require exact current intent and the company''s own evidence'
                USING ERRCODE = '23514';
        END IF;
        principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
        SELECT owner_id INTO owner FROM companies_company WHERE uuid = NEW.company_id FOR KEY SHARE;
        SELECT * INTO authority_copy FROM tokens_registerevidence WHERE uuid = NEW.authority_evidence_id;
        SELECT count(*) INTO item_count FROM jsonb_array_elements(NEW.items);
        IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL
            OR NEW.submitted_by_id IS DISTINCT FROM principal
            OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_instruction_submit'
            OR current_setting('app.company_id', true) IS DISTINCT FROM NEW.company_id::text
            OR NEW.status <> 'submitted' OR NEW.reviewed_by_id IS NOT NULL OR NEW.reviewed_at IS NOT NULL
            OR NEW.rejection_reason <> '' OR owner IS DISTINCT FROM NEW.submitted_by_id OR NEW.kind <> 'issue'
            OR NOT companies_locked_administration(NEW.company_id)
            OR NOT EXISTS (SELECT 1 FROM tokens_sharetoken t WHERE t.uuid = NEW.token_id
                AND t.company_id = NEW.company_id)
            OR length(btrim(NEW.approving_director)) = 0
            OR length(btrim(NEW.authority_reference)) = 0 OR length(btrim(NEW.reason)) = 0
            OR NEW.file !~ ('^companies/' || NEW.company_id || '/register-instructions/' || NEW.uuid
                || '/[0-9a-f-]{36}[.]bin$')
            OR NEW.source_document IS NOT NULL
            OR authority_copy.uuid IS NULL OR authority_copy.company_id <> NEW.company_id
            OR authority_copy.kind <> 'authority' OR authority_copy.uploaded_by_id <> NEW.submitted_by_id
            OR NEW.evidence_fingerprint IS DISTINCT FROM authority_copy.sha256
            OR NEW.evidence_snapshot IS DISTINCT FROM tokens_register_evidence_snapshot(authority_copy)
            OR item_count = 0
            OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.items) item
                WHERE NEW.kind = 'issue' AND (jsonb_typeof(item) IS DISTINCT FROM 'object'
                OR (SELECT count(*) FROM jsonb_object_keys(item)) <> 3
                OR jsonb_typeof(item->'request') IS DISTINCT FROM 'string'
                OR item->>'request' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                OR jsonb_typeof(item->'recipient') IS DISTINCT FROM 'string'
                OR item->>'recipient' !~ '^0x[0-9a-fA-F]{40}$'
                OR jsonb_typeof(item->'amount') IS DISTINCT FROM 'string'
                OR item->>'amount' !~ '^[1-9][0-9]{0,77}$'
                OR NOT EXISTS (SELECT 1 FROM tokens_shareissuancerequest r
                    WHERE r.uuid = (item->>'request')::uuid AND r.token_id = NEW.token_id
                    AND r.company_id = NEW.company_id)))
            OR item_count <> (SELECT count(DISTINCT item->>'request') FROM jsonb_array_elements(NEW.items) item)
        THEN
            RAISE EXCEPTION 'Register instructions require exact current intent and the company''s own evidence'
                USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
    END IF;
    IF current_user = __APP__ OR OLD.status <> 'submitted' OR NEW.status NOT IN ('applied', 'rejected')
        OR (to_jsonb(NEW) - ARRAY['status', 'reviewed_by_id', 'reviewed_at', 'rejection_reason', 'updated_at'])
            IS DISTINCT FROM
            (to_jsonb(OLD) - ARRAY['status', 'reviewed_by_id', 'reviewed_at', 'rejection_reason', 'updated_at'])
        OR NEW.reviewed_at IS NULL OR NOT EXISTS (
            SELECT 1 FROM authentication_customuser WHERE id = NEW.reviewed_by_id AND is_active AND is_staff
        ) THEN
        RAISE EXCEPTION 'Only operator review may decide an immutable register instruction' USING ERRCODE = '23514';
    END IF;
    IF NEW.status = 'applied' AND EXISTS (SELECT 1 FROM tokens_registerimport i
        JOIN tokens_shareregister r ON r.token_id = i.token_id
        JOIN tokens_registerentry e ON e.register_id = r.uuid AND e.operation_id = i.uuid AND e.kind = 'opening'
        WHERE i.status = 'applied' AND i.token_id = NEW.token_id) THEN
        RAISE EXCEPTION 'A share class opened by an import takes no register instruction until it is on chain'
            USING ERRCODE = '23514';
    END IF;
    IF NEW.status = 'applied' THEN
        IF NEW.kind <> 'issue' THEN
            RAISE EXCEPTION 'Only an issue instruction may be applied' USING ERRCODE = '23514';
        END IF;
        IF NEW.rejection_reason <> '' OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.items) item
            WHERE item ? 'request' AND NOT EXISTS (SELECT 1 FROM tokens_shareissuancerequest r
                WHERE r.uuid = (item->>'request')::uuid AND r.status IN ('approved', 'executing', 'executed', 'failed')))
        THEN
            RAISE EXCEPTION 'Application must approve every listed issuance request' USING ERRCODE = '23514';
        END IF;
    ELSIF length(btrim(NEW.rejection_reason)) = 0 THEN
        RAISE EXCEPTION 'Rejection requires a reason' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_link_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
    principal bigint;
    at_time timestamptz;
    proposal tokens_registerwalletlink;
BEGIN
    IF TG_OP <> 'INSERT' THEN
        RAISE EXCEPTION 'Register wallet link decisions are append-only' USING ERRCODE = '23514';
    END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    at_time := clock_timestamp();
    SELECT * INTO proposal FROM tokens_registerwalletlink WHERE uuid = NEW.register_wallet_link_id;
    PERFORM 1 FROM companies_company WHERE uuid = proposal.company_id FOR UPDATE;
    SELECT * INTO proposal FROM tokens_registerwalletlink WHERE uuid = NEW.register_wallet_link_id FOR UPDATE;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL OR proposal.uuid IS NULL
        OR NEW.decided_by_id IS DISTINCT FROM principal
        OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_link_' || NEW.kind
        OR current_setting('app.company_id', true) IS DISTINCT FROM proposal.company_id::text
        OR proposal.status <> 'submitted' OR NEW.kind NOT IN ('approve', 'apply', 'reject')
        OR (NEW.kind = 'reject') <> (NEW.reason ~ '[^[:space:]]')
        OR (NEW.kind <> 'reject' AND proposal.preparing_appointment_id IS NULL)
        OR NEW.digest IS DISTINCT FROM tokens_register_link_decision_digest(proposal.uuid, NEW.kind, principal,
            NEW.appointment_id, NEW.reason)
        OR NOT tokens_register_appointment_current(NEW.appointment_id, proposal.company_id, principal,
            CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END, at_time)
        OR (NEW.kind = 'approve' AND tokens_register_link_approved(proposal.uuid, at_time))
        OR (NEW.kind = 'apply' AND NOT tokens_register_link_approved(proposal.uuid, at_time))
    THEN
        RAISE EXCEPTION 'Register wallet link decisions need the exact current company authority'
            USING ERRCODE = '23514';
    END IF;
    NEW.decided_at := at_time;
    NEW.created_at := at_time;
    NEW.updated_at := at_time;
    RETURN NEW;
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

CREATE OR REPLACE FUNCTION public.tokens_guard_register_member_wallet()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF TG_OP <> 'INSERT' THEN
        RAISE EXCEPTION 'Register wallet links are immutable identity records' USING ERRCODE = '23514';
    END IF;
    IF NEW.address !~ '^0x[0-9a-fA-F]{40}$'
        OR NOT EXISTS (SELECT 1 FROM tokens_registermember m WHERE m.uuid = NEW.member_id
            AND m.company_id = NEW.company_id)
        OR EXISTS (SELECT 1 FROM tokens_registermemberwallet w WHERE w.company_id = NEW.company_id
            AND lower(w.address) = lower(NEW.address) AND w.uuid <> NEW.uuid)
    THEN
        RAISE EXCEPTION 'Register wallet links bind one member of the company to one address' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_opening()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
    share_class tokens_sharetoken;
    head tokens_shareregister;
    applied tokens_registerentry;
    principal bigint;
    at_time timestamptz;
    authority_copy tokens_registerevidence;
    expected_changes jsonb;
    mapping_count bigint;
    holdings_count bigint;
    pair_count bigint;
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Retain opening proposals and their authority evidence' USING ERRCODE = '23514';
    END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    at_time := clock_timestamp();
    IF TG_OP = 'INSERT' THEN
        PERFORM 1 FROM companies_company WHERE uuid = NEW.company_id FOR UPDATE;
        SELECT * INTO authority_copy FROM tokens_registerevidence WHERE uuid = NEW.authority_evidence_id;
        SELECT * INTO share_class FROM tokens_sharetoken WHERE uuid = NEW.token_id;
        SELECT count(*) INTO mapping_count FROM jsonb_array_elements(NEW.mapping);
        IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL
            OR NEW.submitted_by_id IS DISTINCT FROM principal
            OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_opening_prepare'
            OR current_setting('app.company_id', true) IS DISTINCT FROM NEW.company_id::text
            OR NOT tokens_register_appointment_current(NEW.preparing_appointment_id, NEW.company_id, principal,
                'prepare', at_time)
            OR NEW.status <> 'submitted' OR NEW.reviewed_by_id IS NOT NULL OR NEW.reviewed_at IS NOT NULL
            OR NEW.applied_entry_id IS NOT NULL OR NEW.rejection_reason <> '' OR NEW.boundary IS NULL
            OR share_class.uuid IS NULL OR share_class.company_id IS DISTINCT FROM NEW.company_id
            OR share_class.status NOT IN ('deployed', 'paused')
            OR EXISTS (SELECT 1 FROM tokens_shareregister r WHERE r.token_id = NEW.token_id
                AND EXISTS (SELECT 1 FROM tokens_registerentry e WHERE e.register_id = r.uuid))
            OR NEW.authority NOT IN ('director_resolution', 'court_order')
            OR (NEW.authority = 'director_resolution') <> (length(btrim(NEW.approving_director)) > 0)
            OR length(btrim(NEW.authority_reference)) = 0 OR length(btrim(NEW.reason)) = 0
            OR NEW.file !~ ('^companies/' || NEW.company_id || '/register-openings/' || NEW.uuid || '/[0-9a-f-]{36}[.]bin$')
            OR authority_copy.uuid IS NULL OR authority_copy.company_id <> NEW.company_id
            OR authority_copy.kind <> 'authority' OR authority_copy.uploaded_by_id <> principal
            OR NEW.evidence_fingerprint IS DISTINCT FROM authority_copy.sha256
            OR NEW.evidence_snapshot IS DISTINCT FROM tokens_register_evidence_snapshot(authority_copy)
            OR jsonb_typeof(NEW.mapping) <> 'array'
            OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.mapping) item
                WHERE jsonb_typeof(item) <> 'object'
                OR (SELECT count(*) FROM jsonb_object_keys(item)) <> 2
                OR NOT (item ? 'address' AND item ? 'member')
                OR item->>'address' !~ '^0x[0-9a-fA-F]{40}$'
                OR item->>'member' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
            OR mapping_count <>
               (SELECT count(DISTINCT lower(item->>'address')) FROM jsonb_array_elements(NEW.mapping) item)
            OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.mapping) item
                JOIN tokens_registermember m ON m.uuid::text = item->>'member'
                WHERE m.company_id IS DISTINCT FROM NEW.company_id)
            OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.mapping) item
                JOIN tokens_registermemberwallet w ON w.company_id = NEW.company_id
                    AND lower(w.address) = lower(item->>'address')
                WHERE w.member_id::text IS DISTINCT FROM item->>'member')
        THEN
            RAISE EXCEPTION 'Opening preparations require exact current intent, company authority and evidence'
                USING ERRCODE = '23514';
        END IF;
    END IF;
    IF TG_OP = 'INSERT' THEN
        IF jsonb_typeof(NEW.boundary) IS DISTINCT FROM 'object'
            OR EXISTS (SELECT 1 FROM (VALUES
                (ARRAY['version'], 'number'),
                (ARRAY['token'], 'string'),
                (ARRAY['company'], 'string'),
                (ARRAY['deployment'], 'string'),
                (ARRAY['chain_id'], 'number'),
                (ARRAY['contract_address'], 'string'),
                (ARRAY['deployment_transaction'], 'string'),
                (ARRAY['deployment_block'], 'number'),
                (ARRAY['deployment_hash'], 'string'),
                (ARRAY['block'], 'object'),
                (ARRAY['block', 'number'], 'number'),
                (ARRAY['block', 'hash'], 'string'),
                (ARRAY['block', 'timestamp'], 'number'),
                (ARRAY['block', 'date'], 'string'),
                (ARRAY['policy'], 'object'),
                (ARRAY['policy', 'version'], 'number'),
                (ARRAY['policy', 'mode'], 'string'),
                (ARRAY['authorized_supply'], 'string'),
                (ARRAY['issued_supply'], 'string'),
                (ARRAY['holdings'], 'array')
            ) AS required(path, kind)
                WHERE jsonb_typeof(NEW.boundary #> required.path) IS DISTINCT FROM required.kind)
        THEN
            RAISE EXCEPTION 'The captured boundary requires complete typed snapshot provenance'
                USING ERRCODE = '23514';
        END IF;
        SELECT count(*) INTO mapping_count FROM jsonb_array_elements(NEW.mapping);
        SELECT count(*) INTO holdings_count FROM jsonb_array_elements(NEW.boundary->'holdings');
        SELECT count(*) INTO pair_count FROM jsonb_array_elements(NEW.mapping) m(item)
            JOIN jsonb_array_elements(NEW.boundary->'holdings') h(item)
            ON lower(h.item->>'address') = lower(m.item->>'address');
        IF COALESCE(NEW.boundary->>'version', '') <> '1'
            OR NEW.boundary->>'token' IS DISTINCT FROM NEW.token_id::text
            OR NEW.boundary->>'company' IS DISTINCT FROM NEW.company_id::text
            OR NEW.boundary->>'deployment' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            OR NEW.boundary->>'contract_address' !~ '^0x[0-9a-fA-F]{40}$'
            OR NEW.boundary->>'deployment_transaction' !~ '^0x[0-9a-f]{64}$'
            OR NEW.boundary->>'deployment_hash' !~ '^0x[0-9a-f]{64}$'
            OR NEW.boundary->>'deployment_block' !~ '^[0-9]+$'
            OR COALESCE(NEW.boundary->>'chain_id', '') !~ '^[0-9]+$'
            OR COALESCE(NEW.boundary->'block'->>'number', '') !~ '^[0-9]+$'
            OR COALESCE(NEW.boundary->'block'->>'hash', '') !~ '^0x[0-9a-f]{64}$'
            OR COALESCE(NEW.boundary->'block'->>'timestamp', '') !~ '^[0-9]+$'
            OR COALESCE(NEW.boundary->'block'->>'date', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
            OR NEW.boundary->'policy'->>'version' <> '1'
            OR COALESCE(NEW.boundary->'policy'->>'mode', '') NOT IN ('finalized', 'depth')
            OR (NEW.boundary->'policy'->>'mode' = 'depth') <> (NEW.boundary->'policy' ? 'depth')
            OR (NEW.boundary->'policy'->>'mode' = 'depth' AND (
                jsonb_typeof(NEW.boundary->'policy'->'depth') IS DISTINCT FROM 'number'
                OR COALESCE(NEW.boundary->'policy'->>'depth', '') !~ '^[1-9][0-9]*$'))
            OR COALESCE(NEW.boundary->>'authorized_supply', '') !~ '^[0-9]+$'
            OR COALESCE(NEW.boundary->>'issued_supply', 'x') !~ '^[0-9]+$'
            OR (CASE WHEN COALESCE(NEW.boundary->>'issued_supply', '') ~ '^[0-9]+$'
                     AND COALESCE(NEW.boundary->>'authorized_supply', '') ~ '^[0-9]+$'
                THEN (NEW.boundary->>'issued_supply')::numeric > (NEW.boundary->>'authorized_supply')::numeric
                ELSE FALSE END)
            OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.boundary->'holdings') item
                WHERE jsonb_typeof(item) IS DISTINCT FROM 'object'
                OR (SELECT count(*) FROM jsonb_object_keys(item)) <> 2
                OR jsonb_typeof(item->'address') IS DISTINCT FROM 'string'
                OR jsonb_typeof(item->'shares') IS DISTINCT FROM 'string'
                OR COALESCE(item->>'address', '') !~ '^0x[0-9a-fA-F]{40}$'
                OR COALESCE(item->>'shares', '') !~ '^[1-9][0-9]*$')
            OR (CASE WHEN COALESCE(NEW.boundary->>'issued_supply', '') ~ '^[0-9]+$'
                THEN (SELECT COALESCE(sum((item->>'shares')::numeric), 0)
                    FROM jsonb_array_elements(NEW.boundary->'holdings') item)
                    IS DISTINCT FROM (NEW.boundary->>'issued_supply')::numeric
                ELSE FALSE END)
            OR holdings_count <>
               (SELECT count(DISTINCT lower(item->>'address')) FROM jsonb_array_elements(NEW.boundary->'holdings') item)
            OR pair_count <> mapping_count OR pair_count <> holdings_count
        THEN
            RAISE EXCEPTION 'The captured boundary must bind this share class and its mapped holders exactly'
                USING ERRCODE = '23514';
        END IF;
        IF (NEW.boundary->>'chain_id')::numeric > 9223372036854775807
            OR (NEW.boundary->>'deployment_block')::numeric > (NEW.boundary->'block'->>'number')::numeric
            OR (NEW.boundary->'block'->>'number')::numeric > 9223372036854775807
            OR (NEW.boundary->'block'->>'timestamp')::numeric > 9223372036854775807
            OR (NEW.boundary->'policy'->>'depth')::numeric > 9223372036854775807
            OR (NEW.boundary->>'authorized_supply')::numeric >
                115792089237316195423570985008687907853269984665640564039457584007913129639935
            OR (NEW.boundary->'block'->>'date')::date IS DISTINCT FROM
                (to_timestamp((NEW.boundary->'block'->>'timestamp')::double precision) AT TIME ZONE 'UTC')::date
        THEN
            RAISE EXCEPTION 'The captured boundary must preserve valid chain quantities and its UTC date'
                USING ERRCODE = '23514';
        END IF;
    ELSE
        IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR OLD.status <> 'submitted'
            OR NEW.status NOT IN ('applied', 'rejected')
            OR NEW.boundary IS DISTINCT FROM OLD.boundary
            OR (to_jsonb(NEW) - ARRAY['status', 'reviewed_by_id', 'reviewed_at', 'rejection_reason',
                'applied_entry_id', 'updated_at'])
                IS DISTINCT FROM
                (to_jsonb(OLD) - ARRAY['status', 'reviewed_by_id', 'reviewed_at', 'rejection_reason',
                'applied_entry_id', 'updated_at'])
            OR NEW.reviewed_at IS NULL OR NEW.reviewed_by_id IS DISTINCT FROM principal
            OR NOT EXISTS (SELECT 1 FROM tokens_registeropeningdecision decision
                WHERE decision.register_opening_id = NEW.uuid AND decision.decided_by_id = NEW.reviewed_by_id
                    AND decision.decided_at = NEW.reviewed_at
                    AND decision.kind = CASE NEW.status WHEN 'applied' THEN 'apply' ELSE 'reject' END
                    AND (NEW.status = 'applied' OR decision.reason = NEW.rejection_reason))
        THEN
            RAISE EXCEPTION 'Only the exact company decision may decide an immutable opening'
                USING ERRCODE = '23514';
        END IF;
        IF NEW.status = 'applied' THEN
            SELECT * INTO head FROM tokens_shareregister WHERE token_id = NEW.token_id;
            SELECT * INTO applied FROM tokens_registerentry WHERE uuid = NEW.applied_entry_id;
            SELECT COALESCE(
                       jsonb_agg(jsonb_build_object('member', agg.member, 'shares', agg.total::text) ORDER BY agg.member),
                       '[]'::jsonb)
                INTO expected_changes
                FROM (SELECT m.item->>'member' AS member, sum((h.item->>'shares')::numeric) AS total
                    FROM jsonb_array_elements(NEW.mapping) m(item)
                    JOIN jsonb_array_elements(NEW.boundary->'holdings') h(item)
                    ON lower(h.item->>'address') = lower(m.item->>'address')
                    GROUP BY m.item->>'member') agg;
            IF NEW.boundary IS NULL OR head.uuid IS NULL OR applied.uuid IS NULL
                OR applied.register_id <> head.uuid OR head.company_id IS DISTINCT FROM NEW.company_id
                OR head.sequence <> 1 OR applied.sequence <> 1
                OR applied.kind <> 'opening' OR applied.operation_id <> NEW.uuid
                OR applied.corrects_id IS NOT NULL
                OR applied.changes IS DISTINCT FROM expected_changes
                OR applied.effective_on <> (NEW.boundary->'block'->>'date')::date
                OR applied.recorded_by_id <> NEW.reviewed_by_id
                OR applied.previous_hash <> repeat('0', 64)
                OR NEW.rejection_reason <> ''
                OR EXISTS (SELECT 1 FROM tokens_registerentry e WHERE e.register_id = head.uuid
                    AND e.uuid <> applied.uuid)
                OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.mapping) item
                    WHERE NOT EXISTS (SELECT 1 FROM tokens_registermemberwallet w
                        WHERE w.company_id = NEW.company_id AND lower(w.address) = lower(item->>'address')
                        AND w.member_id::text = item->>'member'))
                OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.mapping) item
                    WHERE NOT EXISTS (SELECT 1 FROM tokens_registermember m2
                        WHERE m2.uuid::text = item->>'member' AND m2.company_id = NEW.company_id))
            THEN
                RAISE EXCEPTION 'Application must initialise the register from its captured boundary'
                    USING ERRCODE = '23514';
            END IF;
        ELSIF NEW.applied_entry_id IS NOT NULL OR length(btrim(NEW.rejection_reason)) = 0 THEN
            RAISE EXCEPTION 'Rejection requires a reason and no applied entry' USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_opening_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
    principal bigint;
    at_time timestamptz;
    proposal tokens_registeropening;
BEGIN
    IF TG_OP <> 'INSERT' THEN
        RAISE EXCEPTION 'Register opening decisions are append-only' USING ERRCODE = '23514';
    END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    at_time := clock_timestamp();
    SELECT * INTO proposal FROM tokens_registeropening WHERE uuid = NEW.register_opening_id;
    PERFORM 1 FROM companies_company WHERE uuid = proposal.company_id FOR UPDATE;
    SELECT * INTO proposal FROM tokens_registeropening WHERE uuid = NEW.register_opening_id FOR UPDATE;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL OR proposal.uuid IS NULL
        OR NEW.decided_by_id IS DISTINCT FROM principal
        OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_opening_' || NEW.kind
        OR current_setting('app.company_id', true) IS DISTINCT FROM proposal.company_id::text
        OR proposal.status <> 'submitted' OR NEW.kind NOT IN ('approve', 'apply', 'reject')
        OR (NEW.kind = 'reject') <> (length(btrim(NEW.reason)) > 0)
        OR (NEW.kind <> 'reject' AND proposal.preparing_appointment_id IS NULL)
        OR NEW.digest IS DISTINCT FROM tokens_register_opening_decision_digest(proposal.uuid, NEW.kind, principal,
            NEW.appointment_id, NEW.reason)
        OR NOT tokens_register_appointment_current(NEW.appointment_id, proposal.company_id, principal,
            CASE NEW.kind WHEN 'apply' THEN 'apply' ELSE 'approve' END, at_time)
        OR (NEW.kind = 'approve' AND tokens_register_opening_approved(proposal.uuid, at_time))
        OR (NEW.kind = 'apply' AND NOT tokens_register_opening_approved(proposal.uuid, at_time))
    THEN
        RAISE EXCEPTION 'Register opening decisions need the exact current company authority'
            USING ERRCODE = '23514';
    END IF;
    NEW.decided_at := at_time;
    NEW.created_at := at_time;
    NEW.updated_at := at_time;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_opening_history()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
    history jsonb;
    entries bigint;
BEGIN
    IF NEW.boundary IS NULL
        OR (OLD.boundary IS NOT NULL AND (OLD.status <> 'submitted' OR NEW.status <> 'applied')) THEN
        RETURN NEW;
    END IF;
    history := NEW.boundary->'history';
    IF jsonb_typeof(history) IS DISTINCT FROM 'array' THEN
        RAISE EXCEPTION 'The captured boundary requires its canonical transfer history' USING ERRCODE = '23514';
    END IF;
    SELECT count(*) INTO entries FROM jsonb_array_elements(history);
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(history) item
            WHERE jsonb_typeof(item) IS DISTINCT FROM 'object'
            OR (SELECT count(*) FROM jsonb_object_keys(item)) <> 3
            OR jsonb_typeof(item->'block') IS DISTINCT FROM 'number'
            OR item->>'block' !~ '^(0|[1-9][0-9]*)$'
            OR jsonb_typeof(item->'block_hash') IS DISTINCT FROM 'string'
            OR item->>'block_hash' !~ '^0x[0-9a-f]{64}$'
            OR jsonb_typeof(item->'transaction') IS DISTINCT FROM 'string'
            OR item->>'transaction' !~ '^0x[0-9a-f]{64}$'
            OR (item->>'block')::numeric < (NEW.boundary->>'deployment_block')::numeric
            OR (item->>'block')::numeric > (NEW.boundary->'block'->>'number')::numeric
            OR ((item->>'block')::numeric = (NEW.boundary->>'deployment_block')::numeric
                AND item->>'block_hash' IS DISTINCT FROM NEW.boundary->>'deployment_hash')
            OR ((item->>'block')::numeric = (NEW.boundary->'block'->>'number')::numeric
                AND item->>'block_hash' IS DISTINCT FROM NEW.boundary->'block'->>'hash'))
        OR entries <> (SELECT count(DISTINCT (item->>'block') || ':' || (item->>'transaction'))
            FROM jsonb_array_elements(history) item)
        OR EXISTS (SELECT 1 FROM jsonb_array_elements(history) item
            GROUP BY item->>'block' HAVING count(DISTINCT item->>'block_hash') > 1)
    THEN
        RAISE EXCEPTION 'The captured boundary history requires exact canonical blocks and transactions'
            USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_guard_register_opening_mapping_values()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF jsonb_typeof(NEW.mapping) = 'array' AND EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.mapping) item
        WHERE jsonb_typeof(item) = 'object'
        AND (jsonb_typeof(item->'address') IS DISTINCT FROM 'string'
            OR jsonb_typeof(item->'member') IS DISTINCT FROM 'string'))
    THEN
        RAISE EXCEPTION 'Opening submissions require exact current intent and verified company evidence'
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

CREATE OR REPLACE FUNCTION public.tokens_guard_register_reconciliation()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF companies_disposal_allows(TG_TABLE_NAME, OLD.uuid) THEN RETURN OLD; END IF;
    END IF;
    IF TG_OP <> 'INSERT' THEN
        RAISE EXCEPTION 'Retain register reconciliations as recorded' USING ERRCODE = '23514';
    END IF;
    IF jsonb_typeof(NEW.discrepancies) IS DISTINCT FROM 'array'
        OR NEW.status NOT IN ('matched', 'discrepant', 'failed')
        OR (NEW.status IN ('matched', 'discrepant') AND (
            NEW.block_number IS NULL OR NEW.block_hash !~ '^0x[0-9a-f]{64}$' OR NEW.register_sequence IS NULL
            OR NEW.failure <> '' OR (jsonb_array_length(NEW.discrepancies) = 0) <> (NEW.status = 'matched')))
        OR (NEW.status = 'failed' AND (
            NEW.block_number IS NOT NULL OR NEW.block_hash <> '' OR jsonb_array_length(NEW.discrepancies) <> 0
            OR length(btrim(NEW.failure)) = 0))
    THEN
        RAISE EXCEPTION 'A register reconciliation records a result consistent with its status'
            USING ERRCODE = '23514';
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

CREATE OR REPLACE FUNCTION public.tokens_guard_register_wallet_link()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
    principal bigint;
    at_time timestamptz;
    authority_copy tokens_registerevidence;
    mapping_count bigint;
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Retain wallet link requests and their authority evidence' USING ERRCODE = '23514';
    END IF;
    principal := NULLIF(current_setting('app.user_id', true), '')::bigint;
    at_time := clock_timestamp();
    IF TG_OP = 'INSERT' THEN
        IF jsonb_typeof(NEW.mapping) IS DISTINCT FROM 'array' THEN
            RAISE EXCEPTION 'Wallet link preparations require exact current intent, company authority and evidence'
                USING ERRCODE = '23514';
        END IF;
        PERFORM 1 FROM companies_company WHERE uuid = NEW.company_id FOR UPDATE;
        SELECT * INTO authority_copy FROM tokens_registerevidence WHERE uuid = NEW.authority_evidence_id;
        SELECT count(*) INTO mapping_count FROM jsonb_array_elements(NEW.mapping);
        IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR principal IS NULL
            OR NEW.submitted_by_id IS DISTINCT FROM principal
            OR current_setting('app.company_operation', true) IS DISTINCT FROM 'register_link_prepare'
            OR current_setting('app.company_id', true) IS DISTINCT FROM NEW.company_id::text
            OR NOT tokens_register_appointment_current(NEW.preparing_appointment_id, NEW.company_id, principal,
                'prepare', at_time)
            OR NEW.status <> 'submitted' OR NEW.reviewed_by_id IS NOT NULL OR NEW.reviewed_at IS NOT NULL
            OR NEW.rejection_reason <> ''
            OR NEW.authority NOT IN ('director_resolution', 'court_order')
            OR (NEW.authority = 'director_resolution') <> (length(btrim(NEW.approving_director)) > 0)
            OR length(btrim(NEW.authority_reference)) = 0 OR length(btrim(NEW.reason)) = 0
            OR NEW.file !~ ('^companies/' || NEW.company_id || '/register-links/' || NEW.uuid || '/[0-9a-f-]{36}[.]bin$')
            OR authority_copy.uuid IS NULL OR authority_copy.company_id <> NEW.company_id
            OR authority_copy.kind <> 'authority' OR authority_copy.uploaded_by_id <> principal
            OR NEW.evidence_fingerprint IS DISTINCT FROM authority_copy.sha256
            OR NEW.evidence_snapshot IS DISTINCT FROM tokens_register_evidence_snapshot(authority_copy)
            OR mapping_count = 0
            OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.mapping) item
                WHERE jsonb_typeof(item) <> 'object'
                OR (SELECT count(*) FROM jsonb_object_keys(item)) <> 2
                OR NOT (item ? 'address' AND item ? 'member')
                OR jsonb_typeof(item->'address') IS DISTINCT FROM 'string'
                OR jsonb_typeof(item->'member') IS DISTINCT FROM 'string'
                OR item->>'address' !~ '^0x[0-9a-fA-F]{40}$'
                OR item->>'member' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
            OR mapping_count <>
               (SELECT count(DISTINCT lower(item->>'address')) FROM jsonb_array_elements(NEW.mapping) item)
            OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.mapping) item
                JOIN tokens_registermember m ON m.uuid::text = item->>'member'
                WHERE m.company_id IS DISTINCT FROM NEW.company_id)
            OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.mapping) item
                JOIN tokens_registermemberwallet w ON w.company_id = NEW.company_id
                    AND lower(w.address) = lower(item->>'address'))
        THEN
            RAISE EXCEPTION 'Wallet link preparations require exact current intent, company authority and evidence'
                USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
    END IF;
    IF current_user NOT IN (__OPERATOR__, __MIGRATE__) OR OLD.status <> 'submitted'
        OR NEW.status NOT IN ('applied', 'rejected')
        OR (to_jsonb(NEW) - ARRAY['status', 'reviewed_by_id', 'reviewed_at', 'rejection_reason', 'updated_at'])
            IS DISTINCT FROM
            (to_jsonb(OLD) - ARRAY['status', 'reviewed_by_id', 'reviewed_at', 'rejection_reason', 'updated_at'])
        OR NEW.reviewed_at IS NULL OR NEW.reviewed_by_id IS DISTINCT FROM principal
        OR NOT EXISTS (SELECT 1 FROM tokens_registerwalletlinkdecision decision
            WHERE decision.register_wallet_link_id = NEW.uuid AND decision.decided_by_id = NEW.reviewed_by_id
                AND decision.decided_at = NEW.reviewed_at
                AND decision.kind = CASE NEW.status WHEN 'applied' THEN 'apply' ELSE 'reject' END
                AND (NEW.status = 'applied' OR decision.reason = NEW.rejection_reason))
    THEN
        RAISE EXCEPTION 'Only the exact company decision may decide an immutable wallet link'
            USING ERRCODE = '23514';
    END IF;
    IF NEW.status = 'applied' THEN
        IF NEW.rejection_reason <> '' OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.mapping) item
            WHERE NOT EXISTS (SELECT 1 FROM tokens_registermemberwallet w
                WHERE w.company_id = NEW.company_id AND lower(w.address) = lower(item->>'address')
                AND w.member_id::text = item->>'member')
            OR NOT EXISTS (SELECT 1 FROM tokens_registermember m
                WHERE m.uuid::text = item->>'member' AND m.company_id = NEW.company_id))
        THEN
            RAISE EXCEPTION 'Application must link every mapped wallet to its member' USING ERRCODE = '23514';
        END IF;
    ELSIF length(btrim(NEW.rejection_reason)) = 0 THEN
        RAISE EXCEPTION 'Rejection requires a reason' USING ERRCODE = '23514';
    END IF;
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
        AND NOT (NEW.kind IN ('transfer', 'cessation') AND EXISTS (SELECT 1 FROM tokens_registerimport source JOIN tokens_sharetoken token ON token.uuid = source.token_id
            WHERE source.token_id = token_uuid AND source.status = 'applied' AND NULLIF(token.contract_address, '') IS NULL)) THEN RETURN NEW; END IF;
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
    IF NOT EXISTS (SELECT 1 FROM tokens_shareregister register JOIN tokens_sharetoken token ON token.uuid = register.token_id
        WHERE register.uuid = NEW.register_id AND token.status = 'draft' AND NULLIF(token.contract_address, '') IS NULL
            AND token.deployment_id IS NULL AND token.deployment_transaction_id IS NULL AND NULLIF(token.deployment_tx_hash, '') IS NULL
            AND token.deployed_at IS NULL AND NULLIF(token.chain, '') IS NULL
            AND EXISTS (SELECT 1 FROM tokens_registerimport source WHERE source.token_id = token.uuid AND source.status = 'applied')) THEN RETURN NEW; END IF;
    at_time := clock_timestamp();
    FOR effect IN SELECT value FROM jsonb_array_elements(NEW.changes) LOOP
        member_uuid := (effect->>'member')::uuid;
        SELECT shares INTO held FROM tokens_registerposition WHERE register_id = NEW.register_id AND member_id = member_uuid;
        snapshot := tokens_register_particulars_snapshot(member_uuid);
        IF COALESCE(held, 0) = 0 AND (effect->>'shares')::numeric > 0 THEN
            UPDATE tokens_registermembercessation SET returned_entry_id = NEW.uuid, returned_on = (at_time AT TIME ZONE 'UTC')::date,
                returned_at = at_time, updated_at = at_time WHERE register_id = NEW.register_id AND member_id = member_uuid AND returned_entry_id IS NULL;
        END IF;
        IF held > 0 AND held + (effect->>'shares')::numeric = 0 AND snapshot IS NOT NULL
            AND NOT EXISTS (SELECT 1 FROM tokens_registermemberwallet wallet WHERE wallet.company_id = issuer AND wallet.member_id = member_uuid) THEN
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

CREATE OR REPLACE FUNCTION public.tokens_register_capital_approval(proposal_uuid uuid, at_time timestamp with time zone)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT decision.uuid FROM tokens_registercapitalincreasedecision decision
    JOIN tokens_registercapitalincrease proposal ON proposal.uuid = decision.capital_increase_id
    WHERE proposal.uuid = proposal_uuid AND decision.kind = 'approve'
        AND tokens_register_appointment_current(decision.appointment_id, proposal.company_id, decision.decided_by_id, 'approve', GREATEST(at_time, clock_timestamp()))
    ORDER BY decision.decided_at DESC, decision.uuid DESC LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_capital_approved(proposal_uuid uuid, at_time timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT tokens_register_capital_approval(proposal_uuid, at_time) IS NOT NULL;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_capital_decision_digest(proposal_uuid uuid, decision_kind text, actor bigint, appointment_uuid uuid, decision_reason text)
 RETURNS text
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT encode(sha256(convert_to(jsonb_build_object('proposal',to_jsonb(proposal),'kind',decision_kind,'actor',actor,
        'appointment',appointment_uuid,'reason',decision_reason,'token',to_jsonb(token),'company',to_jsonb(company),
        'request',to_jsonb(request),'ready',tokens_register_capital_ready(proposal),
        'approval',tokens_register_capital_approval(proposal.uuid,clock_timestamp()))::text,'UTF8')),'hex')
    FROM tokens_registercapitalincrease proposal JOIN tokens_sharetoken token ON token.uuid = proposal.token_id
    JOIN companies_company company ON company.uuid = proposal.company_id JOIN tokens_capitalincreaserequest request ON request.uuid = proposal.request_id
    WHERE proposal.uuid = proposal_uuid;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_capital_ready(proposal tokens_registercapitalincrease)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT COALESCE((SELECT company.status = 'active' AND token.status IN ('deployed','paused') AND token.chain = 'base' AND token.decimals = 0
        AND token.total_supply ~ '^[0-9]+$' AND token.total_supply::numeric BETWEEN 0 AND 2147483647
        AND request.additional_shares BETWEEN 1 AND 2147483647 AND request.new_authorized_total BETWEEN 1 AND 2147483647
        AND request.new_authorized_total::numeric = token.total_supply::numeric + request.additional_shares
        AND request.company_id = company.uuid AND request.token_id = token.uuid
        AND request.submitted_by_id = proposal.submitted_by_id AND request.submitted_at IS NOT NULL AND request.executed_issuance_id IS NULL
        AND request.purpose ~ '[^[:space:]]' AND request.board_resolution_reference ~ '[^[:space:]]'
        AND proposal.snapshot->'company' = jsonb_build_object('uuid', company.uuid, 'name', company.name, 'acn', company.acn, 'status', company.status)
        AND proposal.snapshot->'token' = jsonb_build_object('uuid', token.uuid, 'name', token.name, 'symbol', token.symbol,
            'chain', token.chain, 'contract_address', lower(token.contract_address), 'authorised_shares', token.total_supply, 'decimals', token.decimals)
        AND proposal.snapshot->'capital' = jsonb_build_object('prior_authorized_total', token.total_supply,
            'additional_shares', request.additional_shares::text, 'new_authorized_total', request.new_authorized_total::text,
            'purpose', request.purpose, 'board_resolution_reference', request.board_resolution_reference,
            'shareholder_approval_reference', request.shareholder_approval_reference)
        AND proposal.intent->>'token_chain' = token.chain AND proposal.intent->>'to' = lower(token.contract_address)
        AND proposal.intent->>'prior_authorized_total' = token.total_supply
        AND proposal.intent->>'additional_shares' = request.additional_shares::text
        AND proposal.intent->>'new_authorized_total' = request.new_authorized_total::text
        AND proposal.intent->>'sender' ~ '^0x[0-9a-f]{40}$' AND proposal.intent->>'to' ~ '^0x[0-9a-f]{40}$'
        AND proposal.intent->>'value' = '0' AND (proposal.intent->>'chain_id')::bigint IN (31337,84532)
        AND proposal.intent->>'data' = '0xf778e828' || lpad(to_hex(request.new_authorized_total::bigint), 64, '0')
        AND proposal.snapshot->'transaction' = proposal.intent - ARRAY['token_chain','prior_authorized_total','new_authorized_total','additional_shares']
        AND proposal.intent_digest = encode(sha256(convert_to(proposal.intent::text, 'UTF8')), 'hex')
        AND evidence.company_id = company.uuid AND evidence.uploaded_by_id = proposal.submitted_by_id AND evidence.kind = 'authority'
        AND evidence.sha256 = proposal.evidence_fingerprint
        AND proposal.evidence_snapshot = jsonb_build_object('provided_by','company','evidence',evidence.uuid,'company',company.uuid,
            'document_type',evidence.kind,'name',evidence.original_filename,'file_size',evidence.file_size,'mime_type',evidence.mime_type,'sha256',evidence.sha256)
        AND proposal.file ~ ('^companies/' || company.uuid::text || '/register-capital-increases/' || proposal.uuid::text || '/[0-9a-f-]{36}[.]bin$')
        FROM tokens_sharetoken token JOIN companies_company company ON company.uuid = token.company_id
        JOIN tokens_capitalincreaserequest request ON request.uuid = proposal.request_id
        JOIN tokens_registerevidence evidence ON evidence.uuid = proposal.authority_evidence_id
        WHERE token.uuid = proposal.token_id AND company.uuid = proposal.company_id), false);
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_capital_source_current(proposal_uuid uuid)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT COALESCE((SELECT proposal.status = 'applied' AND tokens_register_capital_ready(proposal)
        AND approval.capital_increase_id = proposal.uuid AND approval.kind = 'approve'
        AND application.decided_by_id = proposal.reviewed_by_id AND application.decided_at = proposal.reviewed_at
        AND tokens_register_appointment_current(approval.appointment_id, proposal.company_id, approval.decided_by_id, 'approve', clock_timestamp())
        AND tokens_register_appointment_current(application.appointment_id, proposal.company_id, application.decided_by_id, 'apply', clock_timestamp())
        FROM tokens_registercapitalincrease proposal JOIN tokens_registercapitalincreasedecision approval ON approval.uuid = proposal.approval_decision_id
        JOIN tokens_registercapitalincreasedecision application ON application.capital_increase_id = proposal.uuid AND application.kind = 'apply'
        WHERE proposal.uuid = proposal_uuid), false);
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_deployment_approval(proposal_uuid uuid, at_time timestamp with time zone)
 RETURNS uuid
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT decision.uuid FROM tokens_registerdeploymentdecision decision
        JOIN tokens_registerdeployment proposal ON proposal.uuid = decision.register_deployment_id
        WHERE proposal.uuid = proposal_uuid AND decision.kind = 'approve'
            AND tokens_register_appointment_current(decision.appointment_id, proposal.company_id,
                decision.decided_by_id, 'approve', at_time)
        ORDER BY decision.decided_at DESC, decision.uuid DESC LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_deployment_approved(proposal_uuid uuid, at_time timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT tokens_register_deployment_approval(proposal_uuid, at_time) IS NOT NULL;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_deployment_decision_digest(proposal_uuid uuid, decision_kind text, actor bigint, appointment_uuid uuid, decision_reason text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT encode(sha256(convert_to(jsonb_build_object('version', '1', 'proposal', to_jsonb(proposal),
        'kind', decision_kind, 'actor', actor, 'appointment', appointment_uuid, 'reason', decision_reason,
        'token', to_jsonb(token), 'company', to_jsonb(company), 'wallet', to_jsonb(wallet),
        'account', to_jsonb(account), 'profile', to_jsonb(profile), 'register', to_jsonb(register),
        'approval', tokens_register_deployment_approval(proposal.uuid, clock_timestamp()))::text, 'UTF8')), 'hex')
    FROM tokens_registerdeployment proposal JOIN tokens_sharetoken token ON token.uuid = proposal.token_id
        JOIN companies_company company ON company.uuid = proposal.company_id
        LEFT JOIN wallets wallet ON wallet.uuid::text = proposal.snapshot->'issuer_wallet'->>'uuid'
        LEFT JOIN customer_accounts_account account ON account.uuid = wallet.user_account_id
        LEFT JOIN users_userprofile profile ON profile.uuid = account.user_profile_id
        LEFT JOIN tokens_shareregister register ON register.token_id = token.uuid WHERE proposal.uuid = proposal_uuid;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_deployment_ready(proposal tokens_registerdeployment, before_effect boolean)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT EXISTS (SELECT 1 FROM tokens_sharetoken token JOIN companies_company company ON company.uuid = token.company_id
        JOIN wallets wallet ON wallet.uuid::text = proposal.snapshot->'issuer_wallet'->>'uuid'
        JOIN customer_accounts_account account ON account.uuid = wallet.user_account_id
        JOIN users_userprofile profile ON profile.uuid = account.user_profile_id
        LEFT JOIN tokens_shareregister register ON register.token_id = token.uuid
        WHERE token.uuid = proposal.token_id AND company.uuid = proposal.company_id AND company.status = 'active'
            AND company.name = proposal.snapshot->'company'->>'name' AND company.acn = proposal.snapshot->'company'->>'acn'
            AND proposal.snapshot->'company'->>'uuid' = company.uuid::text
            AND proposal.snapshot->'token'->>'uuid' = token.uuid::text
            AND proposal.snapshot->'token'->>'name' = token.name AND proposal.intent->>'name' = token.name
            AND proposal.snapshot->'token'->>'symbol' = token.symbol AND proposal.intent->>'symbol' = token.symbol
            AND token.total_supply ~ '^[1-9][0-9]{0,77}$' AND token.total_supply::numeric < 2::numeric^256
            AND proposal.intent->>'authorized_shares' = token.total_supply
            AND proposal.snapshot->'token'->>'authorised_shares' = token.total_supply
            AND proposal.intent->>'identifier' = company.acn || ':' || token.symbol
            AND proposal.snapshot->'token'->>'identifier' = proposal.intent->>'identifier'
            AND token.decimals = 0 AND proposal.intent->>'decimals' = '0' AND proposal.snapshot->'token'->>'decimals' = '0'
            AND wallet.chain = 'base' AND wallet.chain = proposal.snapshot->'issuer_wallet'->>'chain'
            AND lower(wallet.address) = proposal.snapshot->'issuer_wallet'->>'address'
            AND proposal.intent->>'issuer_wallet' = lower(wallet.address)
            AND account.uuid::text = proposal.snapshot->'issuer_wallet'->>'account'
            AND profile.uuid::text = proposal.snapshot->'issuer_wallet'->>'profile'
            AND profile.user_id::text = proposal.snapshot->'issuer_wallet'->>'user'
            AND CASE proposal.snapshot->'issuer_wallet'->>'branch'
                WHEN 'operator' THEN company.operator_wallet_id = wallet.uuid
                WHEN 'owner' THEN company.operator_wallet_id IS NULL AND company.owner_id = profile.user_id
                    AND company.owner_id::text = proposal.snapshot->'company'->>'owner' AND wallet.verification_status = 'VERIFIED'
                ELSE false END
            AND CASE WHEN before_effect THEN token.status = 'draft' AND token.deployment_id IS NULL
                AND NULLIF(token.contract_address, '') IS NULL AND NULLIF(token.deployment_tx_hash, '') IS NULL
                AND token.deployment_transaction_id IS NULL AND token.deployed_at IS NULL AND NULLIF(token.chain, '') IS NULL
                ELSE token.status = 'deploying' AND token.deployment_id = proposal.deployment_id END
            AND proposal.snapshot->'register' = CASE WHEN register.uuid IS NULL THEN
                jsonb_build_object('present', false, 'initialized', NULL, 'uuid', NULL, 'sequence', NULL, 'head_hash', NULL, 'issued_supply', NULL)
                ELSE jsonb_build_object('present', true, 'initialized', register.sequence > 0, 'uuid', register.uuid,
                    'sequence', register.sequence, 'head_hash', register.head_hash,
                    'issued_supply', CASE WHEN register.sequence > 0 THEN register.issued_supply::text ELSE NULL END) END
            AND (register.uuid IS NULL OR (register.sequence > 0 AND register.issued_supply = 0))
            AND proposal.intent->>'value' = '0' AND proposal.intent->>'sender' ~ '^0x[0-9a-f]{40}$'
            AND proposal.intent->>'to' ~ '^0x[0-9a-f]{40}$' AND proposal.intent->>'data' ~ '^0x[0-9a-f]+$'
            AND (proposal.intent->>'chain_id')::bigint IN (84532, 31337)
            AND proposal.snapshot->'transaction' = jsonb_build_object('chain_id', proposal.intent->'chain_id',
                'sender', proposal.intent->'sender', 'to', proposal.intent->'to', 'value', proposal.intent->'value', 'data', proposal.intent->'data')
            AND proposal.intent_digest = encode(sha256(convert_to(proposal.intent::text, 'UTF8')), 'hex'));
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_deployment_source_current(proposal_uuid uuid, at_time timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT EXISTS (SELECT 1 FROM tokens_registerdeployment proposal
        JOIN tokens_registerdeploymentdecision approval ON approval.uuid = proposal.approval_decision_id
        JOIN tokens_registerdeploymentdecision application ON application.register_deployment_id = proposal.uuid AND application.kind = 'apply'
        WHERE proposal.uuid = proposal_uuid AND proposal.status = 'applied'
            AND approval.register_deployment_id = proposal.uuid AND approval.kind = 'approve'
            AND application.decided_by_id = proposal.reviewed_by_id AND application.decided_at = proposal.reviewed_at
            AND tokens_register_appointment_current(approval.appointment_id, proposal.company_id, approval.decided_by_id, 'approve', at_time)
            AND tokens_register_appointment_current(application.appointment_id, proposal.company_id, application.decided_by_id, 'apply', at_time));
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
        'register', to_jsonb(register), 'authorised_supply', token.total_supply,
        'token_status', token.status, 'deployment', token.deployment_id, 'contract', token.contract_address,
        'legacy_hash', token.deployment_tx_hash, 'deployed_at', token.deployed_at, 'chain', token.chain,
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
        WHERE token.uuid = proposal.token_id AND token.company_id = proposal.company_id AND token.status = 'draft'
            AND NULLIF(token.contract_address, '') IS NULL AND token.deployment_id IS NULL
            AND token.deployment_transaction_id IS NULL AND NULLIF(token.deployment_tx_hash, '') IS NULL
            AND token.deployed_at IS NULL AND NULLIF(token.chain, '') IS NULL AND register.sequence > 0
            AND token.total_supply ~ '^[1-9][0-9]{0,77}$'
            AND register.issued_supply + proposal.shares <= token.total_supply::numeric
            AND register.issued_supply + proposal.shares < 2::numeric^256
            AND EXISTS (SELECT 1 FROM tokens_registerimport source WHERE source.token_id = token.uuid AND source.status = 'applied')
            AND tokens_register_company_date_ready(to_jsonb(proposal)))
        AND lower(btrim(regexp_replace(proposal.approving_director, '[[:space:]]+', ' ', 'g')))
            <> lower(btrim(regexp_replace(proposal.name, '[[:space:]]+', ' ', 'g')))
        AND NOT EXISTS (SELECT 1 FROM tokens_registermemberwallet wallet WHERE wallet.company_id = proposal.company_id AND wallet.member_id = proposal.member)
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

CREATE OR REPLACE FUNCTION public.tokens_register_issue_approval(proposal_uuid uuid, at_time timestamp with time zone)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT decision.uuid FROM tokens_registerinstructiondecision decision
        JOIN tokens_registerinstruction proposal ON proposal.uuid = decision.instruction_id
        WHERE proposal.uuid = proposal_uuid AND decision.kind = 'approve'
            AND tokens_register_appointment_current(decision.appointment_id, proposal.company_id,
                decision.decided_by_id, 'approve', GREATEST(at_time, clock_timestamp()))
        ORDER BY decision.decided_at DESC, decision.uuid DESC LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_issue_approved(proposal_uuid uuid, at_time timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT tokens_register_issue_approval(proposal_uuid, at_time) IS NOT NULL;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_issue_decision_digest(proposal_uuid uuid, decision_kind text, actor bigint, appointment_uuid uuid, decision_reason text)
 RETURNS text
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT encode(sha256(convert_to(jsonb_build_object('proposal', to_jsonb(proposal), 'kind', decision_kind, 'actor', actor,
        'appointment', appointment_uuid, 'reason', decision_reason, 'head', to_jsonb(register),
        'ready', tokens_register_issue_ready(proposal), 'reserved', tokens_register_issue_reserved(proposal.token_id, proposal.request_id),
        'approval', tokens_register_issue_approval(proposal.uuid, clock_timestamp()))::text, 'UTF8')), 'hex')
    FROM tokens_registerinstruction proposal LEFT JOIN tokens_shareregister register ON register.token_id = proposal.token_id WHERE proposal.uuid = proposal_uuid;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_issue_ready(proposal tokens_registerinstruction)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT COALESCE((SELECT proposal.kind = 'issue' AND proposal.preparing_appointment_id IS NOT NULL
        AND company.status = 'active' AND token.status = 'deployed' AND token.chain = 'base' AND token.decimals = 0
        AND proposal.snapshot->'company' = jsonb_build_object('uuid', company.uuid, 'name', company.name, 'acn', company.acn, 'status', company.status)
        AND proposal.snapshot->'token' = jsonb_build_object('uuid', token.uuid, 'name', token.name, 'symbol', token.symbol,
            'chain', token.chain, 'contract_address', lower(token.contract_address), 'authorised_shares', token.total_supply::text)
        AND register.sequence > 0 AND register.uuid::text = proposal.snapshot->'register'->>'uuid'
        AND opening.status = 'applied' AND opening.token_id = token.uuid AND opening.company_id = company.uuid
        AND opening.uuid::text = proposal.snapshot->'register'->>'opening' AND opening.applied_entry_id IN (
            SELECT uuid FROM tokens_registerentry WHERE register_id = register.uuid AND kind = 'opening')
        AND NOT EXISTS (SELECT 1 FROM tokens_registerimport imported JOIN tokens_registerentry entry
            ON entry.operation_id = imported.uuid WHERE imported.token_id = token.uuid AND imported.status = 'applied'
                AND entry.kind = 'opening' AND entry.register_id = register.uuid)
        AND nomination.company_id = company.uuid AND whitelist_wallet_nomination_current(nomination)
        AND nomination.snapshot = proposal.snapshot->'private'
        AND approval.company_id = company.uuid AND approval.action = 'add' AND approval.status IN ('confirmed', 'unchanged')
        AND approval.expires_at IS NOT NULL AND approval.expires_at > clock_timestamp()
        AND wallet_source.status = 'applied' AND wallet_source.action = 'add' AND wallet_source.company_id = company.uuid
        AND wallet_source.nomination_id = nomination.uuid AND wallet_source.change_id = approval.uuid
        AND ((proposal.snapshot->'wallet') - 'expires_at') = jsonb_build_object('nomination', nomination.uuid, 'approval', approval.uuid,
            'address', approval.address, 'registry_address', approval.registry_address, 'chain_id', approval.chain_id,
            'proof_completed_at', nomination.snapshot->>'proof_completed_at')
        AND EXISTS (SELECT 1 FROM whitelist_whitelistapproval listed JOIN whitelist_whitelistentry entry ON entry.uuid = listed.entry_id
            WHERE listed.company_id = company.uuid AND entry.wallet_id = nomination.wallet_id
                AND listed.registry_address = approval.registry_address AND listed.status = 'active' AND listed.expires_at = approval.expires_at)
        AND (proposal.snapshot->'wallet'->>'expires_at')::timestamptz = approval.expires_at
        AND approval.address = nomination.snapshot->>'address'
        AND member.company_id = company.uuid AND member.uuid::text = proposal.snapshot->'member'->>'uuid'
        AND EXISTS (SELECT 1 FROM tokens_registermemberwallet linked WHERE linked.company_id = company.uuid
            AND linked.member_id = member.uuid AND lower(linked.address) = approval.address)
        AND proposal.snapshot->'member'->>'address' = approval.address
        AND proposal.snapshot->'member'->>'identity_source' = 'profile'
        AND proposal.snapshot->'member'->>'name' = NULLIF(regexp_replace(profile.full_name, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '')
        AND proposal.snapshot->'member'->>'residential_address' = regexp_replace(COALESCE(profile.residential_address, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g')
        AND regexp_replace(COALESCE(profile.residential_address, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g') <> ''
        AND NOT EXISTS (SELECT 1 FROM tokens_registermemberwallet linked WHERE linked.company_id = company.uuid
            AND linked.member_id = member.uuid AND (SELECT count(*) FROM whitelist_whitelistentry entry
                LEFT JOIN wallets registry_wallet ON registry_wallet.uuid = entry.wallet_id
                WHERE (entry.wallet_id IS NULL OR registry_wallet.chain = 'base')
                    AND lower(COALESCE(registry_wallet.address, entry.address)) = lower(linked.address)) > 1)
        AND NOT EXISTS (SELECT 1 FROM tokens_registermemberwallet linked JOIN whitelist_whitelistentry entry ON lower(COALESCE((SELECT address FROM wallets WHERE uuid = entry.wallet_id), entry.address)) = lower(linked.address)
            LEFT JOIN wallets wallet ON wallet.uuid = entry.wallet_id LEFT JOIN customer_accounts_account account ON account.uuid = wallet.user_account_id
            LEFT JOIN users_userprofile other_profile ON other_profile.uuid = account.user_profile_id
            WHERE linked.company_id = company.uuid AND linked.member_id = member.uuid
                AND (entry.wallet_id IS NULL OR wallet.chain = 'base') AND (
                    wallet.uuid IS NULL OR (account.user_profile_id IS NOT NULL AND (
                        NULLIF(regexp_replace(other_profile.full_name, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '') IS DISTINCT FROM proposal.snapshot->'member'->>'name'
                        OR regexp_replace(COALESCE(other_profile.residential_address, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g') IS DISTINCT FROM proposal.snapshot->'member'->>'residential_address'))))
        AND request.token_id = token.uuid AND request.company_id = company.uuid AND request.amount BETWEEN 1 AND 2147483647
        AND lower(request.recipient_address) = approval.address AND request.recipient_name = proposal.snapshot->'member'->>'name'
        AND proposal.items = jsonb_build_array(jsonb_build_object('request', request.uuid, 'recipient', approval.address, 'amount', request.amount::text))
        AND proposal.terms_on <= (clock_timestamp() AT TIME ZONE 'UTC')::date AND proposal.terms ~ '[^[:space:]]'
        AND proposal.approving_director ~ '[^[:space:]]' AND proposal.reason ~ '[^[:space:]]' AND proposal.authority_reference ~ '[^[:space:]]'
        AND lower(btrim(regexp_replace(proposal.approving_director, '[[:space:]]+', ' ', 'g')))
            <> lower(btrim(regexp_replace(proposal.snapshot->'member'->>'name', '[[:space:]]+', ' ', 'g')))
        AND proposal.acceptance_required IS NOT NULL
        AND (proposal.acceptance_required = (proposal.acceptance_evidence_id IS NOT NULL))
        AND authority.company_id = company.uuid AND authority.uploaded_by_id = proposal.submitted_by_id AND authority.kind = 'authority'
        AND authority.sha256 = proposal.evidence_fingerprint AND proposal.evidence_snapshot->>'sha256' = authority.sha256
        AND terms.company_id = company.uuid AND terms.uploaded_by_id = proposal.submitted_by_id AND terms.kind = 'supporting'
        AND terms.sha256 = proposal.terms_fingerprint AND proposal.terms_snapshot->>'sha256' = terms.sha256
        AND (proposal.acceptance_required OR (proposal.acceptance_fingerprint IS NULL AND proposal.acceptance_snapshot IS NULL
            AND NULLIF(proposal.acceptance_file, '') IS NULL))
        AND (NOT proposal.acceptance_required OR (acceptance.company_id = company.uuid AND acceptance.uploaded_by_id = proposal.submitted_by_id
            AND acceptance.kind = 'supporting' AND acceptance.sha256 = proposal.acceptance_fingerprint
            AND proposal.acceptance_snapshot->>'sha256' = acceptance.sha256))
        AND proposal.file ~ ('^companies/' || company.uuid::text || '/register-instructions/' || proposal.uuid::text || '/[0-9a-f-]{36}[.]bin$')
        AND proposal.terms_file ~ ('^companies/' || company.uuid::text || '/register-instructions/' || proposal.uuid::text || '/[0-9a-f-]{36}[.]bin$')
        AND (NOT proposal.acceptance_required OR proposal.acceptance_file ~ ('^companies/' || company.uuid::text || '/register-instructions/' || proposal.uuid::text || '/[0-9a-f-]{36}[.]bin$'))
        AND proposal.intent->>'amount' = request.amount::text AND proposal.intent->>'recipient' = approval.address
        AND proposal.intent->>'to' = lower(token.contract_address) AND proposal.intent->>'token_chain' = token.chain
        AND proposal.intent->>'value' = '0' AND proposal.intent->>'sender' ~ '^0x[0-9a-f]{40}$'
        AND (proposal.intent->>'chain_id')::bigint = approval.chain_id AND approval.chain_id IN (31337, 84532)
        AND proposal.intent->>'data' = '0x40c10f19' || lpad(substring(approval.address FROM 3), 64, '0') || lpad(to_hex(request.amount::bigint), 64, '0')
        AND proposal.intent_digest = encode(sha256(convert_to(proposal.intent::text, 'UTF8')), 'hex')
        AND proposal.snapshot->'transaction' = proposal.intent - ARRAY['token_chain', 'recipient', 'amount']
        AND request.amount <= token.total_supply::numeric - register.issued_supply - tokens_register_issue_reserved(token.uuid, request.uuid)
      FROM tokens_sharetoken token JOIN companies_company company ON company.uuid = token.company_id
      JOIN tokens_shareregister register ON register.token_id = token.uuid
      JOIN tokens_registeropening opening ON opening.uuid::text = proposal.snapshot->'register'->>'opening'
      JOIN tokens_shareissuancerequest request ON request.uuid = proposal.request_id
      JOIN tokens_registermember member ON member.uuid = proposal.member_id
      JOIN whitelist_companywalletnomination nomination ON nomination.uuid = proposal.nomination_id
      JOIN users_userprofile profile ON profile.uuid::text = nomination.snapshot->>'profile'
      JOIN whitelist_whitelistchange approval ON approval.uuid = proposal.wallet_approval_id
      JOIN whitelist_companywalletinstruction wallet_source ON wallet_source.uuid = approval.source_instruction_id
      JOIN tokens_registerevidence authority ON authority.uuid = proposal.authority_evidence_id
      JOIN tokens_registerevidence terms ON terms.uuid = proposal.terms_evidence_id
      LEFT JOIN tokens_registerevidence acceptance ON acceptance.uuid = proposal.acceptance_evidence_id
      WHERE token.uuid = proposal.token_id AND company.uuid = proposal.company_id), false);
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_issue_reserved(token_uuid uuid, excluded_request uuid)
 RETURNS numeric
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT COALESCE(sum(request.amount), 0) FROM tokens_shareissuancerequest request
    WHERE request.token_id = token_uuid AND request.uuid <> excluded_request AND (
        request.status IN ('approved', 'executing')
        OR (request.status = 'failed' AND request.dispatch_id IS NULL AND EXISTS (
            SELECT 1 FROM tokens_shareissuance issuance WHERE issuance.idempotency_key = 'issuance-request:' || request.uuid::text
                AND issuance.tx_hash IS NOT NULL AND issuance.tx_hash <> '' AND issuance.status <> 'completed'))
        OR EXISTS (SELECT 1 FROM tokens_shareissuanceexecution execution
            WHERE execution.request_id = request.uuid AND execution.status = 'executed'
                AND EXISTS (SELECT 1 FROM tokens_registeropening opening WHERE opening.token_id = token_uuid AND opening.status = 'applied'
                    AND (opening.boundary->'block'->>'number')::bigint < (execution.finalized_receipt->>'block_number')::bigint)
                AND NOT EXISTS (
                    SELECT 1 FROM tokens_registerentry entry JOIN tokens_shareregister register ON register.uuid = entry.register_id
                    WHERE entry.operation_id = execution.issuance_id AND entry.kind = 'issue' AND register.token_id = token_uuid)));
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_issue_source_current(proposal_uuid uuid)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT COALESCE((SELECT proposal.status = 'applied' AND tokens_register_issue_ready(proposal)
        AND tokens_register_appointment_current(approval.appointment_id, proposal.company_id, approval.decided_by_id, 'approve', clock_timestamp())
        AND tokens_register_appointment_current(application.appointment_id, proposal.company_id, application.decided_by_id, 'apply', clock_timestamp())
        FROM tokens_registerinstruction proposal JOIN tokens_registerinstructiondecision approval ON approval.uuid = proposal.approval_decision_id
        JOIN tokens_registerinstructiondecision application ON application.instruction_id = proposal.uuid AND application.kind = 'apply'
        WHERE proposal.uuid = proposal_uuid AND approval.kind = 'approve' AND approval.instruction_id = proposal.uuid), false);
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_link_approved(link_uuid uuid, at_time timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT EXISTS (SELECT 1 FROM tokens_registerwalletlinkdecision decision
        JOIN tokens_registerwalletlink proposal ON proposal.uuid = decision.register_wallet_link_id
        WHERE decision.register_wallet_link_id = link_uuid AND decision.kind = 'approve'
            AND tokens_register_appointment_current(decision.appointment_id, proposal.company_id,
                decision.decided_by_id, 'approve', at_time));
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_link_decision_digest(link_uuid uuid, decision_kind text, actor bigint, appointment_uuid uuid, decision_reason text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT encode(sha256(convert_to(jsonb_build_object('version', '1', 'link', link_uuid::text,
        'kind', decision_kind, 'actor', actor, 'appointment', appointment_uuid::text, 'reason', decision_reason,
        'links', CASE WHEN decision_kind = 'apply' THEN (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                'address', lower(wallet.address), 'member', wallet.member_id::text) ORDER BY lower(wallet.address)),
                '[]'::jsonb)
            FROM tokens_registerwalletlink proposal
            CROSS JOIN LATERAL jsonb_array_elements(proposal.mapping) item
            JOIN tokens_registermemberwallet wallet ON wallet.company_id = proposal.company_id
                AND lower(wallet.address) = lower(item->>'address')
            WHERE proposal.uuid = link_uuid) END)::text, 'UTF8')), 'hex');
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

CREATE OR REPLACE FUNCTION public.tokens_register_opening_approved(opening_uuid uuid, at_time timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT EXISTS (SELECT 1 FROM tokens_registeropeningdecision decision
        JOIN tokens_registeropening proposal ON proposal.uuid = decision.register_opening_id
        WHERE decision.register_opening_id = opening_uuid AND decision.kind = 'approve'
            AND tokens_register_appointment_current(decision.appointment_id, proposal.company_id,
                decision.decided_by_id, 'approve', at_time));
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_opening_decision_digest(opening_uuid uuid, decision_kind text, actor bigint, appointment_uuid uuid, decision_reason text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT encode(sha256(convert_to(jsonb_build_object('version', '1', 'opening', opening_uuid::text,
        'kind', decision_kind, 'actor', actor, 'appointment', appointment_uuid::text, 'reason', decision_reason,
        'boundary', (SELECT proposal.boundary->'block'->>'hash' FROM tokens_registeropening proposal
            WHERE proposal.uuid = opening_uuid),
        'register', CASE WHEN decision_kind = 'apply' THEN (SELECT jsonb_build_object('sequence', register.sequence,
            'head', register.head_hash) FROM tokens_shareregister register
            JOIN tokens_registeropening proposal ON proposal.token_id = register.token_id
            WHERE proposal.uuid = opening_uuid) END)::text, 'UTF8')), 'hex');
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

CREATE OR REPLACE FUNCTION public.tokens_register_pause_approval(proposal_uuid uuid, at_time timestamp with time zone)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT decision.uuid FROM tokens_registerpausechangedecision decision
    JOIN tokens_registerpausechange proposal ON proposal.uuid = decision.pause_change_id
    WHERE proposal.uuid = proposal_uuid AND decision.kind = 'approve'
        AND tokens_register_appointment_current(decision.appointment_id, proposal.company_id, decision.decided_by_id, 'approve', GREATEST(at_time, clock_timestamp()))
    ORDER BY decision.decided_at DESC, decision.uuid DESC LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_pause_approved(proposal_uuid uuid, at_time timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT tokens_register_pause_approval(proposal_uuid, at_time) IS NOT NULL;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_pause_decision_digest(proposal_uuid uuid, decision_kind text, actor bigint, appointment_uuid uuid, decision_reason text)
 RETURNS text
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT encode(sha256(convert_to(jsonb_build_object('proposal',to_jsonb(proposal),'kind',decision_kind,'actor',actor,
        'appointment',appointment_uuid,'reason',decision_reason,'token',to_jsonb(token),'company',to_jsonb(company),
        'ready',tokens_register_pause_ready(proposal),'approval',tokens_register_pause_approval(proposal.uuid,clock_timestamp()))::text,'UTF8')),'hex')
    FROM tokens_registerpausechange proposal JOIN tokens_sharetoken token ON token.uuid = proposal.token_id
    JOIN companies_company company ON company.uuid = proposal.company_id WHERE proposal.uuid = proposal_uuid;
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_pause_ready(proposal tokens_registerpausechange)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT COALESCE((SELECT company.status = 'active' AND token.status IN ('deployed','paused') AND token.chain = 'base'
        AND proposal.reason ~ '[^[:space:]]' AND length(proposal.reason) <= 1000
        AND proposal.authority_reference ~ '[^[:space:]]' AND length(proposal.authority_reference) <= 255
        AND proposal.snapshot->'company' = jsonb_build_object('uuid', company.uuid, 'name', company.name, 'acn', company.acn, 'status', company.status)
        AND proposal.snapshot->'token' = jsonb_build_object('uuid', token.uuid, 'name', token.name, 'symbol', token.symbol,
            'chain', token.chain, 'contract_address', lower(token.contract_address), 'authorised_shares', token.total_supply, 'decimals', token.decimals)
        AND proposal.intent->>'to' = lower(token.contract_address)
        AND proposal.intent->>'sender' ~ '^0x[0-9a-f]{40}$' AND proposal.intent->>'to' ~ '^0x[0-9a-f]{40}$'
        AND proposal.intent->>'to' <> '0x0000000000000000000000000000000000000000'
        AND proposal.intent->>'value' = '0' AND (proposal.intent->>'chain_id')::bigint IN (31337,84532)
        AND proposal.intent->>'data' = CASE WHEN proposal.paused THEN '0x8456cb59' ELSE '0x3f4ba83a' END
        AND proposal.intent = jsonb_build_object('chain_id',(proposal.intent->>'chain_id')::bigint,'sender',proposal.intent->>'sender',
            'to',lower(token.contract_address),'value','0','data',CASE WHEN proposal.paused THEN '0x8456cb59' ELSE '0x3f4ba83a' END)
        AND proposal.snapshot->'transaction' = proposal.intent
        AND proposal.intent_digest = encode(sha256(convert_to(proposal.intent::text, 'UTF8')), 'hex')
        AND evidence.company_id = company.uuid AND evidence.uploaded_by_id = proposal.submitted_by_id AND evidence.kind = 'authority'
        AND evidence.sha256 = proposal.evidence_fingerprint
        AND proposal.evidence_snapshot = jsonb_build_object('provided_by','company','evidence',evidence.uuid,'company',company.uuid,
            'document_type',evidence.kind,'name',evidence.original_filename,'file_size',evidence.file_size,'mime_type',evidence.mime_type,'sha256',evidence.sha256)
        AND proposal.file ~ ('^companies/' || company.uuid::text || '/register-pause-changes/' || proposal.uuid::text || '/[0-9a-f-]{36}[.]bin$')
        FROM tokens_sharetoken token JOIN companies_company company ON company.uuid = token.company_id
        JOIN tokens_registerevidence evidence ON evidence.uuid = proposal.authority_evidence_id
        WHERE token.uuid = proposal.token_id AND company.uuid = proposal.company_id), false);
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_pause_source_current(proposal_uuid uuid)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT COALESCE((SELECT proposal.status = 'applied' AND tokens_register_pause_ready(proposal)
        AND approval.pause_change_id = proposal.uuid AND approval.kind = 'approve'
        AND application.decided_by_id = proposal.reviewed_by_id AND application.decided_at = proposal.reviewed_at
        AND tokens_register_appointment_current(approval.appointment_id, proposal.company_id, approval.decided_by_id, 'approve', clock_timestamp())
        AND tokens_register_appointment_current(application.appointment_id, proposal.company_id, application.decided_by_id, 'apply', clock_timestamp())
        FROM tokens_registerpausechange proposal JOIN tokens_registerpausechangedecision approval ON approval.uuid = proposal.approval_decision_id
        JOIN tokens_registerpausechangedecision application ON application.pause_change_id = proposal.uuid AND application.kind = 'apply'
        WHERE proposal.uuid = proposal_uuid), false);
$function$;

CREATE OR REPLACE FUNCTION public.tokens_register_pause_source_lapsed(proposal_uuid uuid)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    SELECT EXISTS (SELECT 1 FROM tokens_registerpausechangedecision decision
        JOIN tokens_registerpausechange proposal ON proposal.uuid = decision.pause_change_id
        JOIN companies_companyappointment appointment ON appointment.uuid = decision.appointment_id
        LEFT JOIN companies_companyappointmentrevocation revocation ON revocation.appointment_id = appointment.uuid
        WHERE proposal.uuid = proposal_uuid AND (decision.uuid = proposal.approval_decision_id OR decision.kind = 'apply')
            AND (revocation.uuid IS NOT NULL OR appointment.expires_at <= clock_timestamp()));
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
        'register', to_jsonb(register), 'authorised_supply', token.total_supply, 'token_status', token.status,
        'is_transferable', token.is_transferable,
        'deployment', token.deployment_id, 'transaction', token.deployment_transaction_id, 'contract', token.contract_address,
        'legacy_hash', token.deployment_tx_hash, 'deployed_at', token.deployed_at, 'chain', token.chain,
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
        WHERE token.uuid = proposal.token_id AND token.company_id = proposal.company_id AND token.status = 'draft' AND token.is_transferable
            AND NULLIF(token.contract_address, '') IS NULL AND token.deployment_id IS NULL AND token.deployment_transaction_id IS NULL
            AND NULLIF(token.deployment_tx_hash, '') IS NULL AND token.deployed_at IS NULL AND NULLIF(token.chain, '') IS NULL
            AND register.sequence > 0 AND EXISTS (SELECT 1 FROM tokens_registerimport source WHERE source.token_id = token.uuid AND source.status = 'applied')
            AND COALESCE((SELECT shares FROM tokens_registerposition WHERE register_id = register.uuid AND member_id = proposal.from_member), 0) >= proposal.shares
            AND COALESCE((SELECT shares FROM tokens_registerposition WHERE register_id = register.uuid AND member_id = proposal.to_member), 0) + proposal.shares < 2::numeric^256
            AND tokens_register_company_date_ready(to_jsonb(proposal)))
        AND EXISTS (SELECT 1 FROM tokens_registermember member WHERE member.uuid = proposal.from_member AND member.company_id = proposal.company_id)
        AND tokens_register_particulars_snapshot(proposal.from_member) IS NOT DISTINCT FROM proposal.from_particulars
        AND NOT EXISTS (SELECT 1 FROM tokens_registermemberwallet wallet WHERE wallet.company_id = proposal.company_id
            AND wallet.member_id IN (proposal.from_member, proposal.to_member))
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

CREATE OR REPLACE FUNCTION public.tokens_shareissuancerequest_company_id_is_derived()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    parent_owner_id uuid;
BEGIN
    SELECT parent.company_id INTO parent_owner_id
    FROM tokens_sharetoken AS parent
    WHERE parent.uuid = NEW.token_id;

    IF parent_owner_id IS NULL THEN
        RAISE EXCEPTION 'tokens_shareissuancerequest.company_id cannot be derived: tokens_sharetoken % has no company_id', NEW.token_id;
    END IF;

    IF NEW.company_id IS NULL THEN
        NEW.company_id := parent_owner_id;
    ELSIF NEW.company_id <> parent_owner_id THEN
        RAISE EXCEPTION 'tokens_shareissuancerequest.company_id % does not match tokens_sharetoken.company_id %',
            NEW.company_id, parent_owner_id;
    END IF;

    IF TG_OP = 'UPDATE' AND OLD.company_id IS NOT NULL AND OLD.company_id <> NEW.company_id THEN
        RAISE EXCEPTION 'tokens_shareissuancerequest.company_id cannot change, from % to %', OLD.company_id, NEW.company_id;
    END IF;

    RETURN NEW;
END;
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

CREATE TRIGGER protect_pause_operation BEFORE INSERT OR UPDATE ON blockchain_outgoingoperation FOR EACH ROW EXECUTE FUNCTION protect_pause_operation();

CREATE TRIGGER tokens_company_capital_signature BEFORE INSERT ON blockchain_signedattempt FOR EACH ROW EXECUTE FUNCTION tokens_check_company_capital_signature();

CREATE CONSTRAINT TRIGGER tokens_company_capital_signature_effect AFTER INSERT ON blockchain_signedattempt DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_company_capital_signature();

CREATE TRIGGER tokens_company_issue_signature BEFORE INSERT ON blockchain_signedattempt FOR EACH ROW EXECUTE FUNCTION tokens_check_company_issue_signature();

CREATE CONSTRAINT TRIGGER tokens_company_issue_signature_effect AFTER INSERT ON blockchain_signedattempt DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_company_issue_signature();

CREATE TRIGGER tokens_company_pause_signature BEFORE INSERT ON blockchain_signedattempt FOR EACH ROW EXECUTE FUNCTION tokens_check_company_pause_signature();

CREATE CONSTRAINT TRIGGER tokens_company_pause_signature_effect AFTER INSERT ON blockchain_signedattempt DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_company_pause_signature();

CREATE CONSTRAINT TRIGGER tokens_deployment_signature_current AFTER INSERT ON blockchain_signedattempt DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_deployment_signature();

CREATE TRIGGER tokens_deployment_signature_source BEFORE INSERT ON blockchain_signedattempt FOR EACH ROW EXECUTE FUNCTION tokens_check_deployment_signature();

CREATE TRIGGER protect_capital_execution BEFORE INSERT OR DELETE OR UPDATE ON tokens_capitalincreaseexecution FOR EACH ROW EXECUTE FUNCTION protect_capital_execution();

CREATE TRIGGER tokens_company_capital_execution BEFORE INSERT OR UPDATE ON tokens_capitalincreaseexecution FOR EACH ROW EXECUTE FUNCTION tokens_guard_company_capital_execution();

CREATE CONSTRAINT TRIGGER tokens_company_capital_execution_effect AFTER INSERT OR UPDATE ON tokens_capitalincreaseexecution DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_company_capital_execution();

CREATE TRIGGER protect_capital_request BEFORE INSERT OR DELETE OR UPDATE ON tokens_capitalincreaserequest FOR EACH ROW EXECUTE FUNCTION protect_capital_request();

CREATE TRIGGER tokens_capitalincreaserequest_company_id_is_derived BEFORE INSERT OR UPDATE ON tokens_capitalincreaserequest FOR EACH ROW EXECUTE FUNCTION tokens_capitalincreaserequest_company_id_is_derived();

CREATE TRIGGER tokens_company_capital_request BEFORE INSERT OR DELETE OR UPDATE ON tokens_capitalincreaserequest FOR EACH ROW EXECUTE FUNCTION tokens_guard_company_capital_request();

CREATE CONSTRAINT TRIGGER tokens_company_capital_request_source AFTER INSERT OR UPDATE ON tokens_capitalincreaserequest DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_company_capital_request();

CREATE TRIGGER tokens_formerholder_owner_id_derive BEFORE INSERT OR UPDATE ON tokens_formerholder FOR EACH ROW EXECUTE FUNCTION tokens_formerholder_owner_id_is_derived();

CREATE TRIGGER protect_pause_change BEFORE INSERT OR DELETE OR UPDATE ON tokens_pausechange FOR EACH ROW EXECUTE FUNCTION protect_pause_change();

CREATE TRIGGER tokens_company_pause_execution BEFORE INSERT OR UPDATE ON tokens_pausechange FOR EACH ROW EXECUTE FUNCTION tokens_guard_company_pause_execution();

CREATE CONSTRAINT TRIGGER tokens_company_pause_execution_effect AFTER INSERT OR UPDATE ON tokens_pausechange DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_company_pause_execution();

CREATE TRIGGER tokens_register_acknowledgement_record BEFORE INSERT OR DELETE OR UPDATE ON tokens_registeracknowledgement FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_acknowledgement();

CREATE CONSTRAINT TRIGGER tokens_company_capital_preparation AFTER INSERT ON tokens_registercapitalincrease DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_company_capital_preparation();

CREATE TRIGGER tokens_company_capital_source BEFORE INSERT OR DELETE OR UPDATE ON tokens_registercapitalincrease FOR EACH ROW EXECUTE FUNCTION tokens_guard_company_capital();

CREATE TRIGGER tokens_company_capital_decision BEFORE INSERT OR DELETE OR UPDATE ON tokens_registercapitalincreasedecision FOR EACH ROW EXECUTE FUNCTION tokens_guard_company_capital_decision();

CREATE CONSTRAINT TRIGGER tokens_company_capital_decision_effect AFTER INSERT ON tokens_registercapitalincreasedecision DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_company_capital_decision();

CREATE TRIGGER tokens_register_correction_identity BEFORE INSERT OR DELETE OR UPDATE ON tokens_registercorrection FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_correction();

CREATE TRIGGER tokens_register_correction_decision_guard BEFORE INSERT OR DELETE OR UPDATE ON tokens_registercorrectiondecision FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_correction_decision();

CREATE CONSTRAINT TRIGGER tokens_register_deployment_preparation AFTER INSERT ON tokens_registerdeployment DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_register_deployment_preparation();

CREATE TRIGGER tokens_register_deployment_source BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerdeployment FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_deployment();

CREATE TRIGGER tokens_register_deployment_decision BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerdeploymentdecision FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_deployment_decision();

CREATE CONSTRAINT TRIGGER tokens_register_deployment_effect AFTER INSERT ON tokens_registerdeploymentdecision DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_register_deployment_decision();

CREATE TRIGGER tokens_company_issue_entry BEFORE INSERT ON tokens_registerentry FOR EACH ROW EXECUTE FUNCTION tokens_guard_company_issue_entry();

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

CREATE CONSTRAINT TRIGGER tokens_company_issue_preparation AFTER INSERT ON tokens_registerinstruction DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_company_issue_preparation();

CREATE TRIGGER tokens_company_issue_source BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerinstruction FOR EACH ROW EXECUTE FUNCTION tokens_guard_company_issue();

CREATE TRIGGER tokens_register_instruction_identity BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerinstruction FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_instruction();

CREATE TRIGGER tokens_company_issue_decision BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerinstructiondecision FOR EACH ROW EXECUTE FUNCTION tokens_guard_company_issue_decision();

CREATE CONSTRAINT TRIGGER tokens_company_issue_decision_effect AFTER INSERT ON tokens_registerinstructiondecision DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_company_issue_decision();

CREATE TRIGGER tokens_register_grant_member BEFORE INSERT ON tokens_registermember FOR EACH ROW EXECUTE FUNCTION tokens_guard_grant_member();

CREATE TRIGGER tokens_register_member_identity BEFORE DELETE OR UPDATE ON tokens_registermember FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_member();

CREATE TRIGGER tokens_register_transfer_member BEFORE INSERT ON tokens_registermember FOR EACH ROW EXECUTE FUNCTION tokens_guard_transfer_member();

CREATE TRIGGER tokens_register_member_cessation_guard BEFORE INSERT OR DELETE OR UPDATE ON tokens_registermembercessation FOR EACH ROW EXECUTE FUNCTION tokens_guard_member_cessation();

CREATE TRIGGER tokens_register_member_particulars_source BEFORE INSERT OR DELETE OR UPDATE ON tokens_registermemberparticulars FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_member_particulars();

CREATE TRIGGER tokens_register_member_wallet_identity BEFORE INSERT OR DELETE OR UPDATE ON tokens_registermemberwallet FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_member_wallet();

CREATE TRIGGER tokens_register_opening_history BEFORE INSERT OR UPDATE ON tokens_registeropening FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_opening_history();

CREATE TRIGGER tokens_register_opening_identity BEFORE INSERT OR DELETE OR UPDATE ON tokens_registeropening FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_opening();

CREATE TRIGGER tokens_register_opening_mapping_values BEFORE INSERT ON tokens_registeropening FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_opening_mapping_values();

CREATE CONSTRAINT TRIGGER tokens_register_opening_decision_effect AFTER INSERT ON tokens_registeropeningdecision DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_register_opening_decision();

CREATE TRIGGER tokens_register_opening_decision_guard BEFORE INSERT OR DELETE OR UPDATE ON tokens_registeropeningdecision FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_opening_decision();

CREATE TRIGGER tokens_register_particulars_change_identity BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerparticularschange FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_particulars_change();

CREATE CONSTRAINT TRIGGER tokens_register_particulars_edit_commit AFTER INSERT ON tokens_registerparticularschange DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_register_particulars_edit();

CREATE TRIGGER tokens_register_particulars_decision_guard BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerparticularschangedecision FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_particulars_decision();

CREATE CONSTRAINT TRIGGER tokens_company_pause_preparation AFTER INSERT ON tokens_registerpausechange DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_company_pause_preparation();

CREATE TRIGGER tokens_company_pause_source BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerpausechange FOR EACH ROW EXECUTE FUNCTION tokens_guard_company_pause();

CREATE TRIGGER tokens_company_pause_decision BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerpausechangedecision FOR EACH ROW EXECUTE FUNCTION tokens_guard_company_pause_decision();

CREATE CONSTRAINT TRIGGER tokens_company_pause_decision_effect AFTER INSERT ON tokens_registerpausechangedecision DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_company_pause_decision();

CREATE TRIGGER tokens_register_position_projection BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerposition FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_position();

CREATE TRIGGER tokens_register_reconciliation_record BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerreconciliation FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_reconciliation();

CREATE TRIGGER tokens_register_transfer_identity BEFORE INSERT OR DELETE OR UPDATE ON tokens_registertransfer FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_transfer();

CREATE CONSTRAINT TRIGGER tokens_register_transfer_decision_effect AFTER INSERT ON tokens_registertransferdecision DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_register_transfer_decision();

CREATE TRIGGER tokens_register_transfer_decision_guard BEFORE INSERT OR DELETE OR UPDATE ON tokens_registertransferdecision FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_transfer_decision();

CREATE TRIGGER tokens_register_wallet_link_identity BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerwalletlink FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_wallet_link();

CREATE CONSTRAINT TRIGGER tokens_register_link_decision_effect AFTER INSERT ON tokens_registerwalletlinkdecision DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_register_link_decision();

CREATE TRIGGER tokens_register_link_decision_guard BEFORE INSERT OR DELETE OR UPDATE ON tokens_registerwalletlinkdecision FOR EACH ROW EXECUTE FUNCTION tokens_guard_register_link_decision();

CREATE TRIGGER protect_issuance_projection BEFORE INSERT OR DELETE OR UPDATE ON tokens_shareissuance FOR EACH ROW EXECUTE FUNCTION protect_issuance_projection();

CREATE TRIGGER protect_issuance_execution BEFORE INSERT OR DELETE OR UPDATE ON tokens_shareissuanceexecution FOR EACH ROW EXECUTE FUNCTION protect_issuance_execution();

CREATE TRIGGER tokens_company_issue_execution BEFORE INSERT OR UPDATE ON tokens_shareissuanceexecution FOR EACH ROW EXECUTE FUNCTION tokens_guard_company_issue_execution();

CREATE CONSTRAINT TRIGGER tokens_company_issue_execution_effect AFTER INSERT OR UPDATE ON tokens_shareissuanceexecution DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_company_issue_execution();

CREATE TRIGGER tokens_guard_issuance_finalized_receipt BEFORE INSERT OR UPDATE ON tokens_shareissuanceexecution FOR EACH ROW EXECUTE FUNCTION tokens_guard_issuance_finalized_receipt();

CREATE TRIGGER protect_issuance_request BEFORE INSERT OR DELETE OR UPDATE ON tokens_shareissuancerequest FOR EACH ROW EXECUTE FUNCTION protect_issuance_request();

CREATE CONSTRAINT TRIGGER tokens_company_issue_request_source AFTER INSERT OR UPDATE ON tokens_shareissuancerequest DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tokens_check_company_issue_request();

CREATE TRIGGER tokens_issuance_review_decision BEFORE INSERT OR UPDATE ON tokens_shareissuancerequest FOR EACH ROW EXECUTE FUNCTION tokens_guard_issuance_review();

CREATE TRIGGER tokens_shareissuancerequest_company_id_is_derived BEFORE INSERT OR UPDATE ON tokens_shareissuancerequest FOR EACH ROW EXECUTE FUNCTION tokens_shareissuancerequest_company_id_is_derived();

CREATE TRIGGER tokens_share_register_identity BEFORE INSERT OR DELETE OR UPDATE ON tokens_shareregister FOR EACH ROW EXECUTE FUNCTION tokens_guard_share_register();

CREATE TRIGGER protect_capital_token BEFORE UPDATE ON tokens_sharetoken FOR EACH ROW EXECUTE FUNCTION protect_capital_token();

CREATE TRIGGER protect_issuance_token BEFORE UPDATE ON tokens_sharetoken FOR EACH ROW EXECUTE FUNCTION protect_issuance_token();

CREATE TRIGGER protect_token_deployment_identity BEFORE UPDATE ON tokens_sharetoken FOR EACH ROW EXECUTE FUNCTION protect_token_deployment_identity();

CREATE TRIGGER tokens_pause_projection BEFORE UPDATE ON tokens_sharetoken FOR EACH ROW EXECUTE FUNCTION tokens_guard_pause_projection();

CREATE TRIGGER tokens_registered_class_company BEFORE UPDATE OF company_id ON tokens_sharetoken FOR EACH ROW EXECUTE FUNCTION tokens_guard_registered_class();

CREATE TRIGGER protect_swap_approval BEFORE INSERT OR UPDATE ON tokens_tokendeployment FOR EACH ROW EXECUTE FUNCTION protect_swap_approval();

CREATE TRIGGER protect_token_deployment BEFORE INSERT OR DELETE OR UPDATE ON tokens_tokendeployment FOR EACH ROW EXECUTE FUNCTION protect_token_deployment();
