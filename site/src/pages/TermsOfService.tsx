import { TermsFooter } from '../components/TermsFooter';
import { TermsPage } from '../components/TermsPage';

const TERMS = [
  [
    'What these terms cover',
    [
      'Blueberry Money Pty Ltd (ACN 691 391 214) (“we”, “us”) runs ledova.io and its app. We use them to keep a record of who holds our shares and awards, and to show each person their own record.',
      'ledova.io is for people connected with us: our directors, employees and investors, and people who help us run it. Anyone can open an account (“you”), and we check afterwards who is connected with us. It is not a service for other companies. You pay nothing to use it.',
      'These terms are an agreement between you and us. If you use ledova.io for a company or trust that holds our shares, you confirm that you are allowed to act for it.',
    ],
  ],
  [
    'ledova.io and the Ledova software are separate',
    [
      'Ledova is also the name of the software behind ledova.io. Its source code is public, and its software licence says who may use it and how. These terms don’t change that licence or give you extra rights to the code.',
      'Someone else may run their own copy. Whoever runs a copy is responsible for it, for the information in it and for the people who use it. We don’t run other copies and can’t see what is in them.',
    ],
  ],
  [
    'Your account',
    [
      'Use your own account, keep your password private, and tell us straight away if you think someone else has used it. If we give you access to manage our records, use it only for the work we have asked you to do.',
      'Opening an account doesn’t make you a shareholder or employee, and it doesn’t show you our records. You see your own record only after we give you access to it. Please don’t add another company or its records.',
    ],
  ],
  [
    'What the records mean',
    [
      'ledova.io is a mirror. It copies share details from our company records, including what we have told ASIC, the company regulator. It is not our register of members under the Corporations Act, and it is not ASIC’s record. If ledova.io shows something different from either of those, or from a signed agreement, don’t rely on ledova.io. Tell us and we will look into it.',
      'An award shown on ledova.io is a promise under its own agreement. It is not issued shares. Adding, changing or deleting a record here does not by itself issue, transfer or cancel shares.',
      'These terms don’t reduce your rights as a shareholder or employee, or under any agreement you have with us.',
    ],
  ],
  [
    'No advice and no offers',
    [
      'Nothing on ledova.io is legal, financial, investment or tax advice. Nothing on it is an offer or invitation to buy or sell shares, and you can’t buy, sell or pay for shares here. Please get your own advice before you make a decision.',
    ],
  ],
  [
    'Information you add',
    [
      'What you add stays yours. You let us, and the providers that help us run ledova.io, store and use it to run, protect and support ledova.io and to meet our legal duties.',
      'Only add information you are allowed to share. Please don’t upload identity documents, tax file numbers, bank details or passwords. Our Privacy policy explains how we handle personal information.',
    ],
  ],
  [
    'Fair use',
    [
      'Don’t try to see records you haven’t been given access to, upload anything unlawful or harmful, or try to break or overload ledova.io. If you find a security problem, tell us privately at hello@ledova.io.',
    ],
  ],
  [
    'Faults and interruptions',
    [
      'We take reasonable care of ledova.io, but it can have faults, be unavailable or lose information. The software has not been independently audited. Keep your own copies of documents that matter to you.',
      'We may change ledova.io or close it. If we plan to close it, we will give you reasonable notice and time to download your information, unless the law or an urgent security problem prevents that.',
    ],
  ],
  [
    'Ending your access',
    [
      'You can delete your account in Settings at any time. The Privacy policy explains what is erased and what we keep.',
      'If we find that you are not connected with us, we may close your account. We will email you first and give you time to download or delete what you added, unless the law or an urgent security problem prevents that. We will then erase your account details and what you added, except for the few things the Privacy policy says we keep.',
      'We may also pause or end your access if you break these terms in a serious way, if you no longer need access because of your connection with us, or if we need to protect people or records. We will tell you why, unless the law or an urgent security problem prevents that. Losing access doesn’t change your shares or awards, and you can still ask us for your information.',
    ],
  ],
  [
    'What we are responsible for',
    [
      'Australian law gives you some rights that a contract can’t take away, which may include consumer guarantees. Nothing in these terms limits those rights, or our duties under privacy and company law.',
      'Apart from those rights and duties, we are not responsible for loss to the extent it was caused by something outside our reasonable control, by you sharing your password, or by you relying on ledova.io after you knew that it was wrong. We remain responsible for loss to the extent we caused it, including by not taking reasonable care.',
    ],
  ],
  [
    'Changes to these terms',
    [
      'If we make an important change, we will publish a new version and ask you to accept it. It applies to you once you accept it. If you don’t agree, you can delete your account. Earlier versions stay available.',
      'Australian law applies to these terms.',
    ],
  ],
] as const;

export function TermsOfService() {
  return (
    <TermsPage
      lead="For everyone with a ledova.io account · Version 2026-12-22"
      terms={TERMS}
      footer={
        <TermsFooter
          earlier={[
            ['/terms-of-service/2026-12-10', 'version 2026-12-10'],
            ['/terms-of-service/2026-11-22', 'version 2026-11-22'],
            ['/terms-of-service/2026-11-21', 'version 2026-11-21'],
            ['/terms-of-service/2026-11-15', 'version 2026-11-15'],
            ['/terms-of-service/2026-11-09', 'version 2026-11-09'],
            ['/terms-of-service/2026-10-14', 'experimental version 2026-10-14'],
          ]}
        />
      }
    />
  );
}
