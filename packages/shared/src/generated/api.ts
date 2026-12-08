export interface ApiPaths {
  '/api/auth/verify/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_auth_verify_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/change-password/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_change_password_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/device-tokens/register/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_device_tokens_register_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/device-tokens/unregister/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_device_tokens_unregister_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/email-verification/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_email_verification_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/financial-profiles/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_financial_profiles_list'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/notifications/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_notifications_list'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/notifications/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch: ApiOperations['api_notifications_partial_update'];
    trace?: never;
  };
  '/api/notifications/mark-all-read/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_notifications_mark_all_read_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/notifications/unread-count/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_notifications_unread_count_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/operator/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_operator_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/password-reset/confirm/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_password_reset_confirm_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/password-reset/request/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_password_reset_request_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/resend-verification/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_resend_verification_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/restart-signup/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_restart_signup_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/signin/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_signin_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/signout-all/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_signout_all_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/signout/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_signout_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/signup/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_signup_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/token/refresh/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_token_refresh_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/user-accounts/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_user_accounts_list'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/user-accounts/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch: ApiOperations['api_user_accounts_partial_update'];
    trace?: never;
  };
  '/api/user-preferences/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_user_preferences_list'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/user-profiles/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_user_profiles_list'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/user-profiles/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch: ApiOperations['api_user_profiles_partial_update'];
    trace?: never;
  };
  '/api/user-profiles/delete-account/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_user_profiles_delete_account_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/user-profiles/export-data/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_user_profiles_export_data_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/companies/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_companies_list'];
    put?: never;
    post: ApiOperations['api_v1_companies_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/companies/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_companies_retrieve'];
    put?: never;
    post?: never;
    delete: ApiOperations['api_v1_companies_destroy'];
    options?: never;
    head?: never;
    patch: ApiOperations['api_v1_companies_partial_update'];
    trace?: never;
  };
  '/api/v1/companies/{uuid}/pack/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_companies_pack_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/companies/{uuid}/packs/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_companies_packs_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/company-authority/appointments/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_company_authority_appointments_list'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/company-authority/appointments/{uuid}/revoke/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_company_authority_appointments_revoke_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/company-authority/appointments/{uuid}/signup-terms/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_company_authority_appointments_signup_terms_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/company-authority/appointments/team/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_company_authority_appointments_team_list'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/company-authority/invitations/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_company_authority_invitations_list'];
    put?: never;
    post: ApiOperations['api_v1_company_authority_invitations_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/company-authority/invitations/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete: ApiOperations['api_v1_company_authority_invitations_destroy'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/company-authority/invitations/accept/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_company_authority_invitations_accept_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/company-authority/requests/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_company_authority_requests_list'];
    put?: never;
    post: ApiOperations['api_v1_company_authority_requests_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/company-authority/requests/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_company_authority_requests_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/company-authority/requests/{uuid}/admit/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_company_authority_requests_admit_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/company-authority/requests/{uuid}/file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_company_authority_requests_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/company-authority/requests/{uuid}/revoke/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_company_authority_requests_revoke_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/company-authority/requests/{uuid}/withdraw/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_company_authority_requests_withdraw_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_list'];
    put?: never;
    post: ApiOperations['api_v1_tokens_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_retrieve'];
    put?: never;
    post?: never;
    delete: ApiOperations['api_v1_tokens_destroy'];
    options?: never;
    head?: never;
    patch: ApiOperations['api_v1_tokens_partial_update'];
    trace?: never;
  };
  '/api/v1/tokens/{uuid}/class-rights-file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_class_rights_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/{uuid}/class-rights/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_class_rights_retrieve'];
    put?: never;
    post: ApiOperations['api_v1_tokens_class_rights_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/{uuid}/holders/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_holders_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/{uuid}/ownership-holders/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_ownership_holders_list'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/{uuid}/register/certificate/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_certificate_retrieve'];
    put?: never;
    post: ApiOperations['api_v1_tokens_register_certificate_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/{uuid}/register/entries/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_entries_list'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/{uuid}/register/entries/{entry}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete: ApiOperations['api_v1_tokens_register_entries_destroy'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/{uuid}/register/inspection-copies/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_inspection_copies_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/{uuid}/register/inspection-copy/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_inspection_copy_retrieve'];
    put?: never;
    post: ApiOperations['api_v1_tokens_register_inspection_copy_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/{uuid}/register/members/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_members_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/member-associations/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_member_associations_list'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/member-associations/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_member_associations_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/member-associations/{uuid}/revoke/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_tokens_member_associations_revoke_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/member-invitations/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_member_invitations_list'];
    put?: never;
    post: ApiOperations['api_v1_tokens_member_invitations_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/member-invitations/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_member_invitations_retrieve'];
    put?: never;
    post?: never;
    delete: ApiOperations['api_v1_tokens_member_invitations_destroy'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/member-invitations/accept/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_tokens_member_invitations_accept_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/member-invitations/preview/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_tokens_member_invitations_preview_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/member-invitations/send-email/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_tokens_member_invitations_send_email_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/member-records/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_member_records_list'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/member-records/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_member_records_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/member-records/{uuid}/entries/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_member_records_entries_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/ownership/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_ownership_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-allotments/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_allotments_list'];
    put?: never;
    post: ApiOperations['api_v1_tokens_register_allotments_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-allotments/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_allotments_retrieve'];
    put?: never;
    post?: never;
    delete: ApiOperations['api_v1_tokens_register_allotments_destroy'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-allotments/{uuid}/agreement-file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_allotments_agreement_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-allotments/{uuid}/decide/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_tokens_register_allotments_decide_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-allotments/{uuid}/decision-preview/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_tokens_register_allotments_decision_preview_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-allotments/{uuid}/file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_allotments_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-allotments/{uuid}/receipt-file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_allotments_receipt_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-award-ends/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_award_ends_list'];
    put?: never;
    post: ApiOperations['api_v1_tokens_register_award_ends_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-award-ends/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_award_ends_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-award-ends/{uuid}/file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_award_ends_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-award-vesting-reversals/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_award_vesting_reversals_list'];
    put?: never;
    post: ApiOperations['api_v1_tokens_register_award_vesting_reversals_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-award-vesting-reversals/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_award_vesting_reversals_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-award-vesting-reversals/{uuid}/file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_award_vesting_reversals_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-award-vestings/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_award_vestings_list'];
    put?: never;
    post: ApiOperations['api_v1_tokens_register_award_vestings_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-award-vestings/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_award_vestings_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-award-vestings/{uuid}/file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_award_vestings_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-awards/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_awards_list'];
    put?: never;
    post: ApiOperations['api_v1_tokens_register_awards_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-awards/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_awards_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-awards/{uuid}/file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_awards_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-evidence/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_tokens_register_evidence_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-grants/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_grants_list'];
    put?: never;
    post: ApiOperations['api_v1_tokens_register_grants_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-grants/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_grants_retrieve'];
    put?: never;
    post?: never;
    delete: ApiOperations['api_v1_tokens_register_grants_destroy'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-grants/{uuid}/acceptance-file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_grants_acceptance_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-grants/{uuid}/decide/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_tokens_register_grants_decide_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-grants/{uuid}/decision-preview/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_tokens_register_grants_decision_preview_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-grants/{uuid}/file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_grants_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-grants/{uuid}/terms-file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_grants_terms_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-imports/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_imports_list'];
    put?: never;
    post: ApiOperations['api_v1_tokens_register_imports_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-imports/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_imports_retrieve'];
    put?: never;
    post?: never;
    delete: ApiOperations['api_v1_tokens_register_imports_destroy'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-imports/{uuid}/asic-file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_imports_asic_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-imports/{uuid}/decide/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_tokens_register_imports_decide_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-imports/{uuid}/decision-preview/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_tokens_register_imports_decision_preview_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-imports/{uuid}/file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_imports_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-member-documents/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_member_documents_list'];
    put?: never;
    post: ApiOperations['api_v1_tokens_register_member_documents_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-member-documents/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_member_documents_retrieve'];
    put?: never;
    post?: never;
    delete: ApiOperations['api_v1_tokens_register_member_documents_destroy'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-member-documents/{uuid}/file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_member_documents_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-particulars-changes/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_particulars_changes_list'];
    put?: never;
    post: ApiOperations['api_v1_tokens_register_particulars_changes_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-particulars-changes/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_particulars_changes_retrieve'];
    put?: never;
    post?: never;
    delete: ApiOperations['api_v1_tokens_register_particulars_changes_destroy'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-particulars-changes/{uuid}/file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_particulars_changes_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-people/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_people_list'];
    put?: never;
    post: ApiOperations['api_v1_tokens_register_people_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-people/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete: ApiOperations['api_v1_tokens_register_people_destroy'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-transfers/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_transfers_list'];
    put?: never;
    post: ApiOperations['api_v1_tokens_register_transfers_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-transfers/{uuid}/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_transfers_retrieve'];
    put?: never;
    post?: never;
    delete: ApiOperations['api_v1_tokens_register_transfers_destroy'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-transfers/{uuid}/decide/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_tokens_register_transfers_decide_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-transfers/{uuid}/decision-preview/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: ApiOperations['api_v1_tokens_register_transfers_decision_preview_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-transfers/{uuid}/file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_transfers_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register-transfers/{uuid}/instrument-file/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_transfers_instrument_file_retrieve'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/tokens/register/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: ApiOperations['api_v1_tokens_register_list'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
}
export type ApiWebhooks = Record<string, never>;
export interface ApiComponents {
  schemas: {
    _CompanyUserProfile: {
      fullName: string | null;
    };
    _CompanyUserProfileCreateRequest: {
      firstName: string;
      lastName: string;
    };
    AccountExportData: {
      account: ApiComponents['schemas']['ExportedAccount'] | null;
      exportedAt: string;
      financialProfile: ApiComponents['schemas']['ExportedFinancialProfile'] | null;
      profile: ApiComponents['schemas']['ExportedProfile'] | null;
      termsAcceptances: ApiComponents['schemas']['ExportedTermsAcceptance'][];
      user: ApiComponents['schemas']['ExportedUser'];
    };
    AccountSummary: {
      accountNumber: string;
      accountType: ApiComponents['schemas']['AccountTypeEnum'];
      activationDate: string | null;
      role: ApiComponents['schemas']['RoleEnum'];
      uuid: string;
    };
    AccountTypeEnum: 'individual';
    AuthCookieRefreshed: {
      message: string;
    };
    AuthEmailVerified: {
      email: string;
      isEmailVerified: boolean;
      tokens?: ApiComponents['schemas']['AuthTokenPair'][];
      uuid: string | null;
    };
    AuthIdentity: {
      email: string;
      isEmailVerified: boolean;
      uuid: string | null;
    };
    AuthorityCompanyIdentitySnapshot: {
      abn: string;
      acn: string;
      companyType: ApiComponents['schemas']['CompanyTypeEnum'];
      name: string;
    };
    AuthorityPersonIdentitySnapshot: {
      email: string;
      fullName: string;
      profileUuid: string;
      userId: number;
    };
    AuthPasswordChanged: {
      message: string;
    };
    AuthRefreshError: {
      error: string;
    };
    AuthRefreshRequestRequest: {
      refresh?: ((string | null) | 0 | false | unknown[] | Record<string, never>) | null;
    };
    AuthRefreshResponse:
      ApiComponents['schemas']['AuthTokensRefreshed'] | ApiComponents['schemas']['AuthCookieRefreshed'];
    AuthSession: {
      email: string;
      isEmailVerified: boolean;
      tokens?: ApiComponents['schemas']['AuthTokenPair'][];
      uuid: string | null;
    };
    AuthSessionValidity: {
      expiresAt?: string;
      valid: boolean;
    };
    AuthSignedOut: {
      message: string;
    };
    AuthSignedOutEverywhere: {
      message: string;
    };
    AuthSignoutRequestRequest: {
      refresh?: ((string | null) | 0 | false | unknown[] | Record<string, never>) | null;
    };
    AuthTokenPair: {
      accessToken: string;
      refreshToken: string;
    };
    AuthTokensRefreshed: {
      access: string;
      refresh: string;
    };
    AuthVerificationResent: {
      message: string;
    };
    BlankEnum: '';
    ChangePasswordRequest: {
      currentPassword: string;
      newPassword: string;
      newPasswordConfirm: string;
    };
    ClassOwnershipHolders: {
      asAt: string;
      count: number;
      issuedSupply: string;
      next: string | null;
      previous: string | null;
      results: ApiComponents['schemas']['OwnershipHolder'][];
      sequence: number;
      token: string;
    };
    ClassRightsAttributes: {
      capital?: ApiComponents['schemas']['ClassRightsCapital'];
      conversion?: ApiComponents['schemas']['ClassRightsConversion'];
      dividends?: ApiComponents['schemas']['ClassRightsDividends'];
      redemption?: ApiComponents['schemas']['ClassRightsRedemption'];
      transfers?: ApiComponents['schemas']['ClassRightsTransfers'];
      voting?: ApiComponents['schemas']['ClassRightsVoting'];
    };
    ClassRightsAttributesRequest: {
      capital?: ApiComponents['schemas']['ClassRightsCapitalRequest'];
      conversion?: ApiComponents['schemas']['ClassRightsConversionRequest'];
      dividends?: ApiComponents['schemas']['ClassRightsDividendsRequest'];
      redemption?: ApiComponents['schemas']['ClassRightsRedemptionRequest'];
      transfers?: ApiComponents['schemas']['ClassRightsTransfersRequest'];
      voting?: ApiComponents['schemas']['ClassRightsVotingRequest'];
    };
    ClassRightsCapital: {
      amount?: string;
      basis?: string;
      cap?: string;
      conditions?: string;
      currency?: string;
      multiple?: string;
      participation?: ApiComponents['schemas']['ParticipationEnum'];
      ranking?: string;
      type: ApiComponents['schemas']['ClassRightsCapitalTypeEnum'];
    };
    ClassRightsCapitalRequest: {
      amount?: string;
      basis?: string;
      cap?: string;
      conditions?: string;
      currency?: string;
      multiple?: string;
      participation?: ApiComponents['schemas']['ParticipationEnum'];
      ranking?: string;
      type: ApiComponents['schemas']['ClassRightsCapitalTypeEnum'];
    };
    ClassRightsCapitalTypeEnum: 'not_recorded' | 'residual' | 'preferential' | 'custom';
    ClassRightsConversion: {
      conditions?: string;
      ratio?: string;
      targetClass?: string;
      type: ApiComponents['schemas']['ClassRightsConversionTypeEnum'];
    };
    ClassRightsConversionRequest: {
      conditions?: string;
      ratio?: string;
      targetClass?: string;
      type: ApiComponents['schemas']['ClassRightsConversionTypeEnum'];
    };
    ClassRightsConversionTypeEnum: 'not_recorded' | 'convertible' | 'none' | 'custom';
    ClassRightsDividends: {
      amount?: string;
      basis?: string;
      conditions?: string;
      cumulative?: ApiComponents['schemas']['CumulativeEnum'];
      currency?: string;
      rate?: string;
      type: ApiComponents['schemas']['ClassRightsDividendsTypeEnum'];
    };
    ClassRightsDividendsRequest: {
      amount?: string;
      basis?: string;
      conditions?: string;
      cumulative?: ApiComponents['schemas']['CumulativeEnum'];
      currency?: string;
      rate?: string;
      type: ApiComponents['schemas']['ClassRightsDividendsTypeEnum'];
    };
    ClassRightsDividendsTypeEnum: 'not_recorded' | 'participating' | 'preferential' | 'none' | 'custom';
    ClassRightsDocument: {
      company: string;
      documentType: string;
      evidence: string;
      fileSize: number;
      mimeType: string;
      name: string;
      providedBy: string;
      sha256: string;
    };
    ClassRightsPage: {
      administrationAppointment: string | null;
      count: number;
      current: ApiComponents['schemas']['ClassRightsRevision'] | null;
      next: string | null;
      previous: string | null;
      results: ApiComponents['schemas']['ClassRightsRevision'][];
    };
    ClassRightsRedemption: {
      conditions?: string;
      trigger?: ApiComponents['schemas']['TriggerEnum'];
      type: ApiComponents['schemas']['ClassRightsRedemptionTypeEnum'];
    };
    ClassRightsRedemptionRequest: {
      conditions?: string;
      trigger?: ApiComponents['schemas']['TriggerEnum'];
      type: ApiComponents['schemas']['ClassRightsRedemptionTypeEnum'];
    };
    ClassRightsRedemptionTypeEnum: 'not_recorded' | 'redeemable' | 'not_redeemable' | 'custom';
    ClassRightsRevision: {
      appointment: string;
      attributes: ApiComponents['schemas']['ClassRightsAttributes'];
      createdAt: string;
      documentReference: string;
      documents: ApiComponents['schemas']['ClassRightsDocument'][];
      effectiveDate: string | null;
      idempotencyKey: string;
      recordedBy: number;
      recordedByName: string;
      revision: number;
      summary: string;
      token: string;
      uuid: string;
    };
    ClassRightsTransfers: {
      boardConsent?: boolean;
      conditions?: string;
      preEmption?: boolean;
      type: ApiComponents['schemas']['ClassRightsTransfersTypeEnum'];
    };
    ClassRightsTransfersRequest: {
      boardConsent?: boolean;
      conditions?: string;
      preEmption?: boolean;
      type: ApiComponents['schemas']['ClassRightsTransfersTypeEnum'];
    };
    ClassRightsTransfersTypeEnum: 'not_recorded' | 'restricted' | 'no_class_restrictions' | 'custom';
    ClassRightsVoting: {
      conditions?: string;
      type: ApiComponents['schemas']['ClassRightsVotingTypeEnum'];
      votesPerShare?: string;
    };
    ClassRightsVotingRequest: {
      conditions?: string;
      type: ApiComponents['schemas']['ClassRightsVotingTypeEnum'];
      votesPerShare?: string;
    };
    ClassRightsVotingTypeEnum: 'not_recorded' | 'general' | 'conditional' | 'no_general_vote' | 'custom';
    ClassRightsWriteRequest: {
      appointment: string;
      attributes?: ApiComponents['schemas']['ClassRightsAttributesRequest'];
      documentReference?: string;
      documents?: string[];
      effectiveDate?: string | null;
      idempotencyKey: string;
      previousRevision: number;
      summary: string;
    };
    CompanyAdministrativeAccess: {
      capabilities: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      draftSetup: boolean;
    };
    CompanyAppointment: {
      capabilities: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      createdAt: string;
      declarationText: string | null;
      declarationVersion: string | null;
      delegatableCapabilities: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      expiresAt: string | null;
      isEffective: boolean;
      revocationBlockedReason: string | null;
      revokedAt: string | null;
      status: ApiComponents['schemas']['CompanyAppointmentStatusEnum'];
      uuid: string;
    };
    CompanyAppointmentSourceEnum: 'initial' | 'invitation' | 'legacy_owner';
    CompanyAppointmentStatusEnum: 'active' | 'expired' | 'revoked';
    CompanyAuthorityDeclarationVersionEnum: '2026-10-04';
    CompanyAuthorityRequest: {
      appointment: ApiComponents['schemas']['CompanyAppointment'] | null;
      company: string;
      companyIdentity: ApiComponents['schemas']['AuthorityCompanyIdentitySnapshot'];
      companyIdentityRaw: ApiComponents['schemas']['AuthorityCompanyIdentitySnapshot'];
      createdAt: string;
      delegatableCapabilities: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      fileSha256: string;
      fileSize: number;
      fileUrl: string | null;
      idempotencyKey: string;
      mimeType: string;
      originalFilename: string;
      personIdentity: ApiComponents['schemas']['AuthorityPersonIdentitySnapshot'];
      personIdentityRaw: ApiComponents['schemas']['AuthorityPersonIdentitySnapshot'];
      purpose: string;
      requestDigest: string;
      requestedCapabilities: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      requestedExpiresAt: string | null;
      requesterProfile: string;
      status: ApiComponents['schemas']['CompanyAuthorityStatusEnum'];
      uuid: string;
      verificationMessage: string;
      verificationStatus: ApiComponents['schemas']['VerificationStatusEnum'];
      withdrawnAt: string | null;
    };
    CompanyAuthorityRequestAdmissionRequest: {
      acceptDeclaration: boolean;
      declarationVersion: ApiComponents['schemas']['ServiceTermsVersionEnum'];
    };
    CompanyAuthorityRequestUploadRequest: {
      company: string;
      delegatableCapabilities?: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      file?: Blob;
      idempotencyKey: string;
      requestedCapabilities?: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      requestedExpiresAt?: string | null;
    };
    CompanyAuthorityStatusEnum: 'pending' | 'withdrawn' | 'admitted';
    CompanyCapabilityEnum: 'admin' | 'prepare' | 'approve' | 'apply' | 'finance' | 'read_register';
    CompanyDetail: {
      abn?: string;
      acn: string;
      activatedAt: string | null;
      addressLine1?: string;
      addressLine2?: string;
      administrativeAccess: ApiComponents['schemas']['CompanyAdministrativeAccess'];
      canIssueTokens: boolean;
      city?: string;
      companyType?: ApiComponents['schemas']['CompanyTypeEnum'];
      companyTypeDisplay: string;
      country?: string;
      createdAt: string;
      description?: string;
      displayName: string;
      email: string | null;
      foundedYear?: number | null;
      industry?: string;
      isActive: boolean;
      isOwner: boolean;
      name: string;
      ownershipSharingChangedAt: string | null;
      ownershipSharingChangedBy: number | null;
      phone?: string;
      postcode?: string;
      primaryContact: ApiComponents['schemas']['_CompanyUserProfile'] | null;
      shareOwnershipWithMembers: boolean;
      state?: string;
      status: ApiComponents['schemas']['CompanyStatusEnum'];
      statusDisplay: string;
      tradingName?: string;
      updatedAt: string;
      uuid: string;
    };
    CompanyList: {
      acn: string;
      administrativeAccess: ApiComponents['schemas']['CompanyAdministrativeAccess'];
      city: string;
      companyType: ApiComponents['schemas']['CompanyTypeEnum'];
      companyTypeDisplay: string;
      createdAt: string;
      displayName: string;
      industry: string;
      isActive: boolean;
      isOwner: boolean;
      name: string;
      state: string;
      status: ApiComponents['schemas']['CompanyStatusEnum'];
      statusDisplay: string;
      tradingName: string;
      uuid: string;
    };
    CompanyOwnershipSummary: {
      asAt: string;
      classes: ApiComponents['schemas']['OwnershipClass'][];
      company: string;
      companyName: string;
      complete: boolean;
      issuedSupply: string | null;
      totalHolders: number | null;
    };
    CompanyPackRecord: {
      classes: number;
      digest: string;
      instruction: string;
      preparedAt: string;
      preparedByName: string;
      recipient: string;
    };
    CompanyPackRequestRequest: {
      appointment: string;
      instruction: string;
      recipient: string;
    };
    CompanyPacks: {
      packs: ApiComponents['schemas']['CompanyPackRecord'][];
    };
    CompanyRegistered: {
      company: ApiComponents['schemas']['CompanyDetail'];
      message: string;
    };
    CompanyRegistrationRequest: {
      abn?: string;
      acn: string;
      companyType?: ApiComponents['schemas']['CompanyTypeEnum'];
      name: string;
      primaryContact: ApiComponents['schemas']['_CompanyUserProfileCreateRequest'];
      tradingName?: string;
    };
    CompanySignupTermsReceipt: {
      acceptedAt: string;
      acceptedBy: number;
      acceptedProfile: string;
      appointment: string;
      company: string;
      declarationText: string;
      declarationVersion: string;
    };
    CompanyStatusEnum: 'draft' | 'active' | 'warning' | 'suspended' | 'delisted';
    CompanyTeamAppointment: {
      capabilities: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      company: string;
      createdAt: string;
      delegatableCapabilities: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      email: string;
      expiresAt: string | null;
      isEffective: boolean;
      name: string;
      revocationBlockedReason: string | null;
      revokedAt: string | null;
      source: ApiComponents['schemas']['CompanyAppointmentSourceEnum'];
      status: ApiComponents['schemas']['CompanyAppointmentStatusEnum'];
      uuid: string;
    };
    CompanyTeamInvitation: {
      acceptanceDeadline: string;
      acceptedAt: string | null;
      appointmentExpiresAt: string | null;
      capabilities: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      company: string;
      companyName: string;
      createdAt: string;
      delegatableCapabilities: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      idempotencyKey: string;
      inviterAppointment: string;
      uuid: string;
    };
    CompanyTeamInvitationAcceptRequest: {
      acceptDeclaration: boolean;
      code: string;
      declarationVersion: ApiComponents['schemas']['CompanyAuthorityDeclarationVersionEnum'];
    };
    CompanyTeamInvitationCreateRequest: {
      acceptanceDeadline?: string | null;
      appointmentExpiresAt?: string | null;
      capabilities: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      company: string;
      delegatableCapabilities?: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      idempotencyKey: string;
      inviterAppointment: string;
    };
    CompanyTeamInvitationIssued: {
      acceptanceDeadline: string;
      acceptedAt: string | null;
      appointmentExpiresAt: string | null;
      capabilities: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      code: string | null;
      company: string;
      companyName: string;
      createdAt: string;
      delegatableCapabilities: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      idempotencyKey: string;
      inviterAppointment: string;
      uuid: string;
    };
    CompanyTypeEnum: 'pty' | 'public' | 'unlisted';
    CumulativeEnum: 'not_recorded' | 'cumulative' | 'non_cumulative';
    CurrencyEnum: 'AUD';
    DeletedAccountResponse: {
      message: string;
    };
    DeviceToken: {
      createdAt: string;
      deviceType: ApiComponents['schemas']['DeviceTypeEnum'];
      isActive?: boolean;
      lastUsedAt: string;
      pushToken: string;
      uuid: string;
    };
    DeviceTokenNotFound: {
      detail: string;
    };
    DeviceTypeEnum: 'ios' | 'android';
    EmailDeliveryEnum: 'accepted';
    EmailVerificationRequest: {
      email: string;
      token: string;
    };
    ExportedAccount: {
      accountNumber: string;
      accountType: string;
      activationDate: string | null;
      createdAt: string;
      uuid: string;
    };
    ExportedFinancialProfile: {
      intendedUse: string | null;
      intendedUseOtherText: string | null;
      occupation: string | null;
      sourceOfFunds: unknown;
      sourceOfFundsOtherText: string | null;
    };
    ExportedProfile: {
      createdAt: string;
      fullName: string | null;
      residentialAddress: string | null;
    };
    ExportedTermsAcceptance: {
      createdAt: string;
      statement: string;
      version: string;
    };
    ExportedUser: {
      dateJoined: string;
      email: string;
      isEmailVerified: boolean;
    };
    FinancialProfile: {
      intendedUse?:
        | (
            | ApiComponents['schemas']['IntendedUseEnum']
            | ApiComponents['schemas']['BlankEnum']
            | ApiComponents['schemas']['NullEnum']
          )
        | null;
      intendedUseOtherText?: string | null;
      occupation?: string | null;
      sourceOfFunds?: unknown;
      sourceOfFundsOtherText?: string | null;
      userProfile: string;
      uuid: string;
    };
    FormerMember: {
      ceasedOn: string;
      correctedBy: string | null;
      corrects: string | null;
      identityRecordedAt: string;
      identitySource: string;
      identitySourceDisplay: string;
      member: string | null;
      name: string;
      residentialAddress: string;
      returnedEntry: string | null;
      returnedOn: string | null;
      sharesAtCessation: string;
      sourceEffectiveOn: string | null;
      sourceEntry: string | null;
      sourceEntryKind: string | null;
      sourceEntrySequence: number | null;
      uuid: string;
    };
    HolderTypeEnum: 'member' | 'unidentified';
    IdentitySourceEnum: 'company_recorded';
    IntendedUseEnum: 'long_term_investment' | 'trading_crypto' | 'savings' | 'other';
    MarkAllReadResponse: {
      marked: number;
    };
    MemberAssociation: {
      acceptedEmail: string;
      company: string;
      createdAt: string;
      current: boolean;
      invitation: string;
      member: string;
      user: number;
      userAccount: string;
      uuid: string;
    };
    MemberAssociationRevokeRequest: {
      appointment: string;
      idempotencyKey: string;
      reason: string;
    };
    MemberInvitation: {
      acceptanceDeadline: string;
      appointment: string;
      company: string;
      createdAt: string;
      intendedEmail: string;
      issuedBy: number;
      member: string;
      status: ApiComponents['schemas']['MemberInvitationStatusEnum'];
      uuid: string;
    };
    MemberInvitationAcceptRequest: {
      code: string;
      confirmation: boolean;
      userAccount: string;
    };
    MemberInvitationCreateRequest: {
      acceptanceDeadline?: string | null;
      appointment: string;
      company: string;
      intendedEmail: string;
      member: string;
      operationId: string;
    };
    MemberInvitationEmail: {
      acceptanceDeadline: string;
      appointment: string;
      company: string;
      createdAt: string;
      emailDelivery: ApiComponents['schemas']['EmailDeliveryEnum'];
      intendedEmail: string;
      issuedBy: number;
      member: string;
      status: ApiComponents['schemas']['MemberInvitationStatusEnum'];
      uuid: string;
    };
    MemberInvitationIssued: {
      acceptanceDeadline: string;
      appointment: string;
      code: string | null;
      company: string;
      createdAt: string;
      intendedEmail: string;
      issuedBy: number;
      member: string;
      status: ApiComponents['schemas']['MemberInvitationStatusEnum'];
      uuid: string;
    };
    MemberInvitationPreview: {
      acceptanceDeadline: string;
      company: ApiComponents['schemas']['MemberInvitationSubject'];
      intendedEmail: string;
      member: ApiComponents['schemas']['MemberInvitationSubject'];
      status: ApiComponents['schemas']['MemberInvitationPreviewStatusEnum'];
    };
    MemberInvitationPreviewRequestRequest: {
      code: string;
    };
    MemberInvitationPreviewStatusEnum: 'pending' | 'accepted';
    MemberInvitationStatusEnum: 'pending' | 'expired' | 'unavailable' | 'accepted' | 'revoked';
    MemberInvitationSubject: {
      name: string;
      uuid: string;
    };
    MemberOwnershipClass: {
      initialized: boolean;
      issuedSupply: string | null;
      name: string;
      ownShares: string | null;
      recordedAt: string | null;
      sequence: number | null;
      symbol: string;
      tokenType: string;
      totalHolders: number | null;
      uuid: string;
    };
    MemberOwnershipSummary: {
      asAt: string;
      classes: ApiComponents['schemas']['MemberOwnershipClass'][];
      company: string;
      companyName: string;
      complete: boolean;
      issuedSupply: string | null;
      totalHolders: number | null;
    };
    MemberRecord: {
      awards: ApiComponents['schemas']['MemberRecordAward'][];
      classes: ApiComponents['schemas']['MemberRecordClass'][];
      company: ApiComponents['schemas']['MemberRecordCompany'];
      identitySource: ApiComponents['schemas']['IdentitySourceEnum'];
      member: string;
      name: string;
      ownership: ApiComponents['schemas']['MemberOwnershipSummary'] | null;
      residentialAddress: string;
      uuid: string;
    };
    MemberRecordAward: {
      availableShares: string;
      endedUnvestedShares: string;
      endedVestedShares: string;
      ends: ApiComponents['schemas']['MemberRecordAwardEnd'][];
      issuedShares: string;
      remainingUnissuedShares: string;
      schedule: string;
      shares: string;
      terms: string;
      termsOn: string;
      token: string;
      unvestedRemainingShares: string;
      uuid: string;
      vestedShares: string;
      vestingReversals: ApiComponents['schemas']['MemberRecordAwardVestingReversal'][];
      vestings: ApiComponents['schemas']['MemberRecordVesting'][];
    };
    MemberRecordAwardEnd: {
      companyEventOn: string;
      createdAt: string;
      reason: string;
      unvestedShares: string;
      uuid: string;
      vestedShares: string;
    };
    MemberRecordAwardVestingReversal: {
      companyEventOn: string;
      createdAt: string;
      reason: string;
      reversedShares: string;
      uuid: string;
      vesting: string;
    };
    MemberRecordClass: {
      amountPaid: string | null;
      ceasedOn: string | null;
      enteredOn: string;
      name: string;
      shares: string;
      symbol: string;
      uuid: string;
    };
    MemberRecordCompany: {
      acn: string;
      name: string;
      uuid: string;
    };
    MemberRecordEntries: {
      entries: ApiComponents['schemas']['MemberRecordEntry'][];
    };
    MemberRecordEntry: {
      companyEventOn: string | null;
      correctedBy: string | null;
      corrects: string | null;
      createdAt: string;
      delta: string;
      effectiveOn: string;
      kind: string;
      sequence: number;
      uuid: string;
    };
    MemberRecordVesting: {
      shares: string;
      uuid: string;
      vestedOn: string;
    };
    Notification: {
      body: string;
      createdAt: string;
      data: unknown;
      isArchived?: boolean;
      isRead?: boolean;
      notificationType: ApiComponents['schemas']['NotificationTypeEnum'];
      readAt: string | null;
      title: string;
      updatedAt: string;
      uuid: string;
    };
    NotificationRequest: {
      isArchived?: boolean;
      isRead?: boolean;
    };
    NotificationTypeEnum: 'transaction' | 'general' | 'system';
    NullEnum: null;
    Operator: {
      abn: string;
      contactEmail: string;
      legalName: string;
      name: string;
      website: string;
    };
    OwnCompanyAppointment: {
      capabilities: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      company: string;
      companyName: string;
      companyStatus: string;
      companyStatusDisplay: string;
      createdAt: string;
      declarationText: string | null;
      declarationVersion: string | null;
      delegatableCapabilities: ApiComponents['schemas']['CompanyCapabilityEnum'][];
      expiresAt: string | null;
      isEffective: boolean;
      revocationBlockedReason: string | null;
      revokedAt: string | null;
      signupTerms: ApiComponents['schemas']['CompanySignupTermsReceipt'] | null;
      source: ApiComponents['schemas']['CompanyAppointmentSourceEnum'];
      status: ApiComponents['schemas']['CompanyAppointmentStatusEnum'];
      uuid: string;
    };
    OwnershipClass: {
      initialized: boolean;
      issuedSupply: string | null;
      name: string;
      recordedAt: string | null;
      sequence: number | null;
      symbol: string;
      tokenType: string;
      totalHolders: number | null;
      uuid: string;
    };
    OwnershipHolder: {
      balance: string;
      member: string;
      name: string | null;
      percentage: string;
    };
    PaginatedCompanyAuthorityRequestList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['CompanyAuthorityRequest'][];
    };
    PaginatedCompanyListList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['CompanyList'][];
    };
    PaginatedCompanyTeamInvitationList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['CompanyTeamInvitation'][];
    };
    PaginatedFinancialProfileList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['FinancialProfile'][];
    };
    PaginatedMemberAssociationList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['MemberAssociation'][];
    };
    PaginatedMemberInvitationList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['MemberInvitation'][];
    };
    PaginatedMemberRecordList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['MemberRecord'][];
    };
    PaginatedNotificationList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['Notification'][];
    };
    PaginatedOwnCompanyAppointmentList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['OwnCompanyAppointment'][];
    };
    PaginatedRegisterAllotmentList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['RegisterAllotment'][];
    };
    PaginatedRegisterAwardEndList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['RegisterAwardEnd'][];
    };
    PaginatedRegisterAwardList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['RegisterAward'][];
    };
    PaginatedRegisterAwardVestingList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['RegisterAwardVesting'][];
    };
    PaginatedRegisterAwardVestingReversalList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['RegisterAwardVestingReversal'][];
    };
    PaginatedRegisterGrantList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['RegisterGrant'][];
    };
    PaginatedRegisterImportList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['RegisterImport'][];
    };
    PaginatedRegisterMemberDocumentList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['RegisterMemberDocument'][];
    };
    PaginatedRegisterParticularsChangeList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['RegisterParticularsChange'][];
    };
    PaginatedRegisterTransferList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['RegisterTransfer'][];
    };
    PaginatedShareRegisterEntryList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['ShareRegisterEntry'][];
    };
    PaginatedShareTokenListList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['ShareTokenList'][];
    };
    PaginatedUserProfileList: {
      count: number;
      next?: string | null;
      previous?: string | null;
      results: ApiComponents['schemas']['UserProfile'][];
    };
    ParticipationEnum: 'not_recorded' | 'non_participating' | 'participating' | 'capped';
    PasswordResetCompleted: {
      message: string;
    };
    PasswordResetConfirmRequest: {
      newPassword: string;
      token: string;
      uid: string;
    };
    PasswordResetRequested: {
      message: string;
    };
    PasswordResetRequestRequest: {
      email: string;
    };
    PatchedCompanyUpdateRequest: {
      abn?: string;
      acn?: string;
      addressLine1?: string;
      addressLine2?: string;
      city?: string;
      companyType?: ApiComponents['schemas']['CompanyTypeEnum'];
      description?: string;
      industry?: string;
      name?: string;
      phone?: string;
      postcode?: string;
      shareOwnershipWithMembers?: boolean;
      state?: string;
      tradingName?: string;
    };
    PatchedNotificationRequest: {
      isArchived?: boolean;
      isRead?: boolean;
    };
    PatchedShareTokenEditRequest: {
      expectedUpdatedAt?: string;
      name?: string;
      symbol?: string;
      tokenType?: ApiComponents['schemas']['TokenTypeEnum'];
    };
    PatchedUserAccountRequest: {
      accountType?: ApiComponents['schemas']['AccountTypeEnum'];
      role?: ApiComponents['schemas']['RoleEnum'];
    };
    PatchedUserProfileRequest: {
      fullName?: string | null;
      isSignupCompleted?: boolean;
      residentialAddress?: string | null;
      termsAndConditions?: boolean;
      termsVersion?: ApiComponents['schemas']['ServiceTermsVersionEnum'];
    };
    RegisterAgreement: {
      agreedOn: string;
      evidence: string;
      evidenceFingerprint: string;
      evidenceSnapshot: unknown;
      recordedAt: string;
      recordedBy: number;
      reference: string;
      terms: string;
      uuid: string;
    };
    RegisterAllotment: {
      agreement: ApiComponents['schemas']['RegisterAgreement'];
      approvingDirector: string;
      authorityEvidence: string;
      authorityReference: string;
      company: string;
      companyEventOn: string | null;
      consideration: string;
      contribution: ApiComponents['schemas']['RegisterContribution'];
      createdAt: string;
      currency: string;
      decisions: ApiComponents['schemas']['RegisterAllotmentDecision'][];
      effectiveOn: string | null;
      evidenceFingerprint: string;
      evidenceSnapshot: unknown;
      member: string;
      name: string;
      newMember: boolean;
      preparedByName: string | null;
      preparingAppointment: string;
      providedBy: string;
      reason: string;
      registerEntry: string | null;
      rejectionReason: string;
      residentialAddress: string;
      reviewedAt: string | null;
      reviewedBy: number | null;
      shares: string;
      stage: string;
      status: ApiComponents['schemas']['RegisterCorrectionStatusEnum'];
      submittedBy: number;
      token: string;
      uuid: string;
    };
    RegisterAllotmentCreateRequest: {
      agreementEvidence: string;
      agreementOn: string;
      agreementReference: string;
      appointment: string;
      approvingDirector: string;
      authorityEvidence: string;
      authorityReference: string;
      companyEventOn: string;
      consideration: string;
      currency: ApiComponents['schemas']['CurrencyEnum'];
      member: string;
      name?: string;
      newMember: boolean;
      operationId: string;
      reason: string;
      receiptEvidence: string;
      receivedAmount: string;
      receivedOn: string;
      residentialAddress?: string;
      shares: string;
      terms: string;
      tokenId: string;
    };
    RegisterAllotmentDecideRequest: {
      applyAppointment?: string;
      appointment: string;
      completeIssue?: boolean;
      confirmation: boolean;
      idempotencyKey: string;
      kind: ApiComponents['schemas']['RegisterDecisionKindEnum'];
      previewDigest: string;
      reason?: string;
    };
    RegisterAllotmentDecision: {
      appointment: string;
      approvalAppointment: string | null;
      completeIssue: boolean;
      decidedAt: string;
      decidedBy: number;
      decidedByName: string;
      digest: string;
      idempotencyKey: string;
      kind: ApiComponents['schemas']['RegisterDecisionKindEnum'];
      reason: string;
      uuid: string;
    };
    RegisterAllotmentDecisionPreview: {
      afterIssuedSupply: string;
      afterShares: string;
      agreement: ApiComponents['schemas']['RegisterAgreement'];
      applyAppointment?: string | null;
      approvingDirector: string;
      authorisedSupply: string;
      authorityReference: string;
      canDecide: boolean;
      classCode: string;
      className: string;
      companyEventOn: string | null;
      completeIssue?: boolean;
      consideration: string;
      contribution: ApiComponents['schemas']['RegisterContribution'];
      currency: string;
      currentHolders: ApiComponents['schemas']['RegisterAllotmentHolder'][];
      currentShares: string;
      effectiveOn: string | null;
      issuedSupply: string;
      member: string;
      name: string;
      newMember: boolean;
      previewDigest: string;
      reason: string;
      registerSequence: number;
      residentialAddress: string;
      shares: string;
      unmetRequirements: string[];
    };
    RegisterAllotmentDecisionRequestRequest: {
      applyAppointment?: string;
      appointment: string;
      completeIssue?: boolean;
      kind: ApiComponents['schemas']['RegisterDecisionKindEnum'];
      reason?: string;
    };
    RegisterAllotmentHolder: {
      member: string;
      name: string | null;
      shares: string;
    };
    RegisterAward: {
      agreementEvidence: string;
      agreementFingerprint: string;
      agreementSnapshot: unknown;
      availableShares: string;
      company: string;
      createdAt: string;
      endedUnvestedShares: string;
      endedVestedShares: string;
      issuedShares: string;
      member: string;
      name: string;
      newMember: boolean;
      preparedByName: string;
      preparingAppointment: string;
      providedBy: string;
      recipientName: string;
      recipientResidentialAddress: string;
      remainingUnissuedShares: string;
      residentialAddress: string;
      schedule: string;
      shares: string;
      submittedBy: number;
      terms: string;
      termsOn: string;
      token: string;
      unvestedRemainingShares: string;
      uuid: string;
      vestedShares: string;
    };
    RegisterAwardCreateRequest: {
      agreementEvidence: string;
      appointment: string;
      member: string;
      name?: string;
      newMember: boolean;
      operationId: string;
      residentialAddress?: string;
      schedule: string;
      shares: string;
      terms: string;
      termsOn: string;
      tokenId: string;
    };
    RegisterAwardEnd: {
      award: string;
      company: string;
      companyEventOn: string;
      createdAt: string;
      evidence: string;
      evidenceFingerprint: string;
      evidenceSnapshot: unknown;
      preparedByName: string;
      preparingAppointment: string;
      providedBy: string;
      reason: string;
      submittedBy: number;
      unvestedShares: string;
      uuid: string;
      vestedShares: string;
    };
    RegisterAwardEndCreateRequest: {
      appointment: string;
      award: string;
      companyEventOn: string;
      evidence: string;
      operationId: string;
      reason: string;
      unvestedShares: string;
      vestedShares: string;
    };
    RegisterAwardRecipient: {
      member: string;
      name: string;
      residentialAddress: string;
    };
    RegisterAwardVesting: {
      award: string;
      company: string;
      createdAt: string;
      evidence: string;
      evidenceFingerprint: string;
      evidenceSnapshot: unknown;
      preparedByName: string;
      preparingAppointment: string;
      providedBy: string;
      shares: string;
      submittedBy: number;
      uuid: string;
      vestedOn: string;
    };
    RegisterAwardVestingCreateRequest: {
      appointment: string;
      award: string;
      evidence: string;
      operationId: string;
      shares: string;
      vestedOn: string;
    };
    RegisterAwardVestingReversal: {
      award: string;
      company: string;
      companyEventOn: string;
      createdAt: string;
      evidence: string;
      evidenceFingerprint: string;
      evidenceSnapshot: unknown;
      preparedByName: string;
      preparingAppointment: string;
      providedBy: string;
      reason: string;
      reversedShares: string;
      submittedBy: number;
      uuid: string;
      vesting: string;
    };
    RegisterAwardVestingReversalCreateRequest: {
      appointment: string;
      companyEventOn: string;
      evidence: string;
      operationId: string;
      reason: string;
      reversedShares: string;
      vesting: string;
    };
    RegisterCertificatePreview: {
      appointment: string;
      entry: string;
      pageCount: number;
      registerSequence: number;
      sequence: number;
      sourceDigest: string;
      token: string;
    };
    RegisterCertificateRequestRequest: {
      appointment: string;
      instruction?: string;
      sequence: number;
      sourceDigest: string;
    };
    RegisterContribution: {
      amount: string;
      companyRecorded: boolean;
      currency: string;
      evidence: string;
      evidenceFingerprint: string;
      evidenceSnapshot: unknown;
      receivedOn: string;
      recordedAt: string;
      recordedBy: number;
      uuid: string;
    };
    RegisterCorrectionStatusEnum: 'submitted' | 'applied' | 'rejected';
    RegisterDecisionKindEnum: 'approve' | 'apply' | 'reject';
    RegisterDeviceTokenRequest: {
      deviceType: ApiComponents['schemas']['DeviceTypeEnum'];
      pushToken: string;
    };
    RegisterEvidence: {
      appointment: string;
      company: string;
      createdAt: string;
      fileSize: number;
      idempotencyKey: string;
      kind: ApiComponents['schemas']['RegisterEvidenceKindEnum'];
      mimeType: string;
      originalFilename: string;
      providedBy: string;
      sha256: string;
      uuid: string;
    };
    RegisterEvidenceKindEnum: 'share_register' | 'asic_extract' | 'authority' | 'supporting' | 'class_rights';
    RegisterEvidenceUploadRequest: {
      appointment: string;
      companyId: string;
      file: Blob;
      idempotencyKey: string;
      kind: ApiComponents['schemas']['RegisterEvidenceKindEnum'];
    };
    RegisterGrant: {
      acceptanceEvidence: string | null;
      acceptanceFingerprint: string;
      acceptanceRequired: boolean;
      acceptanceSnapshot: unknown;
      approvingDirector: string;
      authorityEvidence: string;
      authorityReference: string;
      award: string | null;
      company: string;
      companyEventOn: string | null;
      createdAt: string;
      decisions: ApiComponents['schemas']['RegisterGrantDecision'][];
      effectiveOn: string | null;
      evidenceFingerprint: string;
      evidenceSnapshot: unknown;
      member: string;
      name: string;
      newMember: boolean;
      preparedByName: string | null;
      preparingAppointment: string;
      providedBy: string;
      reason: string;
      registerEntry: string | null;
      rejectionReason: string;
      residentialAddress: string;
      reviewedAt: string | null;
      reviewedBy: number | null;
      shares: string;
      stage: string;
      status: ApiComponents['schemas']['RegisterCorrectionStatusEnum'];
      submittedBy: number;
      terms: string;
      termsEvidence: string;
      termsFingerprint: string;
      termsOn: string;
      termsSnapshot: unknown;
      token: string;
      uuid: string;
    };
    RegisterGrantCreateRequest: {
      acceptanceEvidence?: string | null;
      acceptanceRequired: boolean;
      appointment: string;
      approvingDirector: string;
      authorityEvidence: string;
      authorityReference: string;
      award?: string | null;
      companyEventOn: string;
      member: string;
      name?: string;
      newMember: boolean;
      operationId: string;
      reason: string;
      residentialAddress?: string;
      shares: string;
      terms: string;
      termsEvidence: string;
      termsOn: string;
      tokenId: string;
    };
    RegisterGrantDecideRequest: {
      appointment: string;
      confirmation: boolean;
      idempotencyKey: string;
      kind: ApiComponents['schemas']['RegisterDecisionKindEnum'];
      previewDigest: string;
      reason?: string;
    };
    RegisterGrantDecision: {
      appointment: string;
      decidedAt: string;
      decidedBy: number;
      decidedByName: string;
      digest: string;
      idempotencyKey: string;
      kind: ApiComponents['schemas']['RegisterDecisionKindEnum'];
      reason: string;
      uuid: string;
    };
    RegisterGrantDecisionPreview: {
      acceptanceRequired: boolean;
      afterIssuedSupply: string;
      afterShares: string;
      approvingDirector: string;
      authorisedSupply: string;
      award?: string;
      awardAvailableShares?: string;
      awardIssuedShares?: string;
      awardPromisedShares?: string;
      awardVestedShares?: string;
      canDecide: boolean;
      companyEventOn: string | null;
      currentShares: string;
      effectiveOn: string | null;
      issuedSupply: string;
      member: string;
      name: string;
      newMember: boolean;
      previewDigest: string;
      registerSequence: number;
      residentialAddress: string;
      shares: string;
      terms: string;
      termsOn: string;
      unmetRequirements: string[];
    };
    RegisterGrantDecisionRequestRequest: {
      appointment: string;
      kind: ApiComponents['schemas']['RegisterDecisionKindEnum'];
      reason?: string;
    };
    RegisterImport: {
      approvingDirector: string;
      asAt: string;
      asicDocument: string | null;
      asicEvidence: string | null;
      asicFingerprint: string;
      asicIssuedTotal: string | null;
      asicMemberCount: number | null;
      asicSnapshot: unknown;
      authority: ApiComponents['schemas']['RegisterImportAuthorityEnum'];
      authorityReference: string;
      company: string;
      correctionAllowed: boolean;
      correctionOf: string | null;
      createdAt: string;
      decisions: ApiComponents['schemas']['RegisterImportDecision'][];
      evidenceFingerprint: string;
      evidenceSnapshot: unknown;
      formerMembers: unknown;
      members: unknown;
      preparedByName: string | null;
      preparingAppointment: string | null;
      providedBy: string;
      reason: string;
      registerEvidence: string | null;
      registerSequence: number | null;
      rejectionReason: string;
      reviewedAt: string | null;
      reviewedBy: number | null;
      sourceConfirmed: boolean;
      sourceDocument: string | null;
      sourceReference: string;
      stage: string;
      status: ApiComponents['schemas']['RegisterCorrectionStatusEnum'];
      submittedBy: number;
      token: string;
      uuid: string;
    };
    RegisterImportAuthorityEnum: 'director_resolution' | 'court_order' | 'company_records';
    RegisterImportCreateRequest: {
      appointment: string;
      asAt: string;
      asicEvidence?: string | null;
      asicIssuedTotal?: string | null;
      asicMemberCount?: number | null;
      correctionOf?: string | null;
      formerMembers: {
        [key: string]: unknown;
      }[];
      members: {
        [key: string]: unknown;
      }[];
      operationId: string;
      reason: string;
      registerEvidence?: string | null;
      sourceConfirmed: boolean;
      sourceReference: string;
      tokenId: string;
    };
    RegisterImportDecideRequest: {
      appointment: string;
      confirmation: boolean;
      idempotencyKey: string;
      kind: ApiComponents['schemas']['RegisterDecisionKindEnum'];
      previewDigest: string;
      reason?: string;
    };
    RegisterImportDecision: {
      appointment: string;
      decidedAt: string;
      decidedBy: number;
      decidedByName: string;
      digest: string;
      idempotencyKey: string;
      kind: ApiComponents['schemas']['RegisterDecisionKindEnum'];
      reason: string;
      uuid: string;
    };
    RegisterImportDecisionPreview: {
      canDecide: boolean;
      comparison: ApiComponents['schemas']['RegisterImportPreviewRow'][];
      correctionAllowed: boolean;
      correctionOf: string | null;
      importedMemberCount: number;
      importedTotal: string;
      opensRegister: boolean;
      previewDigest: string;
      registerSequence: number;
      sourceReference: string;
      statedMemberCount: number | null;
      statedTotal: string | null;
      unmetRequirements: string[];
    };
    RegisterImportDecisionRequestRequest: {
      appointment: string;
      kind: ApiComponents['schemas']['RegisterDecisionKindEnum'];
      reason?: string;
    };
    RegisterImportPreviewRow: {
      enteredOn: string | null;
      imported: string | null;
      importedEnteredOn: string | null;
      member: string;
      name: string | null;
      stored: string | null;
    };
    RegisterInspectionCopies: {
      copies: ApiComponents['schemas']['RegisterInspectionCopyRecord'][];
    };
    RegisterInspectionCopyRecord: {
      formerRows: number;
      instruction: string;
      late: boolean;
      memberRows: number;
      preparedAt: string;
      preparedByName: string;
      recipient: string;
      requestedOn: string;
      uuid: string;
    };
    RegisterInspectionPreview: {
      appointment: string;
      registerSequence: number;
      sourceDigest: string;
      token: string;
    };
    RegisterInspectionRequestRequest: {
      appointment: string;
      instruction: string;
      recipient: string;
      requestedOn: string;
      sourceDigest: string;
    };
    RegisterMemberDocument: {
      appointment: string;
      category: ApiComponents['schemas']['RegisterMemberDocumentCategoryEnum'];
      company: string;
      createdAt: string;
      evidence: string;
      idempotencyKey: string;
      member: string;
      snapshot: unknown;
      sourceImport: string | null;
      token: string;
      uuid: string;
    };
    RegisterMemberDocumentCategoryEnum:
      'share_certificate' | 'shareholder_agreement' | 'subscription_agreement' | 'other';
    RegisterMemberDocumentCreateRequest: {
      appointment: string;
      category: ApiComponents['schemas']['RegisterMemberDocumentCategoryEnum'];
      companyId: string;
      evidence: string;
      idempotencyKey: string;
      member: string;
      token: string;
    };
    RegisterMembers: {
      awardRecipients: ApiComponents['schemas']['RegisterAwardRecipient'][];
      members: ApiComponents['schemas']['RegisterMemberSelection'][];
    };
    RegisterMemberSelection: {
      currentShares: string;
      deletable?: boolean;
      enteredOn: string | null;
      followsProfile?: boolean;
      hasAwards?: boolean;
      lastCeasedOn: string | null;
      member: string;
      name: string | null;
      onRegister?: boolean;
      particularsRetained: boolean;
      residentialAddress: string | null;
    };
    RegisterParticularsChange: {
      asAt: string;
      company: string;
      createdAt: string;
      decisions: ApiComponents['schemas']['RegisterParticularsChangeDecision'][];
      evidenceFingerprint: string;
      evidenceSnapshot: unknown;
      member: string;
      name: string;
      preparedByName: string | null;
      preparingAppointment: string | null;
      previousParticulars: ApiComponents['schemas']['RegisterParticularsHeld'] | null;
      providedBy: string;
      reason: string;
      rejectionReason: string;
      residentialAddress: string;
      reviewedAt: string | null;
      reviewedBy: number | null;
      stage: string;
      status: ApiComponents['schemas']['RegisterCorrectionStatusEnum'];
      submittedBy: number | null;
      supportingEvidence: string | null;
      uuid: string;
    };
    RegisterParticularsChangeCreateRequest: {
      appointment: string;
      expected: ApiComponents['schemas']['RegisterParticularsExpectedRequest'];
      member: string;
      name: string;
      operationId: string;
      reason?: string;
      residentialAddress: string;
    };
    RegisterParticularsChangeDecision: {
      appointment: string;
      decidedAt: string;
      decidedBy: number;
      decidedByName: string;
      digest: string;
      idempotencyKey: string;
      kind: ApiComponents['schemas']['RegisterDecisionKindEnum'];
      reason: string;
      uuid: string;
    };
    RegisterParticularsExpectedRequest: {
      name: string;
      residentialAddress: string;
    };
    RegisterParticularsHeld: {
      asAt: string;
      name: string;
      residentialAddress: string;
    };
    RegisterPeople: {
      company: string;
      members: ApiComponents['schemas']['RegisterMemberSelection'][];
    };
    RegisterPersonCreateRequest: {
      appointment: string;
      company: string;
      member: string;
      name: string;
      operationId: string;
      residentialAddress: string;
    };
    RegisterPersonRegistration: {
      company: string;
      createdAt: string;
      member: string;
      name: string;
      preparingAppointment: string;
      residentialAddress: string;
      submittedBy: number;
      uuid: string;
    };
    RegisterTransfer: {
      approvingDirector: string;
      authority: string;
      authorityEvidence: string;
      authorityReference: string;
      company: string;
      companyEventOn: string | null;
      createdAt: string;
      decisions: ApiComponents['schemas']['RegisterTransferDecision'][];
      effectiveOn: string | null;
      evidenceFingerprint: string;
      evidenceSnapshot: unknown;
      fromMember: string;
      fromName: string;
      fromParticulars: unknown;
      fromResidentialAddress: string;
      instrumentEvidence: string;
      instrumentFingerprint: string;
      instrumentSnapshot: unknown;
      lodgedOn: string;
      name: string;
      newMember: boolean;
      newParticulars: boolean;
      preparedByName: string | null;
      preparingAppointment: string;
      providedBy: string;
      reason: string;
      registerEntry: string | null;
      rejectionReason: string;
      residentialAddress: string;
      reviewedAt: string | null;
      reviewedBy: number | null;
      shares: string;
      signedOn: string;
      stage: string;
      status: ApiComponents['schemas']['RegisterCorrectionStatusEnum'];
      submittedBy: number;
      terms: string;
      token: string;
      toMember: string;
      toParticulars: unknown;
      uuid: string;
    };
    RegisterTransferCreateAuthorityEnum: 'director_resolution';
    RegisterTransferCreateRequest: {
      appointment: string;
      approvingDirector: string;
      authority?: ApiComponents['schemas']['RegisterTransferCreateAuthorityEnum'];
      authorityEvidence: string;
      authorityReference: string;
      companyEventOn: string;
      fromMember: string;
      instrumentEvidence: string;
      lodgedOn: string;
      name?: string;
      newMember: boolean;
      operationId: string;
      reason: string;
      residentialAddress?: string;
      shares: string;
      signedOn: string;
      terms: string;
      tokenId: string;
      toMember: string;
    };
    RegisterTransferDecideRequest: {
      applyAppointment?: string;
      appointment: string;
      completeTransfer?: boolean;
      confirmation: boolean;
      idempotencyKey: string;
      kind: ApiComponents['schemas']['RegisterDecisionKindEnum'];
      previewDigest: string;
      reason?: string;
    };
    RegisterTransferDecision: {
      appointment: string;
      approvalAppointment: string | null;
      completeTransfer: boolean;
      decidedAt: string;
      decidedBy: number;
      decidedByName: string;
      digest: string;
      idempotencyKey: string;
      kind: ApiComponents['schemas']['RegisterDecisionKindEnum'];
      reason: string;
      uuid: string;
    };
    RegisterTransferDecisionPreview: {
      afterIssuedSupply: string;
      applyAppointment?: string | null;
      approvingDirector: string;
      authorisedSupply: string;
      authority: string;
      authorityEvidence: string;
      authorityReference: string;
      canDecide: boolean;
      company: string;
      companyEventOn: string | null;
      completeTransfer?: boolean;
      effectiveOn: string | null;
      evidenceFingerprint: string;
      fromAfterShares: string;
      fromCurrentShares: string;
      fromMember: string;
      fromName: string;
      fromResidentialAddress: string;
      instrumentEvidence: string;
      instrumentFingerprint: string;
      issuedSupply: string;
      lodgedOn: string;
      name: string;
      newMember: boolean;
      newParticulars: boolean;
      previewDigest: string;
      reason: string;
      registerSequence: number;
      residentialAddress: string;
      shares: string;
      signedOn: string;
      terms: string;
      toAfterShares: string;
      toCurrentShares: string;
      token: string;
      toMember: string;
      unmetRequirements: string[];
    };
    RegisterTransferDecisionRequestRequest: {
      applyAppointment?: string;
      appointment: string;
      completeTransfer?: boolean;
      kind: ApiComponents['schemas']['RegisterDecisionKindEnum'];
      reason?: string;
    };
    ResendVerificationRequest: {
      email?: string;
    };
    RoleEnum: 'investor' | 'company' | 'both';
    ServiceTermsVersionEnum: '2026-11-22';
    ShareRegister: {
      formerMembers: ApiComponents['schemas']['FormerMember'][];
      formerMembersAsAt: string | null;
      holders: ApiComponents['schemas']['ShareRegisterHolder'][];
      initialized: boolean;
      issuedSupply: string | null;
      token: ApiComponents['schemas']['ShareRegisterToken'];
      totalHolders: number;
    };
    ShareRegisterEntry: {
      changes: ApiComponents['schemas']['ShareRegisterEntryChange'][];
      companyEventOn: string | null;
      correctedBy: string | null;
      corrects: string | null;
      deletable: boolean;
      effectiveOn: string;
      kind: ApiComponents['schemas']['ShareRegisterEntryKindEnum'];
      recordedAt: string;
      sequence: number;
      uuid: string;
    };
    ShareRegisterEntryChange: {
      member: string;
      name: string | null;
      shares: string;
    };
    ShareRegisterEntryKindEnum: 'opening' | 'issue' | 'transfer' | 'cessation' | 'correction' | 'mirror_correction';
    ShareRegisterHolder: {
      balance: string;
      enteredOn: string;
      holderType: ApiComponents['schemas']['HolderTypeEnum'];
      identitySource: string;
      member: string;
      name: string | null;
      percentage: number;
      shareClass: string;
      source: string;
    };
    ShareRegisterToken: {
      name: string;
      symbol: string;
      totalSupply: string;
      uuid: string;
    };
    ShareTokenCreateRequest: {
      company?: string;
      decimals?: number;
      isDivisible?: boolean;
      isTransferable?: boolean;
      name: string;
      symbol: string;
      tokenType?: ApiComponents['schemas']['TokenTypeEnum'];
      totalSupply: string;
    };
    ShareTokenDetail: {
      canDelete: boolean;
      canEditDetails: boolean;
      company: string;
      companyName: string;
      companyUuid: string;
      createdAt: string;
      decimals: number;
      deletionBlockedReason: string | null;
      editBlockedReason: string | null;
      isDivisible: boolean;
      isOwner: boolean;
      isTransferable: boolean;
      name: string;
      symbol: string;
      tokenType: ApiComponents['schemas']['TokenTypeEnum'];
      tokenTypeDisplay: string;
      totalSupply: string;
      updatedAt: string;
      uuid: string;
    };
    ShareTokenList: {
      canDelete: boolean;
      company: string;
      companyName: string;
      companyUuid: string;
      createdAt: string;
      decimals: number;
      deletionBlockedReason: string | null;
      isDivisible: boolean;
      isTransferable: boolean;
      name: string;
      symbol: string;
      tokenType: ApiComponents['schemas']['TokenTypeEnum'];
      tokenTypeDisplay: string;
      totalSupply: string;
      updatedAt: string;
      uuid: string;
    };
    SignupRestartRequest: {
      currentPassword: string;
      email: string;
    };
    TermsAcceptance: {
      acceptedAt: string;
      statement: string;
      version: string;
    };
    TokenTypeEnum: 'ordinary' | 'preference' | 'redeemable';
    TriggerEnum: 'company' | 'holder' | 'event' | 'custom';
    UnreadCountResponse: {
      unreadCount: number;
    };
    UnregisterDeviceTokenRequest: {
      pushToken: string;
    };
    UserAccount: {
      accountNumber: string;
      accountType?: ApiComponents['schemas']['AccountTypeEnum'];
      activationDate: string | null;
      role?: ApiComponents['schemas']['RoleEnum'];
      uuid: string;
    };
    UserPreferences: {
      userAccount: ApiComponents['schemas']['AccountSummary'] | null;
      userProfile: string;
      uuid: string;
    };
    UserProfile: {
      dateJoined: string;
      email: string;
      fullName?: string | null;
      isActive: boolean;
      isSignupCompleted?: boolean;
      isStaff: boolean;
      lastLogin: string | null;
      residentialAddress?: string | null;
      termsAcceptance: ApiComponents['schemas']['TermsAcceptance'] | null;
      termsAndConditions?: boolean;
      uuid: string;
    };
    UserProfileRequest: {
      fullName?: string | null;
      isSignupCompleted?: boolean;
      residentialAddress?: string | null;
      termsAndConditions?: boolean;
      termsVersion?: ApiComponents['schemas']['ServiceTermsVersionEnum'];
    };
    UserSigninRequest: {
      email: string;
      password: string;
    };
    UserSignupRequest: {
      email: string;
      password: string;
      passwordConfirm: string;
    };
    VerificationStatusEnum: 'unavailable' | 'self_declared';
  };
  responses: never;
  parameters: never;
  requestBodies: never;
  headers: never;
  pathItems: never;
}
export type ApiDefs = Record<string, never>;
export interface ApiOperations {
  api_auth_verify_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['AuthSessionValidity'];
        };
      };
    };
  };
  api_change_password_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['ChangePasswordRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['ChangePasswordRequest'];
        'multipart/form-data': ApiComponents['schemas']['ChangePasswordRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['AuthPasswordChanged'];
        };
      };
    };
  };
  api_device_tokens_register_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterDeviceTokenRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterDeviceTokenRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterDeviceTokenRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['DeviceToken'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['DeviceToken'];
        };
      };
    };
  };
  api_device_tokens_unregister_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['UnregisterDeviceTokenRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['UnregisterDeviceTokenRequest'];
        'multipart/form-data': ApiComponents['schemas']['UnregisterDeviceTokenRequest'];
      };
    };
    responses: {
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      404: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['DeviceTokenNotFound'];
        };
      };
    };
  };
  api_email_verification_create: {
    parameters: {
      query?: never;
      header?: {
        'X-Auth-Transport'?: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['EmailVerificationRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['EmailVerificationRequest'];
        'multipart/form-data': ApiComponents['schemas']['EmailVerificationRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['AuthEmailVerified'];
        };
      };
    };
  };
  api_financial_profiles_list: {
    parameters: {
      query?: {
        ordering?: string;
        page?: number;
        page_size?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedFinancialProfileList'];
        };
      };
    };
  };
  api_notifications_list: {
    parameters: {
      query?: {
        is_archived?: boolean;
        is_read?: boolean;
        notification_type?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedNotificationList'];
        };
      };
    };
  };
  api_notifications_partial_update: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: {
      content: {
        'application/json': ApiComponents['schemas']['PatchedNotificationRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['PatchedNotificationRequest'];
        'multipart/form-data': ApiComponents['schemas']['PatchedNotificationRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['Notification'];
        };
      };
    };
  };
  api_notifications_mark_all_read_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: {
      content: {
        'application/json': ApiComponents['schemas']['NotificationRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['NotificationRequest'];
        'multipart/form-data': ApiComponents['schemas']['NotificationRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['MarkAllReadResponse'];
        };
      };
    };
  };
  api_notifications_unread_count_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['UnreadCountResponse'];
        };
      };
    };
  };
  api_operator_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['Operator'];
        };
      };
    };
  };
  api_password_reset_confirm_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['PasswordResetConfirmRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['PasswordResetConfirmRequest'];
        'multipart/form-data': ApiComponents['schemas']['PasswordResetConfirmRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PasswordResetCompleted'];
        };
      };
    };
  };
  api_password_reset_request_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['PasswordResetRequestRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['PasswordResetRequestRequest'];
        'multipart/form-data': ApiComponents['schemas']['PasswordResetRequestRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PasswordResetRequested'];
        };
      };
    };
  };
  api_resend_verification_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: {
      content: {
        'application/json': ApiComponents['schemas']['ResendVerificationRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['ResendVerificationRequest'];
        'multipart/form-data': ApiComponents['schemas']['ResendVerificationRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['AuthVerificationResent'];
        };
      };
    };
  };
  api_restart_signup_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['SignupRestartRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['SignupRestartRequest'];
        'multipart/form-data': ApiComponents['schemas']['SignupRestartRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['AuthIdentity'];
        };
      };
    };
  };
  api_signin_create: {
    parameters: {
      query?: never;
      header?: {
        'X-Auth-Transport'?: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['UserSigninRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['UserSigninRequest'];
        'multipart/form-data': ApiComponents['schemas']['UserSigninRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['AuthSession'];
        };
      };
    };
  };
  api_signout_all_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['AuthSignedOutEverywhere'];
        };
      };
    };
  };
  api_signout_create: {
    parameters: {
      query?: never;
      header?: {
        'X-Auth-Transport'?: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody?: {
      content: {
        'application/json': ApiComponents['schemas']['AuthSignoutRequestRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['AuthSignoutRequestRequest'];
        'multipart/form-data': ApiComponents['schemas']['AuthSignoutRequestRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['AuthSignedOut'];
        };
      };
    };
  };
  api_signup_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['UserSignupRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['UserSignupRequest'];
        'multipart/form-data': ApiComponents['schemas']['UserSignupRequest'];
      };
    };
    responses: {
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['AuthIdentity'];
        };
      };
    };
  };
  api_token_refresh_create: {
    parameters: {
      query?: never;
      header?: {
        'X-Auth-Transport'?: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody?: {
      content: {
        'application/json': ApiComponents['schemas']['AuthRefreshRequestRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['AuthRefreshRequestRequest'];
        'multipart/form-data': ApiComponents['schemas']['AuthRefreshRequestRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['AuthRefreshResponse'];
        };
      };
      400: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['AuthRefreshError'];
        };
      };
      401: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['AuthRefreshError'];
        };
      };
    };
  };
  api_user_accounts_list: {
    parameters: {
      query?: {
        ordering?: string;
        page?: number;
        page_size?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['UserAccount'];
        };
      };
    };
  };
  api_user_accounts_partial_update: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: {
      content: {
        'application/json': ApiComponents['schemas']['PatchedUserAccountRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['PatchedUserAccountRequest'];
        'multipart/form-data': ApiComponents['schemas']['PatchedUserAccountRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['UserAccount'];
        };
      };
    };
  };
  api_user_preferences_list: {
    parameters: {
      query?: {
        ordering?: string;
        page?: number;
        page_size?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['UserPreferences'];
        };
      };
    };
  };
  api_user_profiles_list: {
    parameters: {
      query?: {
        ordering?: string;
        page?: number;
        page_size?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedUserProfileList'];
        };
      };
    };
  };
  api_user_profiles_partial_update: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: {
      content: {
        'application/json': ApiComponents['schemas']['PatchedUserProfileRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['PatchedUserProfileRequest'];
        'multipart/form-data': ApiComponents['schemas']['PatchedUserProfileRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['UserProfile'];
        };
      };
    };
  };
  api_user_profiles_delete_account_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: {
      content: {
        'application/json': ApiComponents['schemas']['UserProfileRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['UserProfileRequest'];
        'multipart/form-data': ApiComponents['schemas']['UserProfileRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['DeletedAccountResponse'];
        };
      };
    };
  };
  api_user_profiles_export_data_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['AccountExportData'];
        };
      };
    };
  };
  api_v1_companies_list: {
    parameters: {
      query?: {
        acn?: string;
        active_only?: boolean;
        company_type?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
        search?: string;
        status?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedCompanyListList'];
        };
      };
    };
  };
  api_v1_companies_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['CompanyRegistrationRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['CompanyRegistrationRequest'];
        'multipart/form-data': ApiComponents['schemas']['CompanyRegistrationRequest'];
      };
    };
    responses: {
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['CompanyRegistered'];
        };
      };
    };
  };
  api_v1_companies_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['CompanyDetail'];
        };
      };
    };
  };
  api_v1_companies_destroy: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  api_v1_companies_partial_update: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: {
      content: {
        'application/json': ApiComponents['schemas']['PatchedCompanyUpdateRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['PatchedCompanyUpdateRequest'];
        'multipart/form-data': ApiComponents['schemas']['PatchedCompanyUpdateRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['CompanyDetail'];
        };
      };
    };
  };
  api_v1_companies_pack_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['CompanyPackRequestRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['CompanyPackRequestRequest'];
        'multipart/form-data': ApiComponents['schemas']['CompanyPackRequestRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/zip': Blob;
        };
      };
    };
  };
  api_v1_companies_packs_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['CompanyPacks'];
        };
      };
    };
  };
  api_v1_company_authority_appointments_list: {
    parameters: {
      query?: {
        ordering?: string;
        page?: number;
        page_size?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedOwnCompanyAppointmentList'];
        };
      };
    };
  };
  api_v1_company_authority_appointments_revoke_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['OwnCompanyAppointment'];
        };
      };
    };
  };
  api_v1_company_authority_appointments_signup_terms_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['CompanyAuthorityRequestAdmissionRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['CompanyAuthorityRequestAdmissionRequest'];
        'multipart/form-data': ApiComponents['schemas']['CompanyAuthorityRequestAdmissionRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['OwnCompanyAppointment'];
        };
      };
    };
  };
  api_v1_company_authority_appointments_team_list: {
    parameters: {
      query: {
        company: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['CompanyTeamAppointment'][];
        };
      };
    };
  };
  api_v1_company_authority_invitations_list: {
    parameters: {
      query?: {
        ordering?: string;
        page?: number;
        page_size?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedCompanyTeamInvitationList'];
        };
      };
    };
  };
  api_v1_company_authority_invitations_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['CompanyTeamInvitationCreateRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['CompanyTeamInvitationCreateRequest'];
        'multipart/form-data': ApiComponents['schemas']['CompanyTeamInvitationCreateRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['CompanyTeamInvitationIssued'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['CompanyTeamInvitationIssued'];
        };
      };
    };
  };
  api_v1_company_authority_invitations_destroy: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  api_v1_company_authority_invitations_accept_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['CompanyTeamInvitationAcceptRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['CompanyTeamInvitationAcceptRequest'];
        'multipart/form-data': ApiComponents['schemas']['CompanyTeamInvitationAcceptRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['OwnCompanyAppointment'];
        };
      };
    };
  };
  api_v1_company_authority_requests_list: {
    parameters: {
      query?: {
        company?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedCompanyAuthorityRequestList'];
        };
      };
    };
  };
  api_v1_company_authority_requests_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['CompanyAuthorityRequestUploadRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['CompanyAuthorityRequestUploadRequest'];
        'multipart/form-data': ApiComponents['schemas']['CompanyAuthorityRequestUploadRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['CompanyAuthorityRequest'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['CompanyAuthorityRequest'];
        };
      };
    };
  };
  api_v1_company_authority_requests_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['CompanyAuthorityRequest'];
        };
      };
    };
  };
  api_v1_company_authority_requests_admit_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['CompanyAuthorityRequestAdmissionRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['CompanyAuthorityRequestAdmissionRequest'];
        'multipart/form-data': ApiComponents['schemas']['CompanyAuthorityRequestAdmissionRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['CompanyAuthorityRequest'];
        };
      };
    };
  };
  api_v1_company_authority_requests_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_company_authority_requests_revoke_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['CompanyAuthorityRequest'];
        };
      };
    };
  };
  api_v1_company_authority_requests_withdraw_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['CompanyAuthorityRequest'];
        };
      };
    };
  };
  api_v1_tokens_list: {
    parameters: {
      query?: {
        company_uuid?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
        search?: string;
        token_type?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedShareTokenListList'];
        };
      };
    };
  };
  api_v1_tokens_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['ShareTokenCreateRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['ShareTokenCreateRequest'];
        'multipart/form-data': ApiComponents['schemas']['ShareTokenCreateRequest'];
      };
    };
    responses: {
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['ShareTokenDetail'];
        };
      };
    };
  };
  api_v1_tokens_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['ShareTokenDetail'];
        };
      };
    };
  };
  api_v1_tokens_destroy: {
    parameters: {
      query: {
        expected_updated_at: string;
      };
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  api_v1_tokens_partial_update: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: {
      content: {
        'application/json': ApiComponents['schemas']['PatchedShareTokenEditRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['PatchedShareTokenEditRequest'];
        'multipart/form-data': ApiComponents['schemas']['PatchedShareTokenEditRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['ShareTokenDetail'];
        };
      };
    };
  };
  api_v1_tokens_class_rights_file_retrieve: {
    parameters: {
      query: {
        evidence: string;
        revision: string;
      };
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_class_rights_retrieve: {
    parameters: {
      query?: {
        idempotency_key?: string;
        page?: number;
        page_size?: number;
      };
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['ClassRightsPage'];
        };
      };
    };
  };
  api_v1_tokens_class_rights_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['ClassRightsWriteRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['ClassRightsWriteRequest'];
        'multipart/form-data': ApiComponents['schemas']['ClassRightsWriteRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['ClassRightsRevision'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['ClassRightsRevision'];
        };
      };
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            [key: string]: unknown;
          };
        };
      };
    };
  };
  api_v1_tokens_holders_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['ShareRegister'];
        };
      };
    };
  };
  api_v1_tokens_ownership_holders_list: {
    parameters: {
      query: {
        page?: number;
        page_size?: number;
        sequence: number;
      };
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['ClassOwnershipHolders'];
        };
      };
    };
  };
  api_v1_tokens_register_certificate_retrieve: {
    parameters: {
      query: {
        sequence: number;
      };
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterCertificatePreview'];
        };
      };
    };
  };
  api_v1_tokens_register_certificate_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterCertificateRequestRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterCertificateRequestRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterCertificateRequestRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/pdf': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_entries_list: {
    parameters: {
      query?: {
        certificate_status?: 'all' | 'can_prepare' | 'reversed';
        entry?: string[];
        member?: string;
        page?: number;
        page_size?: number;
        search?: string;
      };
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedShareRegisterEntryList'];
        };
      };
    };
  };
  api_v1_tokens_register_entries_destroy: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        entry: string;
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  api_v1_tokens_register_inspection_copies_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterInspectionCopies'];
        };
      };
    };
  };
  api_v1_tokens_register_inspection_copy_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterInspectionPreview'];
        };
      };
    };
  };
  api_v1_tokens_register_inspection_copy_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterInspectionRequestRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterInspectionRequestRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterInspectionRequestRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'text/csv': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_members_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterMembers'];
        };
      };
    };
  };
  api_v1_tokens_member_associations_list: {
    parameters: {
      query?: {
        company?: string;
        member?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedMemberAssociationList'];
        };
      };
    };
  };
  api_v1_tokens_member_associations_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['MemberAssociation'];
        };
      };
    };
  };
  api_v1_tokens_member_associations_revoke_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['MemberAssociationRevokeRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['MemberAssociationRevokeRequest'];
        'multipart/form-data': ApiComponents['schemas']['MemberAssociationRevokeRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['MemberAssociation'];
        };
      };
    };
  };
  api_v1_tokens_member_invitations_list: {
    parameters: {
      query?: {
        company?: string;
        member?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedMemberInvitationList'];
        };
      };
    };
  };
  api_v1_tokens_member_invitations_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['MemberInvitationCreateRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['MemberInvitationCreateRequest'];
        'multipart/form-data': ApiComponents['schemas']['MemberInvitationCreateRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['MemberInvitationIssued'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['MemberInvitationIssued'];
        };
      };
    };
  };
  api_v1_tokens_member_invitations_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['MemberInvitation'];
        };
      };
    };
  };
  api_v1_tokens_member_invitations_destroy: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  api_v1_tokens_member_invitations_accept_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['MemberInvitationAcceptRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['MemberInvitationAcceptRequest'];
        'multipart/form-data': ApiComponents['schemas']['MemberInvitationAcceptRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['MemberAssociation'];
        };
      };
    };
  };
  api_v1_tokens_member_invitations_preview_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['MemberInvitationPreviewRequestRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['MemberInvitationPreviewRequestRequest'];
        'multipart/form-data': ApiComponents['schemas']['MemberInvitationPreviewRequestRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['MemberInvitationPreview'];
        };
      };
    };
  };
  api_v1_tokens_member_invitations_send_email_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['MemberInvitationCreateRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['MemberInvitationCreateRequest'];
        'multipart/form-data': ApiComponents['schemas']['MemberInvitationCreateRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['MemberInvitationEmail'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['MemberInvitationEmail'];
        };
      };
    };
  };
  api_v1_tokens_member_records_list: {
    parameters: {
      query?: {
        ordering?: string;
        page?: number;
        page_size?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedMemberRecordList'];
        };
      };
    };
  };
  api_v1_tokens_member_records_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['MemberRecord'];
        };
      };
    };
  };
  api_v1_tokens_member_records_entries_retrieve: {
    parameters: {
      query: {
        token: string;
      };
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['MemberRecordEntries'];
        };
      };
    };
  };
  api_v1_tokens_ownership_retrieve: {
    parameters: {
      query: {
        company: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['CompanyOwnershipSummary'];
        };
      };
    };
  };
  api_v1_tokens_register_allotments_list: {
    parameters: {
      query?: {
        company?: string;
        member?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
        status?: 'applied' | 'rejected' | 'submitted';
        token?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedRegisterAllotmentList'];
        };
      };
    };
  };
  api_v1_tokens_register_allotments_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterAllotmentCreateRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterAllotmentCreateRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterAllotmentCreateRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAllotment'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAllotment'];
        };
      };
    };
  };
  api_v1_tokens_register_allotments_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAllotment'];
        };
      };
    };
  };
  api_v1_tokens_register_allotments_destroy: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  api_v1_tokens_register_allotments_agreement_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_allotments_decide_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterAllotmentDecideRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterAllotmentDecideRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterAllotmentDecideRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAllotment'];
        };
      };
    };
  };
  api_v1_tokens_register_allotments_decision_preview_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterAllotmentDecisionRequestRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterAllotmentDecisionRequestRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterAllotmentDecisionRequestRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAllotmentDecisionPreview'];
        };
      };
    };
  };
  api_v1_tokens_register_allotments_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_allotments_receipt_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_award_ends_list: {
    parameters: {
      query?: {
        award?: string;
        company?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedRegisterAwardEndList'];
        };
      };
    };
  };
  api_v1_tokens_register_award_ends_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterAwardEndCreateRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterAwardEndCreateRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterAwardEndCreateRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAwardEnd'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAwardEnd'];
        };
      };
    };
  };
  api_v1_tokens_register_award_ends_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAwardEnd'];
        };
      };
    };
  };
  api_v1_tokens_register_award_ends_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_award_vesting_reversals_list: {
    parameters: {
      query?: {
        award?: string;
        company?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedRegisterAwardVestingReversalList'];
        };
      };
    };
  };
  api_v1_tokens_register_award_vesting_reversals_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterAwardVestingReversalCreateRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterAwardVestingReversalCreateRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterAwardVestingReversalCreateRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAwardVestingReversal'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAwardVestingReversal'];
        };
      };
    };
  };
  api_v1_tokens_register_award_vesting_reversals_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAwardVestingReversal'];
        };
      };
    };
  };
  api_v1_tokens_register_award_vesting_reversals_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_award_vestings_list: {
    parameters: {
      query?: {
        award?: string;
        company?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedRegisterAwardVestingList'];
        };
      };
    };
  };
  api_v1_tokens_register_award_vestings_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterAwardVestingCreateRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterAwardVestingCreateRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterAwardVestingCreateRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAwardVesting'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAwardVesting'];
        };
      };
    };
  };
  api_v1_tokens_register_award_vestings_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAwardVesting'];
        };
      };
    };
  };
  api_v1_tokens_register_award_vestings_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_awards_list: {
    parameters: {
      query?: {
        company?: string;
        member?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
        token?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedRegisterAwardList'];
        };
      };
    };
  };
  api_v1_tokens_register_awards_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterAwardCreateRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterAwardCreateRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterAwardCreateRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAward'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAward'];
        };
      };
    };
  };
  api_v1_tokens_register_awards_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterAward'];
        };
      };
    };
  };
  api_v1_tokens_register_awards_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_evidence_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'multipart/form-data': ApiComponents['schemas']['RegisterEvidenceUploadRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterEvidence'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterEvidence'];
        };
      };
    };
  };
  api_v1_tokens_register_grants_list: {
    parameters: {
      query?: {
        company?: string;
        member?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
        status?: 'applied' | 'rejected' | 'submitted';
        token?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedRegisterGrantList'];
        };
      };
    };
  };
  api_v1_tokens_register_grants_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterGrantCreateRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterGrantCreateRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterGrantCreateRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterGrant'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterGrant'];
        };
      };
    };
  };
  api_v1_tokens_register_grants_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterGrant'];
        };
      };
    };
  };
  api_v1_tokens_register_grants_destroy: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  api_v1_tokens_register_grants_acceptance_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_grants_decide_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterGrantDecideRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterGrantDecideRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterGrantDecideRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterGrant'];
        };
      };
    };
  };
  api_v1_tokens_register_grants_decision_preview_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterGrantDecisionRequestRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterGrantDecisionRequestRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterGrantDecisionRequestRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterGrantDecisionPreview'];
        };
      };
    };
  };
  api_v1_tokens_register_grants_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_grants_terms_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_imports_list: {
    parameters: {
      query?: {
        company?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
        status?: 'applied' | 'rejected' | 'submitted';
        token?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedRegisterImportList'];
        };
      };
    };
  };
  api_v1_tokens_register_imports_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterImportCreateRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterImportCreateRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterImportCreateRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterImport'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterImport'];
        };
      };
    };
  };
  api_v1_tokens_register_imports_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterImport'];
        };
      };
    };
  };
  api_v1_tokens_register_imports_destroy: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  api_v1_tokens_register_imports_asic_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_imports_decide_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterImportDecideRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterImportDecideRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterImportDecideRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterImport'];
        };
      };
    };
  };
  api_v1_tokens_register_imports_decision_preview_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterImportDecisionRequestRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterImportDecisionRequestRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterImportDecisionRequestRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterImportDecisionPreview'];
        };
      };
    };
  };
  api_v1_tokens_register_imports_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_member_documents_list: {
    parameters: {
      query?: {
        company?: string;
        idempotency_key?: string;
        member?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
        token?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedRegisterMemberDocumentList'];
        };
      };
    };
  };
  api_v1_tokens_register_member_documents_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterMemberDocumentCreateRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterMemberDocumentCreateRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterMemberDocumentCreateRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterMemberDocument'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterMemberDocument'];
        };
      };
    };
  };
  api_v1_tokens_register_member_documents_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterMemberDocument'];
        };
      };
    };
  };
  api_v1_tokens_register_member_documents_destroy: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  api_v1_tokens_register_member_documents_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_particulars_changes_list: {
    parameters: {
      query?: {
        company?: string;
        member?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
        status?: 'applied' | 'rejected' | 'submitted';
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedRegisterParticularsChangeList'];
        };
      };
    };
  };
  api_v1_tokens_register_particulars_changes_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterParticularsChangeCreateRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterParticularsChangeCreateRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterParticularsChangeCreateRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterParticularsChange'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterParticularsChange'];
        };
      };
    };
  };
  api_v1_tokens_register_particulars_changes_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterParticularsChange'];
        };
      };
    };
  };
  api_v1_tokens_register_particulars_changes_destroy: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  api_v1_tokens_register_particulars_changes_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_people_list: {
    parameters: {
      query: {
        company: string;
        ordering?: string;
        page?: number;
        page_size?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterPeople'];
        };
      };
    };
  };
  api_v1_tokens_register_people_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterPersonCreateRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterPersonCreateRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterPersonCreateRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterPersonRegistration'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterPersonRegistration'];
        };
      };
    };
  };
  api_v1_tokens_register_people_destroy: {
    parameters: {
      query: {
        company: string;
      };
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  api_v1_tokens_register_transfers_list: {
    parameters: {
      query?: {
        company?: string;
        from_member?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
        status?: 'applied' | 'rejected' | 'submitted';
        to_member?: string;
        token?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedRegisterTransferList'];
        };
      };
    };
  };
  api_v1_tokens_register_transfers_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterTransferCreateRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterTransferCreateRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterTransferCreateRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterTransfer'];
        };
      };
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterTransfer'];
        };
      };
    };
  };
  api_v1_tokens_register_transfers_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterTransfer'];
        };
      };
    };
  };
  api_v1_tokens_register_transfers_destroy: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  api_v1_tokens_register_transfers_decide_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterTransferDecideRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterTransferDecideRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterTransferDecideRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterTransfer'];
        };
      };
    };
  };
  api_v1_tokens_register_transfers_decision_preview_create: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': ApiComponents['schemas']['RegisterTransferDecisionRequestRequest'];
        'application/x-www-form-urlencoded': ApiComponents['schemas']['RegisterTransferDecisionRequestRequest'];
        'multipart/form-data': ApiComponents['schemas']['RegisterTransferDecisionRequestRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['RegisterTransferDecisionPreview'];
        };
      };
    };
  };
  api_v1_tokens_register_transfers_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_transfers_instrument_file_retrieve: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        uuid: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          '*/*': Blob;
        };
      };
    };
  };
  api_v1_tokens_register_list: {
    parameters: {
      query?: {
        company_uuid?: string;
        ordering?: string;
        page?: number;
        page_size?: number;
        search?: string;
        token_type?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': ApiComponents['schemas']['PaginatedShareTokenListList'];
        };
      };
    };
  };
}
