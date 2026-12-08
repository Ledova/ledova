CREATE OR REPLACE FUNCTION public.whitelist_check_wallet_invalidation()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Wallets and the chain were removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.whitelist_company_wallet_ready(instruction whitelist_companywalletinstruction)
 RETURNS boolean
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Wallets and the chain were removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.whitelist_eligibility_invalidation_cause(bound_cause text, bound_invalidation_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Wallets and the chain were removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.whitelist_eligibility_invalidation_facts(bound_account_id uuid, bound_wallet_id uuid, bound_chain_id bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Wallets and the chain were removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.whitelist_guard_eligibility_invalidation()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Wallets and the chain were removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.whitelist_guard_invalidation_change()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Wallets and the chain were removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.whitelist_guard_wallet_nomination()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Wallets and the chain were removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.whitelist_lock_eligibility_invalidation(command jsonb)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Wallets and the chain were removed' USING ERRCODE = '23514';
END;
$function$;

CREATE OR REPLACE FUNCTION public.whitelist_wallet_nomination_current(nomination whitelist_companywalletnomination)
 RETURNS boolean
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'Wallets and the chain were removed' USING ERRCODE = '23514';
END;
$function$;

CREATE TRIGGER whitelist_eligibility_invalidation_history BEFORE INSERT OR DELETE OR UPDATE ON whitelist_whitelisteligibilityinvalidation FOR EACH ROW EXECUTE FUNCTION whitelist_guard_eligibility_invalidation();

