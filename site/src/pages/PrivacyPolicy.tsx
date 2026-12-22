import { LegalPage, LegalSection } from '../components/LegalPage';
import { INLINE_LINK } from '../styles';

const CONTACT = (
  <a href="mailto:hello@ledova.io" className={INLINE_LINK}>
    hello@ledova.io
  </a>
);

const LIST = 'list-disc space-y-2 pl-5';

const LABEL = 'font-medium text-text-primary';

export function PrivacyPolicy() {
  return (
    <LegalPage
      title="Privacy policy"
      lead="For everyone with a ledova.io account and people in our records · Updated 22&nbsp;December&nbsp;2026"
    >
      <LegalSection title="Who we are">
        <p>
          Blueberry Money Pty Ltd (ACN 691 391 214) (“we”, “us”) runs ledova.io and its app for its employees, investors
          and other people connected with it. Anyone can open an account, so this policy also covers people who turn out
          not to be connected with us. It explains what we do with personal information there. We follow the Australian
          Privacy Principles as our standard. For any privacy question or request, email {CONTACT}.
        </p>
      </LegalSection>
      <LegalSection title="What we collect">
        <ul className={LIST}>
          <li>
            <strong className={LABEL}>Your account:</strong> your email address, name and password, which we keep only
            in a scrambled form we can’t read. You can also add an address. We record which version of the Terms you
            accepted and when.
          </li>
          <li>
            <strong className={LABEL}>Your shares and awards:</strong> your name, address and email address, the shares
            you hold or held, what was paid for them, your awards and vesting, and the agreements, approvals and other
            documents behind them.
          </li>
          <li>
            <strong className={LABEL}>Your use of ledova.io:</strong> our server logs record requests and can include
            your internet (IP) address. We also use your email and IP address for a short time to limit repeated sign-in
            and password-reset attempts.
          </li>
          <li>
            <strong className={LABEL}>On your device:</strong> cookies that keep you signed in and protect forms. Your
            browser can also keep your theme, the last company you opened, your email address while you sign up and an
            invitation link you followed. The app keeps your theme, the last company you opened and the email address
            you signed up with on your device, and your sign-in in its secure storage. There are no advertising or
            tracking cookies.
          </li>
        </ul>
        <p>
          We don’t ask for tax file numbers, identity documents, bank details or dates of birth. Please don’t upload
          them.
        </p>
      </LegalSection>
      <LegalSection title="Where it comes from">
        <p>
          You give us some of it. We add the rest from our own company records, such as signed agreements and director
          approvals. This means we can hold a record about you before you have an account, or if you never open one.
        </p>
      </LegalSection>
      <LegalSection title="Why we use it">
        <p>
          We use it to keep our share and award records, show you your own record, contact you about them, check whether
          an account belongs to someone connected with us, keep ledova.io secure, fix problems and meet our legal
          duties. Company law requires us to record each shareholder’s name and address. Without the details we ask for,
          we may not be able to give you an account or keep your record correctly.
        </p>
        <p>
          We don’t sell personal information, use it for advertising or use it to train AI. ledova.io doesn’t make
          automated decisions about your shares, awards or employment. People make those decisions.
        </p>
      </LegalSection>
      <LegalSection title="Who can see it">
        <ul className={LIST}>
          <li>
            <strong className={LABEL}>You</strong> can see your own record.
          </li>
          <li>
            <strong className={LABEL}>People we authorise</strong> can see the records they need to manage our shares
            and awards or to run and support ledova.io.
          </li>
          <li>
            <strong className={LABEL}>Other shareholders and employees</strong> can’t see your record on ledova.io. We
            may show them totals for each share class, without names. If a class has very few holders, someone might
            work out who holds the rest.
          </li>
          <li>
            <strong className={LABEL}>People with a legal right.</strong> The law lets anyone ask to inspect or copy a
            company’s register of members, which includes names, addresses and shareholdings. We must also give some of
            these details to ASIC, and other laws can require us to share information.
          </li>
        </ul>
      </LegalSection>
      <LegalSection title="Companies that help us">
        <ul className={LIST}>
          <li>
            <strong className={LABEL}>Amazon Web Services</strong> stores ledova.io’s records and files in Sydney.
          </li>
          <li>
            <strong className={LABEL}>Twilio SendGrid</strong> sends sign-up codes, invitations, password-reset links
            and notices about your account. It receives your email address and the message, and may handle them in the
            United States and other countries.
          </li>
          <li>
            <strong className={LABEL}>Google Workspace</strong> handles email sent to {CONTACT}, and may do so outside
            Australia.
          </li>
        </ul>
        <p>
          We check uploaded files for viruses with a scanner we run ourselves in Australia. The app does not send phone
          notifications. If that changes, we will update this policy first.
        </p>
      </LegalSection>
      <LegalSection title="How we protect it">
        <p>
          We limit access by role, encrypt connections to ledova.io and check uploads. No system is completely safe. If
          a data breach is likely to cause you serious harm, we will tell you as soon as we can, and tell the regulator
          when the law requires it.
        </p>
      </LegalSection>
      <LegalSection title="How long we keep it">
        <ul className={LIST}>
          <li>
            <strong className={LABEL}>Your account:</strong> until you delete it or we close it. We then erase your
            sign-in email, password, name, address, preferences and notifications. We keep an account number that no
            longer shows your name, and a record of the Terms you accepted. Details of a notification or password-reset
            request, including your email address, can stay in our system for about a month, or longer if sending didn’t
            finish.
          </li>
          <li>
            <strong className={LABEL}>If you aren’t connected with us:</strong> until we check and close your account.
            We then erase it in the same way and delete any company you own here, with its records. Records you added to
            someone else’s company stay with that company.
          </li>
          <li>
            <strong className={LABEL}>Unfinished sign-ups:</strong> erased after 30 days without activity, unless you
            had started adding a company. We erase those when we check and close your account.
          </li>
          <li>
            <strong className={LABEL}>Your share and award records:</strong> kept while you hold shares or awards.
            Company law requires a register to show former shareholders for seven years, so we keep those entries for at
            least that long.
          </li>
          <li>
            <strong className={LABEL}>Agreements, approvals and history:</strong> no automatic end date. They can
            include your name, address and email address, and we keep them while we need them to show how our shares
            changed hands.
          </li>
          <li>
            <strong className={LABEL}>Emails to us:</strong> kept while we need them for support, security or a legal
            reason.
          </li>
          <li>
            <strong className={LABEL}>Server logs:</strong> replaced as they fill up, so there is no fixed period.
          </li>
        </ul>
        <p>
          Deleting your account doesn’t delete our share and award records about you, or copies held by the companies
          that help us. If we delete a record or a whole company from ledova.io, we keep a short note of what was
          deleted, who did it and when.
        </p>
      </LegalSection>
      <LegalSection title="See, correct or complain">
        <p>
          In Settings you can change your name and address and download a summary of your account. The summary doesn’t
          include everything we hold about you. Email {CONTACT} to ask for the rest, to correct something, or to ask us
          to delete something.
        </p>
        <p>
          If you are unhappy with how we handled your information, email us and tell us what happened. We will reply
          within 30 days, or tell you why we need longer. You can also contact the{' '}
          <a href="https://www.oaic.gov.au/privacy/privacy-complaints" className={INLINE_LINK}>
            Office of the Australian Information Commissioner
          </a>
          , which can tell you whether it can look into your complaint.
        </p>
      </LegalSection>
      <LegalSection title="Other copies of Ledova">
        <p>
          Ledova’s source code is public. This policy covers only the copy we run at ledova.io. Anyone who runs another
          copy is responsible for the information in it and needs their own privacy policy.
        </p>
      </LegalSection>
      <LegalSection title="Changes to this policy">
        <p>
          When what we do changes, we will update this policy and the date at the top. If a change is important, we will
          also tell people with an account.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
