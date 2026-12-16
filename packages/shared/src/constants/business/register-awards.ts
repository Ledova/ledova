export const REGISTER_AWARD_COPY = {
  TITLE: 'Employee awards',
  SUBMIT: 'Record award',
  EMPTY: 'No employee award has been recorded for this share class.',
  COMPANY_EMPTY: 'No employee awards have been recorded for this company.',
  CHOOSE_CLASS: 'Choose a share class in Filters to record an employee award.',
  READ_ONLY_NOTE: 'Updating awards requires company permission.',
  SHARES: 'Promised shares',
  TERMS: 'Agreement terms',
  SCHEDULE: 'Recorded vesting schedule',
  ISSUED_NOTE:
    'The issued total includes shares you may have since transferred. Check your holdings for your current balance.',
  ENDED_UNVESTED: 'Unvested rights ended',
  ENDED_VESTED: 'Vested rights ended',
  END: 'End unissued rights',
  REVERSE: 'Correct a vesting event',
  END_NOTE:
    'Record the company’s evidenced decision to end unvested or vested-but-unissued rights. Issued shares and earlier records remain unchanged.',
  REVERSAL_NOTE:
    'Reverse an evidenced quantity from one original vesting event. Issued shares and the original event remain unchanged.',
  END_UNVESTED: 'Unvested rights to end',
  END_VESTED: 'Vested rights to end',
  REVERSED_SHARES: 'Shares to reverse',
  COMPANY_EVENT_ON: 'Company event date',
  REASON: 'Company reason',
  ADJUSTMENT_DOCUMENT: 'Supporting evidence',
  ADJUSTMENT_FAILED:
    'The award adjustment response could not be confirmed. Recover the same request before recording another.',
  MEMBER_RECORDS_FAILED: 'Your member records could not be confirmed. Try again.',
  RECOVERY_NOTE: 'If the response is interrupted, retry the same recorded request before starting another.',
  RECORDING_FAILED: 'The award response could not be confirmed. Refresh the awards and retry the same request.',
  VESTING_FAILED: 'The vesting response could not be confirmed. Refresh the events and retry the same request.',
};

export const REGISTER_AWARD_UNMET_COPY: Record<string, string> = {
  imported_register_required: 'Employee awards need an opened, imported register for this share class.',
};
