export type DocumentCategory = 'public_policy' | 'template' | 'email_template';
export type DocumentStatus =
  | 'draft'
  | 'needs_information'
  | 'needs_legal_review'
  | 'approved'
  | 'published'
  | 'archived';

export type ChecklistStatus =
  | 'available'
  | 'pending_upload'
  | 'verification_required'
  | 'not_applicable'
  | 'expired_renewal_required';

export interface DocumentSeed {
  docCode: string;
  slug: string;
  title: string;
  shortDescription: string;
  category: DocumentCategory;
  defaultStatus: DocumentStatus;
  requiresLegalReview: boolean;
  publicDownloadAllowed: boolean;
  sortOrder: number;
  requiredSettingKeys: string[];
  contentMarkdown: string;
}

export interface StatutorySeed {
  itemKey: string;
  title: string;
  description: string;
  defaultStatus: ChecklistStatus;
  sortOrder: number;
}

export interface CentralFoundationInfo {
  org_name: string;
  website_domain: string;
  contact_email: string;
  contact_phone: string;
  contact_hours: string;
  office_address: string;
  correspondence_address: string;
  pan_number: string;
  registration_number: string;
  legal_structure: string;
  legal_registration_summary: string;
  status_12a_12ab: string;
  status_80g: string;
  status_fcra: string;
  tax_exemption_verified: boolean;
  tax_exemption_note: string;
  grievance_contact: string;
  authorised_signatory: string;
  logo_url: string;
}

const MISSING_PUBLIC_LABEL = '[To be configured by Foundation Administrator]';

export function getCentralFoundationInfo(settings: Record<string, string>): CentralFoundationInfo {
  return {
    org_name: settings.org_name || 'Sanwariya Foundation',
    website_domain: settings.website_domain || '',
    contact_email: settings.contact_email || '',
    contact_phone: settings.contact_phone || '',
    contact_hours: settings.contact_hours || '',
    office_address: settings.office_address || '',
    correspondence_address: settings.correspondence_address || '',
    pan_number: settings.pan_number || '',
    registration_number: settings.registration_number || '',
    legal_structure: settings.legal_structure || '',
    legal_registration_summary: settings.legal_registration_summary || '',
    status_12a_12ab: settings.status_12a_12ab || 'Not Verified / Pending Review',
    status_80g: settings.status_80g || 'Not Verified / Pending Review',
    status_fcra: settings.status_fcra || 'Not Registered / Foreign Contributions Not Enabled',
    tax_exemption_verified: settings.tax_exemption_verified === 'true',
    tax_exemption_note:
      settings.tax_exemption_note ||
      'Tax-deduction eligibility under Section 80G applies only if and when valid statutory approval is granted and published by Sanwariya Foundation.',
    grievance_contact: settings.grievance_contact || '',
    authorised_signatory: settings.authorised_signatory || '',
    logo_url: settings.logo_url || '',
  };
}

export function getMissingFieldLabels(
  info: CentralFoundationInfo,
  requiredKeys: string[]
): string[] {
  const labels: Record<string, string> = {
    website_domain: 'Official Website Domain',
    contact_email: 'Official Contact Email',
    contact_phone: 'Official Contact Phone',
    office_address: 'Registered Office Address',
    correspondence_address: 'Correspondence Address',
    legal_structure: 'Legal Structure (Trust / Society / Section 8)',
    registration_number: 'Official Registration Number',
    grievance_contact: 'Grievance Contact Details',
    authorised_signatory: 'Authorised Signatory Name/Designation',
    pan_number: 'Foundation PAN (Internal Record)',
  };

  const missing: string[] = [];
  for (const key of requiredKeys) {
    const val = (info as unknown as Record<string, unknown>)[key];
    if (typeof val !== 'string' || val.trim() === '') {
      missing.push(labels[key] || key);
    }
  }
  return missing;
}

export function resolveDocumentPlaceholders(
  markdown: string,
  info: CentralFoundationInfo,
  options: { includeInternalPan?: boolean; dynamicStats?: Record<string, string> } = {}
): string {
  const valOrPending = (val: string, fallback = MISSING_PUBLIC_LABEL) =>
    val && val.trim() ? val.trim() : fallback;

  const panText = options.includeInternalPan
    ? valOrPending(info.pan_number, '[Internal PAN pending entry]')
    : '[Maintained in protected administrative records]';

  const rawBaseUrl = (info.website_domain || process.env.APP_URL || '').trim().replace(/\/+$/, '');
  const baseUrl =
    rawBaseUrl && !/^https?:\/\//i.test(rawBaseUrl) ? `https://${rawBaseUrl}` : rawBaseUrl;
  const officialLogoPath =
    info.logo_url && info.logo_url.trim()
      ? info.logo_url.trim()
      : '/assets/branding/sanwariya-foundation-logo.png';
  const officialLogoUrl = officialLogoPath.startsWith('http')
    ? officialLogoPath
    : `${baseUrl}${officialLogoPath.startsWith('/') ? '' : '/'}${officialLogoPath}`;
  const officialEmblemUrl = `${baseUrl}/assets/branding/sanwariya-emblem.png`;

  const map: Record<string, string> = {
    '{{FOUNDATION_NAME}}': info.org_name,
    '{{OFFICIAL_LOGO_URL}}': officialLogoUrl,
    '{{OFFICIAL_EMBLEM_URL}}': officialEmblemUrl,
    '{{WEBSITE_URL}}': valOrPending(info.website_domain, '[Official website URL pending configuration]'),
    '{{CONTACT_EMAIL}}': valOrPending(info.contact_email, '[Official email pending configuration]'),
    '{{CONTACT_PHONE}}': valOrPending(info.contact_phone, '[Official phone pending configuration]'),
    '{{CONTACT_HOURS}}': valOrPending(info.contact_hours, '[Contact hours pending configuration]'),
    '{{REGISTERED_ADDRESS}}': valOrPending(info.office_address, '[Registered office address pending configuration]'),
    '{{CORRESPONDENCE_ADDRESS}}': valOrPending(
      info.correspondence_address || info.office_address,
      '[Correspondence address pending configuration]'
    ),
    '{{LEGAL_STRUCTURE}}': valOrPending(info.legal_structure, '[Legal structure pending administrator confirmation]'),
    '{{REGISTRATION_NUMBER}}': valOrPending(
      info.registration_number || info.legal_registration_summary,
      '[Registration number pending verification]'
    ),
    '{{PAN_NUMBER}}': panText,
    '{{STATUS_12A_12AB}}': info.status_12a_12ab,
    '{{STATUS_80G}}': info.tax_exemption_verified
      ? `Verified (${info.status_80g})`
      : `${info.status_80g} — 80G tax deduction is not currently claimed on public receipts`,
    '{{STATUS_FCRA}}': info.status_fcra,
    '{{TAX_EXEMPTION_NOTE}}': info.tax_exemption_note,
    '{{GRIEVANCE_CONTACT}}': valOrPending(
      info.grievance_contact || info.contact_email,
      '[Grievance contact pending administrator configuration]'
    ),
    '{{AUTHORISED_SIGNATORY}}': valOrPending(
      info.authorised_signatory,
      '[Authorised signatory pending confirmation]'
    ),
    ...(options.dynamicStats || {}),
  };

  let out = markdown;
  for (const [token, replacement] of Object.entries(map)) {
    out = out.split(token).join(replacement);
  }
  return out;
}

// =============================================================================
// 14 PUBLIC POLICY DRAFTS (All require admin/legal review before publishing)
// =============================================================================
export const PUBLIC_POLICY_SEEDS: DocumentSeed[] = [
  {
    docCode: 'SAN-POL-001',
    slug: 'privacy-policy',
    title: 'Privacy Policy',
    shortDescription:
      'How Sanwariya Foundation collects, uses, stores, protects, and handles personal information of donors, volunteers, and visitors.',
    category: 'public_policy',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 1,
    requiredSettingKeys: ['contact_email', 'office_address', 'grievance_contact'],
    contentMarkdown: `# PRIVACY POLICY
**Organisation:** {{FOUNDATION_NAME}}  
**Website:** {{WEBSITE_URL}}  
**Legal Status Note:** Draft prepared for review by an authorised administrator and qualified Indian legal counsel prior to formal adoption.

## 1. Introduction
{{FOUNDATION_NAME}} ("we", "our", or "the Foundation") respects the privacy of every donor, volunteer, beneficiary, partner, and website visitor. This Privacy Policy explains how personal information submitted through our website and charitable operations is collected, used, stored, and safeguarded.

## 2. Scope of This Policy
This policy applies to information collected through {{WEBSITE_URL}}, including online donation forms, volunteer applications, contact enquiry forms, newsletter subscriptions (where enabled), and related administrative communications.

## 3. Information We Collect
We collect only information reasonably required for legitimate charitable operations, donation processing, receipt generation, volunteer coordination, and enquiry responses.

### 3.1 Donor Information
When you initiate a contribution on our donation checkout page, we collect:
- Full name
- Email address
- Phone number
- City / postal address (when provided)
- Voluntary optional Permanent Account Number (PAN), only if submitted by the donor
- Donation designation (selected campaign or general charitable fund), optional donor message, and public anonymity preference

### 3.2 Personal Information Submitted Through Forms
Information voluntarily entered into public website forms is recorded solely to process the corresponding request.

### 3.3 Volunteer Information
Volunteer applicants may provide their full name, email address, phone number, city, preferred area of service, availability, and an introductory message.

### 3.4 Contact Enquiry Information
Visitors using the Contact Us form provide their name, email address, optional phone number, subject, and message.

### 3.5 Payment-Related Information
Payment card numbers, CVV codes, UPI PINs, OTPs, and net-banking passwords are **never** collected, processed, or stored on {{FOUNDATION_NAME}} servers. Online payments are processed through an authorised third-party payment gateway (Razorpay, when live gateway credentials are active, or our controlled test simulator in non-production testing). The Foundation stores only non-sensitive transaction identifiers (order ID, payment ID, gateway status, payment method label, amount, and verification timestamp).

### 3.6 Automatically Collected Technical Information
Standard web server access logs and rate-limiting controls may temporarily process network request metadata (such as IP address and browser user-agent string) to prevent abuse, protect payment endpoints, and diagnose technical errors.

### 3.7 Cookies and Similar Technologies
Based on a direct inspection of this website, {{FOUNDATION_NAME}} does not operate third-party advertising cookies, Google Analytics, or Meta Pixel trackers. Minimal browser \`localStorage\` (\`sf_lang\`) is used solely to remember your chosen English or Hindi language preference. Please review our separate Cookie Policy for details.

## 4. Purpose of Collecting Information
We process personal information strictly for:
- Processing and verifying voluntary charitable donations
- Issuing unique digital Donation Receipts (\`SF-YYYYMMDD-...\`)
- Attributing verified donations accurately to designated campaigns
- Reviewing and responding to volunteer applications and general enquiries
- Maintaining accounting, financial reconciliation, and legal audit records
- Preventing fraudulent transactions and protecting platform security

## 5. How Donation Information Is Used
Verified donation amounts contribute to campaign progress totals. Unless a donor selects *"Display my donation as Anonymous publicly"*, only a donor's display name, campaign label, verified amount, and date may appear in public recent-supporter listings (when enabled by the administrator). **Donor email addresses, phone numbers, residential addresses, and PAN numbers are never publicly displayed.**

## 6. Payment Gateway Processing
Authorised payment gateway providers operate under their own privacy policies and Reserve Bank of India (RBI) / Payment Card Industry Data Security Standards (PCI-DSS). Donors should review the payment gateway's disclosures during checkout.

## 7. Email Communications
Contact and receipt details are used for transactional acknowledgements, receipt lookups, and responding directly to enquiries. **Making a donation does not automatically subscribe a donor to promotional or marketing newsletters.** Newsletter updates require explicit opt-in consent and support unsubscribe requests.

## 8. Donor Privacy & Anonymous Donations
If you select the anonymous option during checkout, your public display name is hidden as **"Anonymous Donor"** on public campaign pages and recent-supporter lists, while your full legal name remains recorded internally on your private Donation Receipt and accounting ledger.

## 9. Information Sharing & Third-Party Service Providers
**{{FOUNDATION_NAME}} does not sell, rent, or trade donor, volunteer, or visitor personal data.** Information may be shared only:
- With authorised payment gateway processors to verify payments and prevent fraud
- With hosting, database backup, or email infrastructure providers acting strictly on our instructions
- With competent government, tax, banking, or law enforcement authorities when required under applicable Indian law

## 10. Data Security Measures
We implement reasonable technical and organisational safeguards, including HTTPS transport encryption (via hosting infrastructure), server-side payment signature/HMAC verification, password hashing (\`scrypt\`), bearer session token hashing, role-based administrator access controls, and audit logging. However, no internet transmission or electronic storage system can guarantee absolute security.

## 11. Data Retention
Personal and financial records are retained only as long as necessary for charitable operations, donor support, auditability, and applicable Indian statutory, accounting, and regulatory obligations. Detailed retention categories are documented in our Data Retention & Information Management Policy.

## 12. Access, Correction, Deletion & Consent (DPDP Framework)
Under applicable provisions of India's **Digital Personal Data Protection Act, 2023 (DPDPA)** and rules as commenced and notified by the Central Government, individuals may request:
- Confirmation and access to personal data processed about them
- Correction or updating of inaccurate personal details
- Withdrawal of voluntary consent (such as newsletter updates or public media consent)
- Deletion/erasure of personal data where retention is no longer required for statutory accounting, tax, payment audit, or legal preservation obligations

*Note: This policy draft is structured in alignment with the Digital Personal Data Protection framework; formal compliance workflows should be reviewed periodically by qualified Indian legal counsel as statutory rules come into effect.*

## 13. Children's Information
Our website is intended for adult donors, volunteers, and general informational visitors. We do not knowingly collect online personal data directly from children under 18 years of age for donation transactions. Any child-related programme records or media require verified parental or legal guardian consent under our Child Safeguarding Policy.

## 14. Data Breach Handling
In the event of a suspected unauthorised access or data incident affecting personal data, the Foundation administration will investigate promptly, contain the incident, preserve audit logs, and take notification measures required under applicable Indian law and CERT-In / DPDP directives.

## 15. Changes to This Policy
Updates to this Privacy Policy will carry an updated version number and revision date tracked in the Foundation's Documentation Management ledger.

## 16. Privacy Complaints & Grievance Contact
- **Foundation Name:** {{FOUNDATION_NAME}}
- **Registered Address:** {{REGISTERED_ADDRESS}}
- **Official Email:** {{CONTACT_EMAIL}}
- **Official Phone:** {{CONTACT_PHONE}}
- **Grievance Contact:** {{GRIEVANCE_CONTACT}}`,
  },
  {
    docCode: 'SAN-POL-002',
    slug: 'terms-and-conditions',
    title: 'Website Terms & Conditions',
    shortDescription:
      'Terms governing access to the Sanwariya Foundation website, voluntary donations, receipts, campaign information, and user conduct.',
    category: 'public_policy',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 2,
    requiredSettingKeys: ['contact_email', 'office_address', 'legal_structure'],
    contentMarkdown: `# WEBSITE TERMS & CONDITIONS
**Organisation:** {{FOUNDATION_NAME}}  
**Legal Structure:** {{LEGAL_STRUCTURE}}  
**Website:** {{WEBSITE_URL}}  
**Status Note:** Draft prepared for review by an authorised administrator and qualified Indian legal counsel before adoption.

## 1. Introduction
Welcome to {{WEBSITE_URL}}, operated by {{FOUNDATION_NAME}}. By accessing, browsing, or making a charitable contribution through this website, you agree to comply with these Terms & Conditions.

## 2. Acceptance of Terms
If you do not agree with any part of these Terms & Conditions, please refrain from using this website or submitting information or donations through it.

## 3. Website Purpose
This website provides public information about {{FOUNDATION_NAME}}'s community welfare, education, nutrition, and healthcare outreach initiatives, enables voluntary online charitable contributions, and facilitates volunteer applications and public enquiries.

## 4. Eligibility to Use the Website
Online donations and volunteer applications may only be submitted by individuals legally competent to contract under the Indian Contract Act, 1872 (typically 18 years of age or older), or by authorised representatives of entities permitted by applicable law.

## 5. Permitted Use & Prohibited Activities
Visitors may use this website solely for lawful informational, donation, volunteering, and enquiry purposes. You agree NOT to:
- Attempt unauthorised access to the Admin Console, server APIs, or payment verification routes
- Submit false identities, stolen payment instruments, automated spam, or malicious code
- Misrepresent any affiliation with {{FOUNDATION_NAME}} or reproduce Foundation branding for unauthorised fundraising
- Scrape, overload, or interfere with website availability and rate limits

## 6. Accuracy of Information
{{FOUNDATION_NAME}} strives to publish accurate campaign descriptions, verified donation totals, and factual impact metrics. Fundraising progress displays reflect server-verified donations recorded in our database. Where statutory registrations or historical impact counts are still undergoing verification, they are withheld or marked pending until verified.

## 7. Donation Services & Voluntary Nature
- **All donations made on this website are purely voluntary charitable contributions.**
- **Donations are NOT purchases of commercial products, merchandise, or paid services.** No goods or consideration are promised or exchanged in return for a contribution.
- Donors must review campaign descriptions, target goals, and our Donation Refund & Cancellation Policy before confirming payment.

## 8. Payment Gateway Arrangements
Online payments are routed through authorised third-party Indian payment gateway infrastructure (such as Razorpay when configured) supporting UPI, debit/credit cards, net banking, and wallets in Indian Rupees (₹). Payment gateways impose their own terms of use, transaction limits, and security checks.

## 9. Donation Confirmation & Receipts
- A contribution is marked **"Verified"** only after server-side payment gateway / cryptographic signature verification completes. Pending, abandoned, or failed payments are not counted toward campaign totals.
- Verified contributions automatically generate a numbered digital **DONATION RECEIPT** (\`SF-YYYYMMDD-...\`) containing transaction references.
- **Tax Status Disclosure:** {{TAX_EXEMPTION_NOTE}}

## 10. Campaign Descriptions & Fundraising Targets
Campaign descriptions outline planned charitable activities and indicative targets. Targets are good-faith fundraising goals, not binding contractual guarantees of exact individual outcomes. Please refer to our Donation Acceptance & Utilisation Policy regarding campaign shortfalls or overfunding.

## 11. Photographs, Content & Intellectual Property
Original text, graphics, layout, branding, and field photographs published on {{WEBSITE_URL}} belong to {{FOUNDATION_NAME}} or are used with appropriate permissions. No website material may be copied for commercial gain or misleading third-party solicitation without written consent.

## 12. Third-Party Links
External websites or payment gateways linked from this platform operate independently under their own terms and privacy policies. {{FOUNDATION_NAME}} does not control external third-party platforms.

## 13. Website Availability & Technical Errors
We aim to keep the website reliable and accessible, but temporary maintenance, network disruptions, or gateway outages may occur. In the event of a verified technical error affecting a payment record or published figure, {{FOUNDATION_NAME}} will investigate and correct the affected record promptly.

## 14. User-Submitted Information & Privacy
Information submitted via donation, volunteer, or contact forms must be accurate and truthful. Personal data handling is governed by our Privacy Policy.

## 15. Fraudulent Transactions
Suspected fraudulent, unauthorised, or abusive transactions may be placed on hold, reversed upon bank/gateway instruction, or reported to relevant financial institutions and authorities in accordance with law.

## 16. Limitation of Liability (To the Extent Legally Permissible)
Nothing in these Terms excludes or restricts any liability that cannot lawfully be excluded under applicable Indian law (including liability for fraud, wilful misconduct, or mandatory statutory rights). Subject to applicable law, {{FOUNDATION_NAME}} shall not be liable for indirect or consequential losses resulting from third-party banking failures, internet connectivity issues, or user device malfunctions outside our reasonable control.

## 17. Amendments
We may update these Terms & Conditions as operations or legal requirements evolve. Updated versions are published with a revised version number and date.

## 18. Governing Law & Jurisdiction
These Terms & Conditions are governed by the laws of India. Any disputes arising in connection with this website shall be subject to the competent courts having jurisdiction at the location of the Foundation's registered office, unless mandatory consumer or statutory law prescribes otherwise.

## 19. Contact Information
- **Foundation Name:** {{FOUNDATION_NAME}}
- **Registered Address:** {{REGISTERED_ADDRESS}}
- **Registration Summary:** {{REGISTRATION_NUMBER}}
- **Official Email:** {{CONTACT_EMAIL}}
- **Official Phone:** {{CONTACT_PHONE}}`,
  },
  {
    docCode: 'SAN-POL-003',
    slug: 'refund-policy',
    title: 'Donation Refund & Cancellation Policy',
    shortDescription:
      'Clear policy explaining why processed charitable donations are generally non-refundable, exceptional error review, and request steps.',
    category: 'public_policy',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 3,
    requiredSettingKeys: ['contact_email', 'contact_phone', 'office_address'],
    contentMarkdown: `# DONATION REFUND & CANCELLATION POLICY
**Organisation:** {{FOUNDATION_NAME}}  
**Website:** {{WEBSITE_URL}}  
**Status Note:** Draft prepared for review by an authorised administrator and qualified Indian legal counsel prior to formal adoption.

---
### CORE POLICY STATEMENT
**DONATIONS ARE GENERALLY NON-REFUNDABLE AFTER SUCCESSFUL PAYMENT PROCESSING.**

---

## A. General Policy
1. Voluntary charitable contributions made to {{FOUNDATION_NAME}} are generally considered final once payment processing has been successfully verified and recorded.
2. Donors are requested to carefully verify the selected **campaign or general fund**, **donation amount in INR (₹)**, and **donor details** prior to confirming payment at checkout.

## B. When Refunds Are Generally Not Provided
Because charitable funds are allocated and budgeted toward active community programmes once verified, refunds are generally **not** provided in the following situations:
- A change of mind by the donor after a successful donation has been processed
- Voluntary donations made to a chosen campaign that was accurately described on the website
- A donor later deciding not to support a particular initiative or cause
- Incorrect personal assumptions regarding exact programme outcomes where the published campaign description accurately disclosed the scope and purpose
- Donations already validly processed, verified, and receipted in accordance with donor instructions

## C. Exceptional Cases Eligible for Review
{{FOUNDATION_NAME}} will investigate and genuinely consider refund requests in exceptional circumstances, including:
- **Duplicate payment** caused by a verifiable technical glitch or gateway retry
- **Amount debited** from the donor's bank/UPI account where the donation was not successfully recorded as verified
- **Incorrect amount charged** due to a verified technical or processing error
- **Unintended duplicate transaction** confirmed in payment gateway logs
- **Unauthorised or fraudulent transaction**, subject to verification, banking dispute evidence, and applicable law
- **Any other case where a refund is legally required** under Indian law, RBI payment guidelines, or competent authority direction

## D. How to Request a Refund Review
To request a transaction review, please write to our official contact email (**{{CONTACT_EMAIL}}**) as soon as possible after noticing the issue and provide:
1. Full Name of the Donor
2. Date and approximate time of the transaction
3. Amount debited (in ₹)
4. Receipt Number (\`SF-YYYYMMDD-...\`, if generated) and/or Payment Gateway Order / Transaction Reference ID
5. A brief explanation of the technical error or duplicate debit
6. Supporting bank/UPI statement screenshot showing the reference number (optional, where helpful)

**IMPORTANT SECURITY NOTICE:** Never share your full card number, CVV, ATM PIN, UPI PIN, OTP, or net-banking password by email or phone. {{FOUNDATION_NAME}} will never ask for these credentials.

## E. Review & Verification Process
1. Upon configuration of official contact channels, the Foundation aims to acknowledge refund review requests within an operational target of **3 working days**.
2. Our finance/administration team verifies the transaction reference directly against server records and payment gateway settlement logs.
3. Based on verified evidence, we determine whether a genuine payment error, duplicate debit, or qualifying exception occurred and communicate the written decision to the donor.
4. Where a refund is approved, it is initiated strictly back to the **original payment method / bank account / card** wherever supported by the payment gateway. Cash refunds are not issued for online donations.

## F. Refund Timelines
The Foundation does **not** promise a fixed or guaranteed bank settlement period. Once an approved refund is initiated via the payment gateway, final credit timing depends on payment gateway settlement cycles, NPCI/UPI networks, issuing banks, and applicable banking procedures. Where a refund is approved, we will share the gateway refund reference and indicative timeline with the donor.

## G. Payment Gateway & Processing Charges
Treatment of any applicable payment gateway transaction fees or banking charges on reversed/refunded transactions depends on the payment processor's operating rules and applicable Indian regulations. The Foundation does not automatically guarantee whether gateway fees are waived or deducted unless governed by applicable law or gateway policy.

## H. Important Legal Qualification
Nothing in this Donation Refund & Cancellation Policy overrides mandatory legal rights, applicable statutory protections, Reserve Bank of India (RBI) payment system directions, card-network dispute rules, or binding orders issued by a competent court or regulatory authority.

## I. Official Contact Information
- **Foundation Name:** {{FOUNDATION_NAME}}
- **Official Email:** {{CONTACT_EMAIL}}
- **Official Phone:** {{CONTACT_PHONE}}
- **Registered Office:** {{REGISTERED_ADDRESS}}`,
  },
  {
    docCode: 'SAN-POL-004',
    slug: 'donation-policy',
    title: 'Donation Acceptance & Utilisation Policy',
    shortDescription:
      'Rules governing online/offline donations, campaign attribution, operational costs, shortfall/overfunding handling, and foreign contribution restrictions.',
    category: 'public_policy',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 4,
    requiredSettingKeys: ['legal_structure', 'registration_number', 'contact_email'],
    contentMarkdown: `# DONATION ACCEPTANCE & UTILISATION POLICY
**Organisation:** {{FOUNDATION_NAME}}  
**Legal Status & Registration:** {{LEGAL_STRUCTURE}} · {{REGISTRATION_NUMBER}}  
**FCRA Status:** {{STATUS_FCRA}}  
**Status Note:** Draft prepared for review by Foundation leadership and qualified Indian legal/CA professionals before formal adoption.

## 1. Purpose of Accepting Donations
{{FOUNDATION_NAME}} accepts voluntary charitable contributions strictly to advance its charitable objectives across foundational education, nutrition support, primary healthcare outreach, women's livelihood skills, and community welfare.

## 2. Types of Donations & Collection Methods
- **Online Donations:** Accepted in Indian Rupees (₹) via our secure checkout page using authorised Indian payment gateway channels (UPI, debit/credit cards, net banking, wallets when live credentials are active).
- **Offline / Direct Donations (if recorded):** Any offline donations accepted directly by authorised Foundation representatives must be recorded accurately in the Foundation's financial ledger with verifiable bank/cash documentation.
- **Minimum Online Donation:** ₹10 per transaction.

## 3. Foreign Contributions Restriction (FCRA Compliance)
**{{FOUNDATION_NAME}} does NOT accept, solicit, or process foreign contributions unless valid registration or prior permission under the Foreign Contribution (Regulation) Act, 2010 (FCRA) has been formally granted, verified, and enabled in compliance with Ministry of Home Affairs regulations.**  
Current configured FCRA status: **{{STATUS_FCRA}}**. Only Indian domestic contributions in INR (₹) through domestic payment instruments should be made unless FCRA authorisation is explicitly verified and published.

## 4. Campaign-Specific vs General Fund Contributions
- **Campaign-Specific Contributions:** When a donor selects a specific published campaign, the contribution is tagged to that campaign's ledger ID and counted toward its fundraising progress once verified.
- **General Charitable Fund Contributions:** When a donor selects *"General Charitable Fund"* (or donates via quick-amount links without selecting a specific campaign), the contribution supports priority Foundation programmes and essential charitable operations as allocated by the governing body.

## 5. Payment Verification & Recording
Pending, cancelled, or failed checkout attempts are **not** treated as received donations. Only contributions confirmed through backend payment gateway verification (or documented administrative bank reconciliation) are marked **Verified**, issued a sequential receipt number (\`SF-YYYYMMDD-...\`), and included in campaign totals.

## 6. Programme Costs & Reasonable Operational Requirements
{{FOUNDATION_NAME}} does **not** make misleading claims that zero administrative or operational costs exist. Charitable work requires field coordination, transport of relief kits, payment gateway fees, receipt/accounting recordkeeping, and essential governance oversight. Verified donations support direct programme implementation as well as reasonable operational requirements directly associated with delivering and accounting for the Foundation's charitable activities, in compliance with donor designations and Indian charity accounting norms.

## 7. Campaign Completion, Shortfall & Overfunding
- **Campaign Target Shortfall:** If a campaign closes or reaches its operational timeline below its target goal, the funds already raised are utilised toward achieving as much of the stated campaign purpose as practical, or—if implementation at smaller scale is unviable—directed transparently toward a closely related charitable objective aligned with the donor's intent and applicable law.
- **Campaign Overfunding:** If verified contributions exceed a campaign's target goal, additional funds may be used to expand the reach of the same initiative or support closely related charitable needs within the Foundation's core causes, with transparent communication to supporters.
- **Changes or Discontinued Activities:** If local conditions, safety constraints, or government directions prevent carrying out a specific activity as originally described, {{FOUNDATION_NAME}} will **not** silently repurpose restricted funds; instead, the Foundation will document the change, notify affected donors where feasible, or offer appropriate review options in accordance with law.

## 8. Financial Recordkeeping, Privacy & Refunds
All verified donations, donor records, and receipts are preserved in structured accounting ledgers. Donor contact privacy is governed by our Privacy Policy, and exceptional refund requests are handled under our Donation Refund & Cancellation Policy.`,
  },
  {
    docCode: 'SAN-POL-005',
    slug: 'transparency-policy',
    title: 'Transparency & Financial Accountability Policy',
    shortDescription:
      'Standards for factual reporting, verified-only donation totals, receipt traceability, impact verification, and public corrections.',
    category: 'public_policy',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 5,
    requiredSettingKeys: ['contact_email', 'registration_number'],
    contentMarkdown: `# TRANSPARENCY & FINANCIAL ACCOUNTABILITY POLICY
**Organisation:** {{FOUNDATION_NAME}}  
**Registration Summary:** {{REGISTRATION_NUMBER}}  
**Status Note:** Draft prepared for review by Foundation administrators and qualified chartered accountant / legal advisors.

## 1. Commitment to Factual Transparency
Public trust depends on accurate, verifiable reporting. {{FOUNDATION_NAME}} commits to publishing only factual data derived from verified transaction records and documented field activities.

## 2. Recording Donations & Payment Verification
- Every donation attempt creates an order record with an initial **Pending** status.
- Only transactions confirmed through cryptographic payment gateway signature verification, webhook verification, or documented administrative reconciliation are updated to **Verified**.
- **Pending and failed payments are strictly excluded** from public campaign totals, donor counts, and financial transparency totals.

## 3. Campaign Attribution & Progress Calculation
Campaign progress bars and raised amounts shown across the website and Financial Transparency page (\`/financial-transparency\`) are calculated directly from verified donation rows linked to each campaign in the database—never manually inflated or pre-filled with estimates.

## 4. Donation Receipts & Financial Records
Each verified donation generates an immutable receipt snapshot preserving the receipt number, date, donor name, campaign designation, verified amount, and payment reference. Administrative changes to financial records are recorded in the system audit log.

## 5. Field Documentation & Impact Reporting
- Beneficiary counts and impact metrics on the homepage remain **hidden** unless explicitly verified and marked \`Verified\` by an authorised administrator with supporting notes.
- Field photographs and activity summaries are published only from real events reviewed under our Photography & Media Consent Policy.

## 6. Donor Confidentiality
Transparency never requires exposing private donor details. Email addresses, phone numbers, residential addresses, and PAN numbers remain strictly restricted to authorised administrative and finance personnel.

## 7. No Unverified External Claims
{{FOUNDATION_NAME}} does **not** claim independent external audits, government grants, CSR certifications, 12A/12AB status, or 80G tax-exemption status unless such approvals are actually in force, verified, and supported by documentation maintained by the administration.

## 8. Corrections & Financial Enquiries
If an error is discovered in any published campaign figure, description, or receipt record, an authorised administrator will promptly correct the record and log the update. Questions regarding published financial figures may be sent to **{{CONTACT_EMAIL}}**.`,
  },
  {
    docCode: 'SAN-POL-006',
    slug: 'disclaimer',
    title: 'Website Disclaimer',
    shortDescription:
      'Clarifies general informational content, programme descriptions, honest media use, external links, and error reporting.',
    category: 'public_policy',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 6,
    requiredSettingKeys: ['contact_email', 'website_domain'],
    contentMarkdown: `# WEBSITE DISCLAIMER
**Organisation:** {{FOUNDATION_NAME}}  
**Website:** {{WEBSITE_URL}}  
**Status Note:** Draft pending administrator and legal review.

## 1. General Information
Content published on {{WEBSITE_URL}} is provided in good faith for general public information regarding the charitable objectives, active campaigns, and volunteer opportunities of {{FOUNDATION_NAME}}. Nothing on this website constitutes legal, tax, financial, or medical advice.

## 2. Campaign Information & Estimates vs Verified Results
- Campaign targets, unit cost examples (such as ₹100, ₹200, ₹500, or ₹1,000 illustrations), and outreach plans represent genuine operational estimates based on community needs at the time of publication.
- Live fundraising totals and verified impact metrics (when shown) reflect recorded database figures. Where outcomes vary due to field logistics or community priorities, descriptions are updated accordingly.
- While {{FOUNDATION_NAME}} works diligently to deliver planned assistance, it cannot guarantee specific individual outcomes for every beneficiary or community situation.

## 3. Photographs, Stories & Media Integrity
All photographs and stories presented on this platform must reflect genuine outreach activities or properly disclosed representative scenes and be used respectfully with appropriate permissions. {{FOUNDATION_NAME}} prohibits fabricating testimonials, staging deceptive emergencies, or publishing identifiable photos of children or vulnerable individuals without consent.

## 4. Payment Providers & Third-Party Links
Online payments rely on external payment gateways and banking networks. Links to third-party portals, social networks, or external resources are provided for convenience only; {{FOUNDATION_NAME}} is not responsible for the independent content, uptime, or practices of external websites.

## 5. Website Availability & Technical Errors
Continuous error-free operation of internet systems cannot be guaranteed. This disclaimer does **not** seek to excuse inaccurate or misleading statements—if any factual error, broken link, or outdated record appears on our site, we commit to correcting it promptly once brought to our attention.

## 6. Report Corrections
To report any inaccuracy or request a factual correction, please contact **{{CONTACT_EMAIL}}** or write via our Contact page.`,
  },
  {
    docCode: 'SAN-POL-007',
    slug: 'grievance-policy',
    title: 'Contact & Grievance Redressal Policy',
    shortDescription:
      'How donors, volunteers, and visitors can submit enquiries or complaints, acknowledgement targets, escalation, and grievance contact details.',
    category: 'public_policy',
    defaultStatus: 'needs_information',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 7,
    requiredSettingKeys: ['contact_email', 'contact_phone', 'contact_hours', 'grievance_contact', 'office_address'],
    contentMarkdown: `# CONTACT & GRIEVANCE REDRESSAL POLICY
**Organisation:** {{FOUNDATION_NAME}}  
**Status Note:** Draft awaiting configuration of official Grievance Contact and verification of contact channels prior to publication.

## 1. Purpose
{{FOUNDATION_NAME}} values open, respectful communication and provides a clear mechanism for donors, volunteers, beneficiaries, and members of the public to raise enquiries, feedback, or complaints.

## 2. Types of Enquiries & Grievances Covered
This policy covers:
- **Donation-Related Complaints:** Disputed transactions, duplicate debits, or campaign attribution questions
- **Receipt-Related Enquiries:** Missing receipts, spelling corrections on donor names, or receipt lookup difficulties
- **Payment Gateway Issues:** Pending/stuck payment confirmations or bank debits without verified status
- **Privacy & Data Requests:** Access, correction, consent withdrawal, or deletion requests under privacy guidelines
- **Safeguarding & Media Concerns:** Child safeguarding alerts or requests to remove published photographs
- **Volunteer & Campaign Enquiries:** Questions regarding volunteer participation, campaign details, or partnerships

## 3. How to Submit an Enquiry or Complaint
Enquiries may be submitted through:
- **Website Contact Form:** \`/contact\`
- **Official Contact Email:** {{CONTACT_EMAIL}}
- **Official Contact Phone:** {{CONTACT_PHONE}} ({{CONTACT_HOURS}})
- **Grievance Desk Contact:** {{GRIEVANCE_CONTACT}}
- **Postal Address:** {{CORRESPONDENCE_ADDRESS}}

Please include your **Full Name**, **Contact Email/Phone**, **Receipt Number or Reference ID** (for donation/payment matters), and a clear summary of your concern. Never send card numbers, CVV codes, UPI PINs, or passwords.

## 4. Acknowledgement, Investigation & Resolution Process
1. **Acknowledgement (Operational Target):** Once official contact channels are active, {{FOUNDATION_NAME}} sets an internal operational target to acknowledge ordinary enquiries and complaints within **3 working days**. *(This is a service commitment target and not a statutory or legally binding deadline where external banking investigation is required.)*
2. **Investigation:** Relevant donation logs, payment gateway records, form entries, or programme coordinators are consulted objectively.
3. **Resolution & Communication:** A written response detailing findings and corrective action (such as receipt re-issuance, payment reconciliation, media removal, or refund review) is shared with the complainant.
4. **Escalation:** If a complainant is dissatisfied with an initial response, they may reply requesting review by the Foundation's senior governing trustees/authorised leadership at {{GRIEVANCE_CONTACT}}.

## 5. Safeguards & Privacy
All complaints and safeguarding reports are handled confidentially and logged responsibly without retaliation against good-faith complainants.`,
  },
  {
    docCode: 'SAN-POL-008',
    slug: 'cookie-policy',
    title: 'Cookie & Browser Storage Policy',
    shortDescription:
      'Transparent technical disclosure of what browser storage the website actually uses and confirmation of zero advertising trackers.',
    category: 'public_policy',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 8,
    requiredSettingKeys: ['contact_email', 'website_domain'],
    contentMarkdown: `# COOKIE & BROWSER STORAGE POLICY
**Organisation:** {{FOUNDATION_NAME}}  
**Website:** {{WEBSITE_URL}}  
**Status Note:** Draft based on technical audit of the current codebase; requires legal review before publication.

## 1. What Are Cookies & Browser Storage?
Cookies are small text files stored by a browser on your device. Modern web applications may also use browser \`localStorage\` or in-memory state to remember simple preferences (such as selected display language) or handle secure checkout sessions.

## 2. Actual Technologies Used on This Website (Code Audit Disclosure)
Based on an inspection of {{FOUNDATION_NAME}}'s website source code:
- **Essential Functional Storage (\`sf_lang\` in \`localStorage\`):** Used solely to remember whether you selected **English (EN)** or **Hindi (हिंदी)** so the site stays in your preferred language across visits.
- **Authentication Handling (Admin Console Only):** Administrator sessions use server-validated bearer tokens held strictly in browser memory during an active tab session and are **not** stored in persistent browser cookies or \`localStorage\`.
- **Payment Checkout Session Technologies:** When live payment gateway checkout (such as Razorpay) opens on \`/donate\`, the payment provider's own checkout scripts may set essential security/session cookies required by RBI/gateway rules to process the payment safely.
- **Analytics Cookies:** **Not currently installed.** This website does not use Google Analytics or third-party analytics trackers.
- **Advertising & Tracking Cookies:** **Not currently installed.** This website does not use Meta Pixel, Google Ads remarketing tags, or cross-site advertising cookies.

## 3. Why No Cookie Consent Pop-Up Banner Is Shown
Because {{FOUNDATION_NAME}} currently does not deploy non-essential analytics, advertising, or marketing tracking cookies, we do not display an intrusive consent banner. **If optional analytics or tracking tools are ever introduced in the future, this Cookie Policy will be updated and an appropriate opt-in consent preference mechanism will be implemented beforehand.**

## 4. Managing Browser Storage & Cookies
Visitors can view, block, or clear \`localStorage\` and cookies at any time through browser settings (Chrome, Firefox, Safari, Edge). Clearing site storage only resets your saved language choice back to the default (English).

## 5. Contact Information
Questions about website privacy or browser storage may be sent to **{{CONTACT_EMAIL}}**.`,
  },
  {
    docCode: 'SAN-POL-009',
    slug: 'volunteer-policy',
    title: 'Volunteer Policy & Code of Conduct',
    shortDescription:
      'Eligibility, application process, respectful conduct, child safety, photography rules, non-employment notice, and downloadable acknowledgement.',
    category: 'public_policy',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 9,
    requiredSettingKeys: ['contact_email', 'grievance_contact'],
    contentMarkdown: `# VOLUNTEER POLICY & CODE OF CONDUCT
**Organisation:** {{FOUNDATION_NAME}}  
**Status Note:** Draft pending administrator and legal review prior to adoption.

## 1. Purpose
Volunteers play a vital role in supporting {{FOUNDATION_NAME}}'s grassroots distribution drives, learning support, health camp coordination, and community outreach. This policy establishes clear expectations for dignity, safety, and accountability.

## 2. Non-Employment Clarification
**Voluntary participation with {{FOUNDATION_NAME}} is entirely unpaid and voluntary and does NOT create an employment, agency, partnership, or contractor relationship.** Volunteers are not entitled to salary, wages, statutory employment benefits, or guaranteed future employment unless separately agreed in a formal written employment contract signed by an authorised representative.

## 3. Eligibility & Application Process
- Individuals aged 18 or above may apply via the website Volunteer Form (\`/volunteer\`). (Minors under 18 may participate only in supervised educational/civic programmes with written parental/guardian consent and strict safeguarding supervision.)
- Applications are reviewed by the Foundation team based on programme requirements, city, availability, and suitability. Submission of an application does not guarantee placement.

## 4. Roles, Attendance & Availability
Approved volunteers receive task orientation from a programme coordinator. Volunteers are expected to honour committed schedules or notify coordinators promptly if unable to attend.

## 5. Core Code of Conduct
Every volunteer must uphold:
- **Respectful Behaviour & Dignity:** Treat beneficiaries, children, families, fellow volunteers, and staff with courtesy, empathy, and patience.
- **Non-Discrimination:** Never discriminate on the basis of caste, religion, gender, age, disability, language, economic background, or region.
- **Beneficiary Protection & Child Safety:** Comply strictly with {{FOUNDATION_NAME}}'s **Child Safeguarding Policy**, including prohibiting harsh discipline, unsupervised private interactions with children, or favouritism.
- **Photography & Privacy Restrictions:** Never capture or post photos, videos, or personal details of beneficiaries or children on personal social media without coordinator permission and verified consent under our **Photography, Video & Media Consent Policy**.
- **Confidentiality:** Keep beneficiary identities, medical details, donor records, and internal Foundation operational information strictly confidential.
- **Use of Organisational Identity:** Do not collect cash donations, issue unofficial receipts, make public promises, or represent {{FOUNDATION_NAME}} to media/authorities without written authorisation.
- **Health & Safety:** Follow field safety guidance and avoid participating while unwell with communicable symptoms.
- **Conflict of Interest:** Disclose any personal, commercial, or political interest that conflicts with impartial charitable service.

## 6. Misconduct & Termination of Participation
Any breach of conduct—especially disrespect toward beneficiaries, unauthorised fundraising, privacy violations, substance use during fieldwork, or safeguarding breaches—may result in immediate suspension or termination of volunteer participation and, where required by law, referral to authorities.

## 7. Reporting Concerns & Downloads
Volunteers experiencing or witnessing misconduct should report concerns promptly to **{{GRIEVANCE_CONTACT}}** or **{{CONTACT_EMAIL}}**.  
- **Downloadable Form:** Volunteer Code of Conduct Acknowledgement Template (\`SAN-TPL-006\`) and Volunteer Application Form (\`SAN-TPL-004\`) are available for download on this platform.`,
  },
  {
    docCode: 'SAN-POL-010',
    slug: 'child-safeguarding',
    title: 'Child Safeguarding & Child Protection Policy',
    shortDescription:
      'Mandatory protection standards for activities involving children, aligned with Indian child protection laws including the POCSO Act.',
    category: 'public_policy',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 10,
    requiredSettingKeys: ['grievance_contact', 'contact_email', 'office_address'],
    contentMarkdown: `# CHILD SAFEGUARDING & CHILD PROTECTION POLICY
**Organisation:** {{FOUNDATION_NAME}}  
**Status Note:** Draft prepared for mandatory review and adoption by the Foundation's governing body and qualified Indian legal counsel.

## 1. Purpose & Scope
Because {{FOUNDATION_NAME}} may support children through community education kits, nutrition drives, health outreach, and child-welfare initiatives, protecting every child from harm is an absolute priority. This policy applies to all trustees, office bearers, staff, volunteers, coordinators, photographers, and visitors participating in Foundation programmes.

## 2. Guiding Principles & Legal Context (India)
- **Best Interests of the Child:** Every decision affecting a child prioritises the child's safety, dignity, physical security, and emotional well-being.
- **Zero Tolerance for Abuse or Exploitation:** Physical abuse, emotional humiliation, neglect, child labour, sexual abuse, or commercial/online exploitation are strictly prohibited.
- **Applicable Legal Framework:** Foundation operations and safeguarding duties operate subject to Indian child protection legislation, including the **Protection of Children from Sexual Offences Act, 2012 (POCSO Act)**, the **Juvenile Justice (Care and Protection of Children) Act, 2015**, and related applicable laws.

## 3. Appropriate Adult-Child Interactions (Code of Behaviour)
All adults interacting with children during Foundation activities must:
- Ensure interactions occur in open, visible group spaces—never in isolated one-on-one rooms or unmonitored private locations
- Maintain respectful physical boundaries; corporal punishment or verbal intimidation is strictly banned
- Never exchange private personal phone numbers, private social media messages, or unsupervised gifts with child beneficiaries
- Refrain from publishing identifiable personal details (full name, home address, school details, health status) of any child

## 4. Photography, Recording & Guardian Consent
- No photographs or videos of children may be taken without explicit prior review by a programme coordinator and **documented consent from the child's parent or legal guardian** (and verbal assent from the child where appropriate).
- Humiliating, overly vulnerable, or sensationalised depictions of children are strictly forbidden.

## 5. Safe Screening, Training & Awareness
- Foundation leadership aims to orient all personnel and volunteers on this Child Safeguarding Policy prior to child-facing fieldwork.
- *Disclosure Note:* {{FOUNDATION_NAME}} does not claim formal police background verification or accredited safeguarding audits have been completed unless and until verified records are logged by the administration.

## 6. Safe Reporting & Immediate Safeguarding Response
1. **Immediate Action:** Anyone witnessing or suspecting harm, inappropriate conduct, or abuse involving a child must immediately ensure the child's physical safety and report the concern to the programme lead and **{{GRIEVANCE_CONTACT}}** / **{{CONTACT_EMAIL}}**.
2. **Mandatory Reporting & Referral:** Under applicable Indian law (including Section 19 of the POCSO Act), suspected sexual offences or serious harm against a child must be reported promptly to appropriate police authorities, Childline (**1098**), or the local Child Welfare Committee (CWC).
3. **Confidential Recordkeeping:** Safeguarding reports and actions are stored confidentially with restricted leadership access.

## 7. Policy Review
This policy shall be reviewed periodically by the governing body and updated in line with Indian statutory guidance.`,
  },
  {
    docCode: 'SAN-POL-011',
    slug: 'photo-consent',
    title: 'Photography, Video & Media Consent Policy',
    shortDescription:
      'Ethical documentation guidelines requiring dignified imagery, guardian consent for children, secure storage, and media removal rights.',
    category: 'public_policy',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 11,
    requiredSettingKeys: ['contact_email', 'grievance_contact'],
    contentMarkdown: `# PHOTOGRAPHY, VIDEO & MEDIA CONSENT POLICY
**Organisation:** {{FOUNDATION_NAME}}  
**Status Note:** Draft prepared for administrator and legal review prior to adoption.

## 1. Purpose of Capturing Photographs & Video
{{FOUNDATION_NAME}} documents field distribution drives, learning sessions, and medical outreach camps solely to show supporters genuine work carried out on the ground and maintain transparent programme reporting.

## 2. Where Media May Be Published
Approved photographs and videos may appear on {{WEBSITE_URL}} (including the Field Gallery and Campaign pages), Foundation reports, printed impact profiles, and verified social media channels (when configured).

## 3. Voluntary, Informed Beneficiary Consent
- Participation in photographs or video interviews is **completely voluntary**. Refusing photography never affects a family's or individual's access to charitable support.
- Consent must be explained in simple local language (such as Hindi or regional dialect) before capture using our **Photo, Video & Story Consent Form (\`SAN-TPL-013\`)**.

## 4. Additional Safeguards for Children
Identifiable images or videos of children under 18 require **documented consent from a parent or legal guardian** and safeguarding review. Children's sensitive personal details, home addresses, or school locations must never accompany public photos.

## 5. Dignified Representation & Prohibition on Humiliating Images
- Photographs must portray individuals and communities with dignity, agency, and respect.
- **Strictly Prohibited:** Humiliating, distressing, exploitative images, unverified stories, staged emergencies, or fabricated testimonials.

## 6. Withdrawal of Consent & Media Removal
Any beneficiary, parent/guardian, or volunteer depicted in Foundation media may request withdrawal of consent at any time by contacting **{{CONTACT_EMAIL}}** or **{{GRIEVANCE_CONTACT}}**. Upon verification of the request, {{FOUNDATION_NAME}} will remove the photograph/video from its website and active social channels as promptly as reasonably possible.

## 7. Secure Storage & Access Control
Unpublished raw media and signed consent forms are stored securely with restricted administrative access and are never sold or licensed for commercial advertising.`,
  },
  {
    docCode: 'SAN-POL-012',
    slug: 'receipt-policy',
    title: 'Donation Receipt & Acknowledgement Policy',
    shortDescription:
      'Explains verified receipt issuance, numbering (SF-YYYYMMDD-...), tax-exemption neutrality, corrections, and failed/refunded transactions.',
    category: 'public_policy',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 12,
    requiredSettingKeys: ['contact_email', 'registration_number', 'legal_structure'],
    contentMarkdown: `# DONATION RECEIPT & ACKNOWLEDGEMENT POLICY
**Organisation:** {{FOUNDATION_NAME}}  
**Registration & Tax Note:** {{REGISTRATION_NUMBER}} · {{STATUS_80G}}  
**Status Note:** Draft prepared for administrator and chartered accountant / legal review.

## 1. Purpose of Donation Receipts
Every Donation Receipt issued by {{FOUNDATION_NAME}} serves as an official record confirming that a voluntary financial contribution was verified and recorded in the Foundation's ledger.

## 2. Payment Verification Requirement & Numbering
- Receipts are issued **only** after payment verification succeeds. Pending, incomplete, or failed transactions do **not** receive an active verified receipt.
- Each donation is assigned a unique traceable receipt reference following the system format **\`SF-YYYYMMDD-XXXXXX\`**.

## 3. Contents of a Receipt
Verified receipts display:
- Official Foundation Name ({{FOUNDATION_NAME}}) and verified registration summary (if published)
- Receipt Number & Verification Status (**Verified**)
- Donation Date & Time
- Donor's Full Name (even when the donor selected public anonymity on the website)
- Verified Contribution Amount in Indian Rupees (₹)
- Designated Campaign or General Charitable Fund
- Payment Gateway Transaction Reference and Payment Method
- Neutral Tax Status Disclosure

## 4. Tax Exemption & 80G Clarification
**A Donation Receipt acknowledges a verified contribution and does NOT automatically establish tax-deductibility under Section 80G of the Income Tax Act, 1961.**  
Current configured 80G status: **{{STATUS_80G}}**. Unless valid 80G approval is verified and recorded in Foundation settings, receipts carry the neutral title **DONATION RECEIPT** and do not print 80G claim text or registration numbers.

## 5. Receipt Downloads, Email Delivery & Missing Receipts
- Donors can immediately view and download their receipt from the confirmation page (\`/donate/success\`) after payment verification.
- *Email Delivery Note:* Automated outbound email sending is pending mail-server integration; until enabled, donors should download/save their receipt directly on the confirmation screen or contact **{{CONTACT_EMAIL}}** with their reference ID.

## 6. Corrections, Duplicates, Cancelled & Refunded Donations
- If a spelling correction (such as donor name) is required, please write to **{{CONTACT_EMAIL}}**.
- If a verified donation is later refunded under exceptional review, the receipt record is marked **Refunded** in administrative ledgers so it cannot be misrepresented for accounting or tax claims.`,
  },
  {
    docCode: 'SAN-POL-013',
    slug: 'data-retention',
    title: 'Data Retention & Information Management Policy',
    shortDescription:
      'Configurable retention categories covering donor ledgers, receipts, volunteer records, safeguarding files, backups, and legal preservation.',
    category: 'public_policy',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 13,
    requiredSettingKeys: ['contact_email', 'office_address'],
    contentMarkdown: `# DATA RETENTION & INFORMATION MANAGEMENT POLICY
**Organisation:** {{FOUNDATION_NAME}}  
**Status Note:** Draft prepared for review by Foundation administrators and qualified Indian chartered accountant / legal advisors to verify statutory accounting retention schedules.

## 1. Purpose
This policy defines structured categories for retaining, safeguarding, archiving, and securely disposing of personal, financial, and operational records held by {{FOUNDATION_NAME}}.

## 2. Configurable Retention Categories
Because exact retention periods depend on Indian income-tax, charitable trust/society/company statutes, and operational needs, the Foundation maintains configurable categories subject to professional accounting review:

| Record Category | Scope of Records | Governing Retention Basis |
|---|---|---|
| **Donation & Accounting Records** | Donors, donation ledgers, receipts, transaction refs, webhook logs | Retained in accordance with Indian Income Tax Act, charitable trust accounting, and audit preservation requirements (subject to CA verification) |
| **Statutory & Governance Files** | Trust deed/MOA, PAN, registrations, audit logs | Retained permanently or for duration of entity existence and statutory lookback periods |
| **Consent & Safeguarding Records** | Photo/video consents, safeguarding incident logs | Retained for duration of media publication plus applicable legal limitation / child protection periods |
| **Volunteer Applications** | Volunteer submissions & status history | Retained while active or under review; inactive/archived entries reviewed periodically for deletion |
| **Contact & Grievance Enquiries** | Public enquiries, refund review correspondence | Retained until resolution plus reasonable operational/dispute audit period |
| **Technical & Security Logs** | IP rate-limit counters, admin session logs | Short-term operational security window; expired admin sessions purged automatically |
| **Uploaded Media** | Gallery photographs and campaign assets | Retained while published or archived; deleted upon approved consent withdrawal where practicable |

## 3. Legal Preservation Overriding Erasure Requests
Under Indian financial, tax, and regulatory rules, **{{FOUNDATION_NAME}} cannot delete verified donation transaction ledgers or issued receipts merely upon a donor's erasure request where statutory preservation is legally required.** Every privacy deletion request will be assessed carefully against applicable law (including DPDPA exceptions for legal compliance) and responded to transparently.

## 4. Access Restrictions, Backups & Secure Deletion
- Confidential donor details, PAN entries, statutory certificates, and audit logs are accessible strictly to authenticated administrators according to assigned role permissions.
- Database backups must remain access-controlled. When non-statutory records expire, records are permanently deleted from active tables.

## 5. Contact
Retention and data management enquiries may be directed to **{{CONTACT_EMAIL}}**.`,
  },
  {
    docCode: 'SAN-POL-014',
    slug: 'accessibility',
    title: 'Website Accessibility Statement',
    shortDescription:
      'Describes accessible design choices (bilingual Hindi/English, keyboard navigation, contrast, mobile targets, reduced motion) and issue reporting.',
    category: 'public_policy',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 14,
    requiredSettingKeys: ['contact_email', 'contact_phone'],
    contentMarkdown: `# WEBSITE ACCESSIBILITY STATEMENT
**Organisation:** {{FOUNDATION_NAME}}  
**Website:** {{WEBSITE_URL}}  
**Status Note:** Draft describing implemented usability practices; {{FOUNDATION_NAME}} does not claim formal third-party WCAG certification unless externally audited.

## 1. Commitment to Accessible Design
{{FOUNDATION_NAME}} aims to make charitable information and online giving clear and usable for visitors across urban and rural India, including first-time online donors, Hindi speakers, older adults, and users on modest Android smartphones or slower networks.

## 2. Implemented Accessibility & Usability Practices
- **Bilingual Support:** Seamless switching between **English** and **Hindi (हिंदी)** with \`Noto Sans Devanagari\` font support.
- **Readable Typography & Hierarchy:** Clear sans-serif and serif type scale with restrained line lengths and plain-language labels.
- **Mobile Usability & Touch Targets:** Responsive single-column mobile layout from \`360px\` upward, zero horizontal scrolling, and minimum \`44px\` interactive button heights.
- **Keyboard Navigation & Focus States:** Logical tab order, keyboard-accessible FAQ accordions and gallery lightbox (\`Escape\` / Arrow keys), and visible focus outlines.
- **Colour Contrast:** High-contrast dark ink (\`#1C1917\`) on warm ivory (\`#FAF7F2\`) / white (\`#FFFFFF\`) surfaces, avoiding unreadable pastel text.
- **Image Descriptions & Fallbacks:** Meaningful \`alt\` text on photographs and graceful image-load fallback states.
- **Form Accessibility:** Explicitly paired \`<label>\` elements, inline error announcements (\`role="alert"\`), and numeric/tel/email input keyboards on mobile.
- **Reduced Motion:** CSS \`prefers-reduced-motion: reduce\` support disables transitions and animations automatically when requested by the user's device.

## 3. Ongoing Testing & Limitations
Internal code and responsive layout checks are performed on updates, though formal third-party assistive-technology certification has not been conducted. Uploaded external media or newly added PDFs should also be checked regularly for readability.

## 4. Report an Accessibility Problem
If you encounter difficulty navigating any page, reading a document, or completing a donation, please contact us at **{{CONTACT_EMAIL}}** or **{{CONTACT_PHONE}}** so we can assist you directly and improve the experience.`,
  },
];

// =============================================================================
// 13 ORGANISATIONAL & DONOR TEMPLATES
// =============================================================================
export const TEMPLATE_SEEDS: DocumentSeed[] = [
  {
    docCode: 'SAN-TPL-001',
    slug: 'foundation-profile',
    title: 'Foundation Profile (Official Organisational Overview)',
    shortDescription:
      'Formal profile document containing verified Foundation identity, mission, vision, areas of work, governance, and contact summary.',
    category: 'template',
    defaultStatus: 'needs_information',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 101,
    requiredSettingKeys: ['legal_structure', 'registration_number', 'contact_email', 'office_address'],
    contentMarkdown: `# FOUNDATION PROFILE
**{{FOUNDATION_NAME}}**  
*Compassion in Action. Accountability in Service.*

## 1. Organisational Snapshot
- **Official Name:** {{FOUNDATION_NAME}}
- **Legal Structure:** {{LEGAL_STRUCTURE}}
- **Registration Reference:** {{REGISTRATION_NUMBER}}
- **12A / 12AB Status:** {{STATUS_12A_12AB}}
- **80G Status:** {{STATUS_80G}}
- **FCRA Status:** {{STATUS_FCRA}}
- **Website:** {{WEBSITE_URL}}

## 2. Introduction
{{FOUNDATION_NAME}} is an Indian charitable organisation dedicated to transparent, community-rooted social welfare across foundational education, essential household nutrition, primary healthcare outreach, women's livelihood skills, and community resilience.

## 3. Purpose, Mission & Vision
- **Mission:** To advance dignified access to education, essential nourishment, primary health support, and community welfare through transparent and accountable charitable work.
- **Vision:** A compassionate, self-reliant society where vulnerable families and children receive dependable support without barriers.

## 4. Primary Areas of Work
1. **Education & School Supplies:** Notebooks, stationery kits, and community study-group essentials.
2. **Food & Nutrition Distribution:** Dry ration kits containing staple grains, pulses, and cooking necessities.
3. **Primary Healthcare Outreach:** Community medical screening camps and preventive care guidance.
4. **Women Empowerment:** Tailoring cooperatives and practical livelihood skills.
5. **Child Welfare & Safety:** Supportive learning spaces governed by strict child safeguarding rules.
6. **Community Development:** Grassroots civic relief and volunteer mobilisation.

## 5. Community Approach & Governance
- **Factual Reporting:** Campaign fundraising progress and impact metrics reflect verified records only.
- **Donor Trust:** Automated digital Donation Receipts with traceable order/payment references.
- **Governing Oversight:** Managed by authorised trustees/office bearers under documented financial and safeguarding policies.

## 6. Official Contact Information
- **Registered Office:** {{REGISTERED_ADDRESS}}
- **Correspondence Address:** {{CORRESPONDENCE_ADDRESS}}
- **Email:** {{CONTACT_EMAIL}}
- **Phone:** {{CONTACT_PHONE}} ({{CONTACT_HOURS}})`,
  },
  {
    docCode: 'SAN-TPL-002',
    slug: 'donor-acknowledgement-letter',
    title: 'Donor Acknowledgement Letter (Template)',
    shortDescription: 'Formal gratitude letter from Sanwariya Foundation acknowledging a supporter contribution.',
    category: 'template',
    defaultStatus: 'draft',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 102,
    requiredSettingKeys: ['contact_email', 'office_address', 'authorised_signatory'],
    contentMarkdown: `# DONOR ACKNOWLEDGEMENT LETTER
**{{FOUNDATION_NAME}}**  
Registered Office: {{REGISTERED_ADDRESS}}  
Website: {{WEBSITE_URL}} | Email: {{CONTACT_EMAIL}}

---

**Date:** [Enter Date]  
**Reference / Receipt No.:** [Enter Receipt Number e.g. SF-YYYYMMDD-XXXXXX]

**To,**  
**[Donor Full Name]**  
[Donor City / Address]  
[Donor Email]

**Subject:** Heartfelt Appreciation for Your Support to {{FOUNDATION_NAME}}

Dear **[Donor Full Name]**,

On behalf of {{FOUNDATION_NAME}}, thank you sincerely for your generous contribution of **₹[Amount]** towards **[Campaign Name / General Charitable Fund]**, received and verified on **[Date]**.

Support from thoughtful contributors like you enables us to organise practical community work—delivering essential food kits, educational materials, and primary health outreach to families who need dependable support.

We remain committed to transparency and careful stewardship of every rupee entrusted to us. Your official **DONATION RECEIPT** (\`[Receipt Number]\`) records this transaction for your personal files.

*Tax Note:* {{TAX_EXEMPTION_NOTE}}

Thank you once again for standing with our community efforts. If you have any questions about this acknowledgement or our ongoing work, please reach us at **{{CONTACT_EMAIL}}**.

With gratitude,

**[Signature / Seal]**  
**{{AUTHORISED_SIGNATORY}}**  
{{FOUNDATION_NAME}}`,
  },
  {
    docCode: 'SAN-TPL-003',
    slug: 'donation-confirmation-letter',
    title: 'Donation Confirmation Letter (Template)',
    shortDescription: 'Structured formal confirmation letter verifying a recorded donation and transaction IDs.',
    category: 'template',
    defaultStatus: 'draft',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 103,
    requiredSettingKeys: ['registration_number', 'contact_email', 'authorised_signatory'],
    contentMarkdown: `# DONATION CONFIRMATION LETTER
**{{FOUNDATION_NAME}}**  
Registration Info: {{REGISTRATION_NUMBER}} | Website: {{WEBSITE_URL}}

---

**Issue Date:** [DD/MM/YYYY]  
**Receipt Number:** [SF-YYYYMMDD-XXXXXX]

**To Whomsoever It May Concern / To Donor:**

This is to formally confirm that {{FOUNDATION_NAME}} has received and verified a voluntary charitable contribution with the following recorded particulars:

- **Donor Name:** [Donor Full Name]
- **Donor Email / Phone:** [Email / Phone]
- **Contribution Amount:** INR ₹[Amount] (Rupees [Amount in Words] Only)
- **Designated Purpose / Campaign:** [Campaign Title or General Charitable Fund]
- **Payment Mode & Reference:** [UPI / NetBanking / Card — Gateway Payment ID]
- **Date of Verification:** [Verified Date & Time]
- **Ledger Verification Status:** Verified

**Statutory & Tax Disclosure:**  
- **12A / 12AB Status:** {{STATUS_12A_12AB}}  
- **80G Status:** {{STATUS_80G}}  
- {{TAX_EXEMPTION_NOTE}}

For verification queries, please contact **{{CONTACT_EMAIL}}** quoting Receipt Number **[SF-YYYYMMDD-XXXXXX]**.

For **{{FOUNDATION_NAME}}**,

**{{AUTHORISED_SIGNATORY}}**  
Registered Address: {{REGISTERED_ADDRESS}}`,
  },
  {
    docCode: 'SAN-TPL-004',
    slug: 'volunteer-application-form',
    title: 'Volunteer Application Form (Downloadable Printable Form)',
    shortDescription: 'Standard offline/printable volunteer registration form matching online portal fields and safeguarding declarations.',
    category: 'template',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 104,
    requiredSettingKeys: ['contact_email', 'office_address'],
    contentMarkdown: `# VOLUNTEER APPLICATION FORM
**{{FOUNDATION_NAME}}**  
Website: {{WEBSITE_URL}} | Email: {{CONTACT_EMAIL}} | Phone: {{CONTACT_PHONE}}

---

### 1. Personal Details
- **Full Name:** ____________________________________________________
- **Date of Birth / Age (must be 18+ unless guardian-consented):** ____________________
- **Mobile Number:** _________________________________________________
- **Email Address:** _________________________________________________
- **City & State:** __________________________________________________
- **Residential Address:** _____________________________________________

### 2. Preferred Areas of Service (Tick applicable)
- [ ] Education & Learning Support
- [ ] Food & Nutrition Distribution
- [ ] Primary Health Camp Coordination
- [ ] Women's Livelihood Workshops
- [ ] Community Outreach & Logistics

### 3. Availability & Background
- **Availability:** [ ] Weekends  [ ] Weekdays  [ ] Event-Based / Flexible
- **Languages Spoken:** _______________________________________________
- **Relevant Skills / Experience:** _____________________________________

### 4. Emergency Contact
- **Emergency Contact Name & Relationship:** _______________________________
- **Emergency Phone Number:** __________________________________________

### 5. Applicant Declaration
I confirm that the details provided above are true. I understand that volunteering with {{FOUNDATION_NAME}} is strictly unpaid and voluntary and creates **no employment, salary, or contractual benefit entitlement**. I agree to abide by the **Volunteer Code of Conduct** and **Child Safeguarding Policy** (available at {{WEBSITE_URL}}/volunteer-policy).

- **Applicant Signature:** ________________________  **Date:** ______________
- **Coordinator Review Status:** [ ] New  [ ] Reviewed  [ ] Approved  [ ] Archived`,
  },
  {
    docCode: 'SAN-TPL-005',
    slug: 'volunteer-participation-letter',
    title: 'Volunteer Participation / Association Letter (Template)',
    shortDescription: 'Editable template confirming unpaid voluntary association without any employment or salary guarantee.',
    category: 'template',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: false,
    sortOrder: 105,
    requiredSettingKeys: ['authorised_signatory', 'contact_email', 'office_address'],
    contentMarkdown: `# VOLUNTEER PARTICIPATION LETTER (NON-EMPLOYMENT)
**{{FOUNDATION_NAME}}**  
Address: {{REGISTERED_ADDRESS}} | Contact: {{CONTACT_EMAIL}}

---

**Date:** [DD/MM/YYYY]  
**Volunteer Reference:** [SF-VOL-YYYY-XXXX]

**To,**  
**[Volunteer Full Name]**  
[City / Contact Details]

**Subject:** Confirmation of Unpaid Voluntary Participation with {{FOUNDATION_NAME}}

Dear **[Volunteer Full Name]**,

We are pleased to welcome you as an unpaid community volunteer with **{{FOUNDATION_NAME}}** for the initiative **[Programme / Campaign Name]** starting **[Start Date]** until **[End Date / Ongoing]**.

### Key Understanding of Voluntary Association
1. **Nature of Role:** Your participation is purely voluntary, community-minded, and unpaid. **This letter does NOT constitute an offer of employment, agency, or paid consultancy, nor does it guarantee any salary, stipend, allowances, or future employment.**
2. **Expected Activities:** [Briefly list supervised outreach or logistics support duties].
3. **Mandatory Standards:** Your participation is subject to strict adherence to {{FOUNDATION_NAME}}'s **Volunteer Code of Conduct**, **Child Safeguarding Policy**, and **Photography & Media Consent Policy**. You are not authorised to collect funds or make external commitments on behalf of the Foundation without written permission.
4. **Termination:** Either you or {{FOUNDATION_NAME}} may conclude this voluntary association at any time with mutual notice or immediately upon policy breach.

We deeply appreciate your willingness to serve alongside our community team.

For **{{FOUNDATION_NAME}}**,  
**{{AUTHORISED_SIGNATORY}}**

**Volunteer Acceptance:** I acknowledge and accept these voluntary participation terms.  
Signature: ______________________  Date: ____________`,
  },
  {
    docCode: 'SAN-TPL-006',
    slug: 'volunteer-conduct-acknowledgement',
    title: 'Volunteer Code of Conduct Acknowledgement Form',
    shortDescription: 'Downloadable sign-off form confirming that a volunteer has read and agrees to the Code of Conduct and Child Safeguarding rules.',
    category: 'template',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 106,
    requiredSettingKeys: ['contact_email', 'grievance_contact'],
    contentMarkdown: `# VOLUNTEER CODE OF CONDUCT ACKNOWLEDGEMENT FORM
**{{FOUNDATION_NAME}}**  
Website: {{WEBSITE_URL}} | Grievance Contact: {{GRIEVANCE_CONTACT}}

---

I, **[Volunteer Full Name]**, confirm that I have received, read, and understood the following policies of **{{FOUNDATION_NAME}}**:
1. **Volunteer Policy & Code of Conduct** (\`/volunteer-policy\`)
2. **Child Safeguarding & Child Protection Policy** (\`/child-safeguarding\`)
3. **Photography, Video & Media Consent Policy** (\`/photo-consent\`)

### Specific Undertakings
By signing below, I explicitly agree that:
- My participation is strictly **voluntary and unpaid** and creates no employment relationship.
- I will treat all beneficiaries, children, families, and colleagues with dignity and without discrimination.
- I will strictly follow child protection boundaries and report any safeguarding concern immediately to **{{GRIEVANCE_CONTACT}}** / **{{CONTACT_EMAIL}}**.
- I will **not** take or share photos/videos of beneficiaries or children on personal accounts without authorised guardian consent and Foundation permission.
- I will **not** handle donations, issue unofficial receipts, or misuse the {{FOUNDATION_NAME}} name.

**Volunteer Details & Signature**
- **Full Name:** ____________________________________________________
- **Phone & Email:** _________________________________________________
- **City / Assigned Drive:** ___________________________________________
- **Signature:** ____________________________  **Date:** ________________`,
  },
  {
    docCode: 'SAN-TPL-007',
    slug: 'partnership-proposal-template',
    title: 'Partnership Proposal Template',
    shortDescription: 'Structured collaboration proposal for schools, clinics, civic associations, and institutional partners.',
    category: 'template',
    defaultStatus: 'draft',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 107,
    requiredSettingKeys: ['contact_email', 'contact_phone', 'office_address', 'legal_structure'],
    contentMarkdown: `# PARTNERSHIP PROPOSAL TEMPLATE
**{{FOUNDATION_NAME}}**  
Legal Structure: {{LEGAL_STRUCTURE}} | Registration: {{REGISTRATION_NUMBER}}  
Registered Address: {{REGISTERED_ADDRESS}}  
Contact: {{CONTACT_EMAIL}} | {{CONTACT_PHONE}} | {{WEBSITE_URL}}

---

**Prepared For:** [Partner Organisation / Institution Name]  
**Date:** [DD/MM/YYYY]  
**Proposal Title:** [e.g., Community Nutrition & School Supplies Partnership]

## 1. About {{FOUNDATION_NAME}}
{{FOUNDATION_NAME}} works across community education, nutrition relief, primary health camps, and livelihood support with transparent recordkeeping and verifiable progress tracking.

## 2. Purpose of Proposed Collaboration
[Describe the shared local community need and clear charitable objective—avoid exaggerated claims.]

## 3. Proposed Activities & Responsibilities
- **Role of {{FOUNDATION_NAME}}:** [e.g., Community outreach, logistics coordination, safeguarding compliance, and field documentation].
- **Role of Partner Organisation:** [e.g., Venue support, medical volunteers, in-kind supplies, or institutional sponsorship].

## 4. Reporting, Safeguarding & Transparency
All joint activities adhere strictly to {{FOUNDATION_NAME}}'s **Child Safeguarding Policy**, **Photography Consent Policy**, and **Transparency Policy**. Financial contributions (where applicable) receive verified receipts and factual post-activity Field Reports.

## 5. Statutory Clarifications
- **12A / 12AB Status:** {{STATUS_12A_12AB}}
- **80G Status:** {{STATUS_80G}}
- **FCRA Status:** {{STATUS_FCRA}}

## 6. Next Steps & Contact
For review and formal MoU discussion, please contact **{{AUTHORISED_SIGNATORY}}** at **{{CONTACT_EMAIL}}**.`,
  },
  {
    docCode: 'SAN-TPL-008',
    slug: 'corporate-donation-enquiry-template',
    title: 'Corporate Contribution Enquiry & Brief Template',
    shortDescription: 'Professional template for corporate supporters without fabricating CSR Section 135 or tax eligibility claims.',
    category: 'template',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: false,
    sortOrder: 108,
    requiredSettingKeys: ['legal_structure', 'registration_number', 'contact_email', 'office_address'],
    contentMarkdown: `# CORPORATE CONTRIBUTION ENQUIRY TEMPLATE
**{{FOUNDATION_NAME}}**  
Legal Structure: {{LEGAL_STRUCTURE}} | Registration: {{REGISTRATION_NUMBER}}  
Website: {{WEBSITE_URL}} | Email: {{CONTACT_EMAIL}}

---

### IMPORTANT STATUTORY NOTICE
**{{FOUNDATION_NAME}} does NOT represent itself as CSR-eligible under Section 135 of the Companies Act, 2013 or CSR-1 registered unless verified statutory CSR registration and MCA filings are officially completed and attached.** Corporate contributors must independently verify applicability with their company secretarial / CA advisors.

## 1. Corporate Contributor Information
- **Company Legal Name:** [Company Name]
- **Contact Person & Designation:** [Name, Title]
- **Official Email & Phone:** [Email, Phone]
- **Registered Office / City:** [Address]

## 2. Area of Charitable Interest
- [ ] Community Nutrition & Dry Ration Kits
- [ ] Children's School Supplies & Learning Support
- [ ] Primary Health Outreach & Screening Camps
- [ ] Women's Vocational Skill Workshops
- [ ] General Charitable Fund

## 3. Statutory Status Disclosure (Current Project State)
- **Entity Legal Structure:** {{LEGAL_STRUCTURE}}
- **Registration Summary:** {{REGISTRATION_NUMBER}}
- **12A / 12AB Status:** {{STATUS_12A_12AB}}
- **80G Status:** {{STATUS_80G}}
- **FCRA Status (Foreign Funds):** {{STATUS_FCRA}} *(Foreign funds are not solicited unless valid FCRA registration exists.)*

## 4. Reporting & Acknowledgement
Verified contributions receive official numbered receipts and factual campaign progress summaries. Please send completed corporate enquiries to **{{CONTACT_EMAIL}}**.`,
  },
  {
    docCode: 'SAN-TPL-009',
    slug: 'field-activity-report-template',
    title: 'Field Activity Report Template',
    shortDescription: 'Standard factual post-drive field report covering location, verified counts, supplies distributed, and coordinator sign-off.',
    category: 'template',
    defaultStatus: 'draft',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 109,
    requiredSettingKeys: ['contact_email', 'authorised_signatory'],
    contentMarkdown: `# FIELD ACTIVITY REPORT TEMPLATE
**{{FOUNDATION_NAME}}**  
Website: {{WEBSITE_URL}} | Contact: {{CONTACT_EMAIL}}

---

## 1. Activity Identification
- **Activity Name:** [Enter Specific Drive / Camp Name]
- **Activity Date:** [DD/MM/YYYY]
- **Location / Village / Ward / District:** [Enter Exact Location]
- **Linked Campaign:** [Exact Campaign Name or General Fund]
- **Responsible Coordinator:** [Coordinator Full Name & Role]
- **Verification Status:** [ ] Draft  [ ] Pending Verification  [ ] Verified by Admin

## 2. Purpose of Activity
[State concisely what community need was addressed and how beneficiaries were identified.]

## 3. Verified Reach & Materials Distributed
*(Record ONLY actual counted figures—do not estimate or round upward without evidence.)*
- **Actual Participants / Beneficiaries Reached:** [Number, or "Not Counted"]
- **Materials / Kits Distributed:**
  - Item 1: [e.g., Dry Ration Kits — Exact Quantity]
  - Item 2: [e.g., Notebook & Stationery Sets — Exact Quantity]
- **Volunteers Participating:** [Count]

## 4. Photographic & Consent Evidence
- **Photos Captured?** [ ] Yes  [ ] No
- **Signed Media Consents Collected (especially for children)?** [ ] Yes (Filed)  [ ] Not Applicable
- **Gallery Reference IDs:** [Enter uploaded Gallery IDs if published]

## 5. Coordinator Observations & Sign-Off
[Note logistical learnings, community feedback, or follow-up requirements.]

**Submitted By:** ______________________  **Verified By:** {{AUTHORISED_SIGNATORY}}  **Date:** __________`,
  },
  {
    docCode: 'SAN-TPL-010',
    slug: 'donation-collection-report-template',
    title: 'Donation Collection Report Template (Live Verified Ledger Summary)',
    shortDescription: 'Structured financial collection report populated directly from verified database transaction records.',
    category: 'template',
    defaultStatus: 'draft',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 110,
    requiredSettingKeys: ['registration_number', 'authorised_signatory'],
    contentMarkdown: `# DONATION COLLECTION REPORT
**{{FOUNDATION_NAME}}**  
Registration Info: {{REGISTRATION_NUMBER}} | Generated On: {{REPORT_GENERATED_AT}}

---

## 1. Reporting Period & Source
- **Reporting Period:** All Recorded Ledger History up to {{REPORT_GENERATED_AT}}
- **Data Source:** Live SQLite Transaction Ledger (\`donations\` & \`campaigns\` tables — server-verified entries only)

## 2. Collection Summary (Verified Database Figures)
- **Total Verified Donations Collected:** {{LIVE_TOTAL_VERIFIED_INR}}
- **Number of Verified Donations:** {{LIVE_VERIFIED_COUNT}}
- **Pending Transactions (Not Included Above):** {{LIVE_PENDING_COUNT}}
- **Refunded Donations Total:** {{LIVE_REFUNDED_INR}} ({{LIVE_REFUNDED_COUNT}} records)
- **Net Verified Collection:** {{LIVE_NET_COLLECTION_INR}}

## 3. Campaign-Wise Verified Collections
{{LIVE_CAMPAIGN_TABLE}}

## 4. Verification & Accounting Notes
1. Pending and failed payment attempts are excluded from net collections.
2. Any reconciliation adjustments are logged in the protected Security & Audit Log.
3. This internal summary assists trustees and chartered accountants with periodic reconciliation.

**Prepared Date:** {{REPORT_GENERATED_AT}}  
**Reviewing Authority:** {{AUTHORISED_SIGNATORY}}`,
  },
  {
    docCode: 'SAN-TPL-011',
    slug: 'official-letterhead-template',
    title: 'Official Letterhead Template',
    shortDescription: 'Clean A4 printable official letterhead displaying only verified Foundation identity, address, and contact details.',
    category: 'template',
    defaultStatus: 'needs_information',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 111,
    requiredSettingKeys: ['office_address', 'contact_email', 'contact_phone', 'website_domain', 'registration_number'],
    contentMarkdown: `# {{FOUNDATION_NAME}}
*Together for a Better Tomorrow*

**Registered Office:** {{REGISTERED_ADDRESS}}  
**Correspondence Address:** {{CORRESPONDENCE_ADDRESS}}  
**Registration Details:** {{REGISTRATION_NUMBER}}  
**Website:** {{WEBSITE_URL}} | **Email:** {{CONTACT_EMAIL}} | **Phone:** {{CONTACT_PHONE}}

---

**Ref. No.:** SF/[Year]/[Ref]  
**Date:** [DD Month YYYY]

**To,**  
[Recipient Name / Designation]  
[Organisation / Address]

**Subject:** [Clear Subject Line]

Dear [Recipient Name],

[Enter formal letter body here. Ensure all factual figures, programme dates, and tax disclosures match verified Foundation records. Do not insert unverified 80G, 12AB, FCRA, or CSR claims.]

Yours sincerely,

**[Signature]**  
**{{AUTHORISED_SIGNATORY}}**  
{{FOUNDATION_NAME}}  

---
*Note: {{TAX_EXEMPTION_NOTE}}*`,
  },
  {
    docCode: 'SAN-TPL-012',
    slug: 'official-email-signature-template',
    title: 'Official Email Signature Template',
    shortDescription: 'Standardised official email signature for authorised Sanwariya Foundation personnel and coordinators.',
    category: 'template',
    defaultStatus: 'needs_information',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 112,
    requiredSettingKeys: ['contact_email', 'contact_phone', 'website_domain', 'office_address'],
    contentMarkdown: `# OFFICIAL EMAIL SIGNATURE TEMPLATE

---

Warm regards,

**[Full Name]**  
**[Role / Designation]** | **{{FOUNDATION_NAME}}**  
*Together for a Better Tomorrow*  
Phone: {{CONTACT_PHONE}}  
Email: {{CONTACT_EMAIL}}  
Website: {{WEBSITE_URL}}  
Address: {{REGISTERED_ADDRESS}}  
Official Logo (HTML Email Header / Footer Image): {{OFFICIAL_LOGO_URL}} *(Use crisp \`alt="Sanwariya Foundation — Together for a Better Tomorrow"\` fallback text when external images are blocked by email clients.)*

---
*Privacy & Confidentiality Notice:* This email is sent on behalf of {{FOUNDATION_NAME}}. Never share your card number, CVV, UPI PIN, OTP, or password by email. Official donation privacy and grievance policies are available at {{WEBSITE_URL}}/policies.`,
  },
  {
    docCode: 'SAN-TPL-013',
    slug: 'photo-video-consent-form',
    title: 'Beneficiary / Parent-Guardian Photo, Video & Story Consent Form',
    shortDescription: 'Separate downloadable consent form required prior to publishing identifiable images or stories of beneficiaries or children.',
    category: 'template',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: true,
    sortOrder: 113,
    requiredSettingKeys: ['contact_email', 'grievance_contact'],
    contentMarkdown: `# PHOTO, VIDEO & STORY CONSENT FORM
**{{FOUNDATION_NAME}}**  
Website: {{WEBSITE_URL}} | Email: {{CONTACT_EMAIL}} | Grievance Desk: {{GRIEVANCE_CONTACT}}

---

### 1. Participant / Subject Information
- **Full Name of Participant:** _________________________________________
- **Age Group:** [ ] Adult (18 years or above)   [ ] Child / Minor (Under 18 — Parent/Guardian consent MANDATORY)
- **Village / City & State:** ___________________________________________
- **Programme / Camp Name & Date:** ___________________________________

### 2. Purpose Explained in Plain Language
I understand that {{FOUNDATION_NAME}} wishes to take photographs, video clips, or short real-life quotes documenting this charitable activity for publication on:
- [ ] {{FOUNDATION_NAME}} Official Website & Field Gallery
- [ ] Printed Foundation Profiles & Impact Reports
- [ ] Official Foundation Social Media Pages

I confirm that:
1. Participation is **strictly voluntary**. Refusing permission will **not** affect receiving any assistance or services.
2. No humiliating or disrespectful imagery will be published.
3. I may withdraw this consent later by contacting **{{CONTACT_EMAIL}}** or **{{GRIEVANCE_CONTACT}}**, and the Foundation will remove published copies as promptly as reasonably possible.

### 3. Consent Sign-Off
- **If Participant is 18+:**  
  Signature / Thumb Impression: ____________________  Date: ______________
- **If Participant is Under 18 (MANDATORY Parent / Legal Guardian Consent):**  
  Parent / Guardian Full Name: _________________________________________  
  Relationship to Child: ________________________________________________  
  Contact Phone (optional): _____________________________________________  
  Parent / Guardian Signature / Thumb Impression: _________________________  Date: ______________

### 4. Foundation Coordinator Verification
- **Coordinator / Photographer Name:** ___________________________________
- **Consent Explained In Language:** [ ] Hindi  [ ] English  [ ] Other: __________`,
  },
];

// =============================================================================
// 11 DONOR & COMMUNITY EMAIL TEMPLATES
// =============================================================================
export const EMAIL_TEMPLATE_SEEDS: DocumentSeed[] = [
  {
    docCode: 'SAN-EML-001',
    slug: 'email-donation-acknowledgement',
    title: 'Email A: Successful Donation Acknowledgement',
    shortDescription: 'Professional acknowledgement email confirming a verified contribution and linking receipt lookup.',
    category: 'email_template',
    defaultStatus: 'draft',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 201,
    requiredSettingKeys: ['contact_email', 'website_domain'],
    contentMarkdown: `# EMAIL TEMPLATE A: SUCCESSFUL DONATION ACKNOWLEDGEMENT
**Subject:** Thank You for Your Contribution to {{FOUNDATION_NAME}} (Receipt: [Receipt Number])

Dear **[Donor Name]**,

Thank you for your voluntary charitable contribution to **{{FOUNDATION_NAME}}**. Your payment has been verified and recorded.

**Contribution Summary:**
- **Receipt Number:** [SF-YYYYMMDD-XXXXXX]
- **Amount:** ₹[Amount]
- **Campaign / Designation:** [Campaign Name or General Charitable Fund]
- **Transaction Reference:** [Gateway Payment ID]
- **Verification Date:** [Date & Time]

Your contribution supports ongoing programme delivery and essential community assistance. You can download your official **DONATION RECEIPT** directly from your confirmation page.

*Tax Disclosure:* {{TAX_EXEMPTION_NOTE}}

If you have any questions regarding this transaction, please reply to **{{CONTACT_EMAIL}}** quoting your receipt number.

Warm regards,  
**{{FOUNDATION_NAME}}**  
*Together for a Better Tomorrow*  
{{WEBSITE_URL}} | {{CONTACT_EMAIL}}  
Official Brand Logo: {{OFFICIAL_LOGO_URL}}`,
  },
  {
    docCode: 'SAN-EML-002',
    slug: 'email-donation-receipt',
    title: 'Email B: Donation Receipt Email',
    shortDescription: 'Structured receipt dispatch email containing complete official receipt particulars without unsupported tax claims.',
    category: 'email_template',
    defaultStatus: 'draft',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 202,
    requiredSettingKeys: ['contact_email', 'registration_number', 'office_address'],
    contentMarkdown: `# EMAIL TEMPLATE B: OFFICIAL DONATION RECEIPT EMAIL
**Subject:** DONATION RECEIPT – [Receipt Number] | {{FOUNDATION_NAME}}

Dear **[Donor Name]**,

Please find below the verified **DONATION RECEIPT** details for your records:

- **Organisation:** {{FOUNDATION_NAME}}
- **Registration Summary:** {{REGISTRATION_NUMBER}}
- **Receipt Number:** [SF-YYYYMMDD-XXXXXX]
- **Verification Status:** Verified
- **Donor Name:** [Donor Full Name]
- **Contribution Amount:** ₹[Amount]
- **Campaign / Fund:** [Campaign Title]
- **Transaction Reference:** [Gateway Payment ID]
- **Payment Method:** [Payment Method]
- **Donation Date:** [Verified Date & Time]

**Statutory Note:** {{TAX_EXEMPTION_NOTE}}  
*(Note: {{FOUNDATION_NAME}} does not claim Section 80G tax deductibility unless valid statutory approval is verified and displayed on this receipt.)*

Registered Address: {{REGISTERED_ADDRESS}}  
Support Contact: {{CONTACT_EMAIL}} | {{CONTACT_PHONE}}

With sincere thanks,  
**{{FOUNDATION_NAME}}**  
*Together for a Better Tomorrow*  
{{WEBSITE_URL}} | Official Brand Logo: {{OFFICIAL_LOGO_URL}}`,
  },
  {
    docCode: 'SAN-EML-003',
    slug: 'email-payment-pending',
    title: 'Email C: Payment Pending Notification',
    shortDescription: 'Clear email guiding donors when a payment confirmation is pending gateway settlement.',
    category: 'email_template',
    defaultStatus: 'draft',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 203,
    requiredSettingKeys: ['contact_email'],
    contentMarkdown: `# EMAIL TEMPLATE C: PAYMENT PENDING NOTIFICATION
**Subject:** Your Donation Payment Is Pending Verification – Ref: [Receipt Number] | {{FOUNDATION_NAME}}

Dear **[Donor Name]**,

We received a donation initiation for **₹[Amount]** toward **[Campaign Name]**, referenced as **[Receipt Number]**, and payment confirmation from the payment gateway is currently **Pending**.

**What happens next:**
- If your bank or UPI app confirms the transfer shortly, our system will update the transaction status to **Verified** and enable your Donation Receipt.
- Pending transactions are **not** counted in campaign totals until verification completes.
- If funds were debited and status remains pending after 24 hours, please write to **{{CONTACT_EMAIL}}** with your Order ID (**[Order ID]**) and UPI/Bank Reference Number (never send card numbers or PINs).

Thank you for your patience,  
**{{FOUNDATION_NAME}}**  
*Together for a Better Tomorrow*  
{{WEBSITE_URL}} | {{CONTACT_EMAIL}}`,
  },
  {
    docCode: 'SAN-EML-004',
    slug: 'email-payment-failed',
    title: 'Email D: Payment Failed Notification',
    shortDescription: 'Calm notification explaining a failed attempt, confirming no donation was recorded, and offering retry guidance.',
    category: 'email_template',
    defaultStatus: 'draft',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 204,
    requiredSettingKeys: ['contact_email', 'website_domain'],
    contentMarkdown: `# EMAIL TEMPLATE D: PAYMENT FAILED NOTIFICATION
**Subject:** Donation Payment Unsuccessful – Ref: [Receipt Number] | {{FOUNDATION_NAME}}

Dear **[Donor Name]**,

Your recent donation attempt of **₹[Amount]** for **[Campaign Name]** (Reference: **[Receipt Number]**) could not be completed and is recorded as **Failed**.

- **No donation has been recorded** and no receipt has been issued.
- If any amount was temporarily deducted by your bank, banks normally reverse failed gateway transactions automatically within their standard settlement cycle.
- You may safely retry your contribution anytime at **{{WEBSITE_URL}}/donate**.

If your account reflects a settled debit for this failed reference, please contact **{{CONTACT_EMAIL}}** with your Reference ID and bank reference number for review.

Warm regards,  
**{{FOUNDATION_NAME}}**  
*Together for a Better Tomorrow*  
{{WEBSITE_URL}} | {{CONTACT_EMAIL}}`,
  },
  {
    docCode: 'SAN-EML-005',
    slug: 'email-refund-request-ack',
    title: 'Email E: Donation Refund Request Acknowledgement',
    shortDescription: 'Acknowledgement email confirming receipt of a refund review request without promising automatic approval.',
    category: 'email_template',
    defaultStatus: 'draft',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 205,
    requiredSettingKeys: ['contact_email', 'grievance_contact'],
    contentMarkdown: `# EMAIL TEMPLATE E: REFUND REVIEW REQUEST ACKNOWLEDGEMENT
**Subject:** Refund Review Request Received – Ref: [Receipt / Order Ref] | {{FOUNDATION_NAME}}

Dear **[Donor Name]**,

We confirm receipt of your refund review request dated **[Request Date]** regarding transaction reference **[Receipt Number / Payment ID]** for **₹[Amount]**.

Our finance team is verifying the transaction details against payment gateway logs in accordance with our **Donation Refund & Cancellation Policy** ({{WEBSITE_URL}}/refund-policy). Please note that voluntary donations are generally non-refundable after successful processing, except in verified cases of duplicate transactions, genuine technical errors, or legal requirements.

We will communicate the outcome of our review once verification is complete. Please do not email sensitive card details, CVV codes, or UPI PINs.

Regards,  
**{{FOUNDATION_NAME}}**  
*Together for a Better Tomorrow*  
Contact: {{CONTACT_EMAIL}} | Grievance Desk: {{GRIEVANCE_CONTACT}}`,
  },
  {
    docCode: 'SAN-EML-006',
    slug: 'email-refund-decision',
    title: 'Email F: Refund Decision Communication',
    shortDescription: 'Balanced template for communicating either approval or respectful decline after gateway verification.',
    category: 'email_template',
    defaultStatus: 'draft',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 206,
    requiredSettingKeys: ['contact_email'],
    contentMarkdown: `# EMAIL TEMPLATE F: REFUND DECISION COMMUNICATION
**Subject:** Outcome of Your Refund Review – Ref: [Receipt Number] | {{FOUNDATION_NAME}}

Dear **[Donor Name]**,

Thank you for your patience while our finance team reviewed your request regarding transaction **[Receipt Number]** (**₹[Amount]**).

### Option A — If Approved (Duplicate / Verified Technical Error):
Following verification with payment gateway logs, your refund request has been **Approved**. A refund of **₹[Refund Amount]** has been initiated back to your original payment method under gateway refund reference **[Refund Ref ID]**. Credit timing depends on your bank and payment network's standard settlement procedures. The corresponding receipt has been marked **Refunded** in our records.

### Option B — If Not Eligible Under Policy:
Following review of gateway logs, this transaction was validly completed and recorded without technical duplication or processing error. In accordance with our **Donation Refund & Cancellation Policy**, processed voluntary charitable donations are generally non-refundable. Your funds remain attributed to **[Campaign Name]**.

If you believe additional banking evidence should be reviewed, please reply to **{{CONTACT_EMAIL}}**.

Sincerely,  
**{{FOUNDATION_NAME}}**  
*Together for a Better Tomorrow*  
{{WEBSITE_URL}} | {{CONTACT_EMAIL}}`,
  },
  {
    docCode: 'SAN-EML-007',
    slug: 'email-donor-thank-you',
    title: 'Email G: Donor Thank-You & Programme Impact Note',
    shortDescription: 'Warm, grounded appreciation note sharing only verified programme milestones without marketing pressure.',
    category: 'email_template',
    defaultStatus: 'draft',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 207,
    requiredSettingKeys: ['contact_email', 'website_domain'],
    contentMarkdown: `# EMAIL TEMPLATE G: DONOR THANK-YOU EMAIL
**Subject:** Thank You for Supporting Community Work | {{FOUNDATION_NAME}}

Dear **[Donor Name]**,

We wanted to share a brief thank-you note following your recent support for **[Campaign Name]** (Receipt: **[Receipt Number]**).

Because of verified contributions from supporters like you, our community team continues delivering practical support in **[City / Region]**. We publish verified campaign progress and authentic field photographs openly on **{{WEBSITE_URL}}** so you can always see how community efforts are progressing.

Thank you for trusting {{FOUNDATION_NAME}}. You may reach us anytime at **{{CONTACT_EMAIL}}**.

With warm gratitude,  
**{{FOUNDATION_NAME}}**  
*Together for a Better Tomorrow*  
{{WEBSITE_URL}} | {{CONTACT_EMAIL}}`,
  },
  {
    docCode: 'SAN-EML-008',
    slug: 'email-campaign-update',
    title: 'Email H: Campaign Update Email (Opt-In Supporters Only)',
    shortDescription: 'Factual campaign progress update sent only to opted-in subscribers with clear unsubscribe instructions.',
    category: 'email_template',
    defaultStatus: 'draft',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 208,
    requiredSettingKeys: ['contact_email', 'website_domain'],
    contentMarkdown: `# EMAIL TEMPLATE H: CAMPAIGN UPDATE EMAIL
*(Send ONLY to subscribers who explicitly opted in—never auto-subscribe donors without consent.)*

**Subject:** Field Update: [Campaign Title] | {{FOUNDATION_NAME}}

Dear **[Supporter Name]**,

Here is a factual progress update on **[Campaign Title]**:

- **Campaign Progress:** ₹[Verified Raised] raised toward ₹[Goal Amount] goal
- **Verified Supporters:** [Count] supporters
- **Recent Ground Activity:** [Brief verified summary of materials distributed or outreach camps held on specific dates]

View full verified campaign details anytime at: {{WEBSITE_URL}}/campaigns/[campaign-slug]

Thank you for following our community work.

Warm regards,  
**{{FOUNDATION_NAME}}**  
*Together for a Better Tomorrow*  
{{WEBSITE_URL}} | {{CONTACT_EMAIL}}

---
*Subscription Preference:* You are receiving this email because you subscribed to updates from {{FOUNDATION_NAME}}. To unsubscribe at any time, reply with **"UNSUBSCRIBE"** or use your unsubscribe link.`,
  },
  {
    docCode: 'SAN-EML-009',
    slug: 'email-volunteer-ack',
    title: 'Email I: Volunteer Application Acknowledgement',
    shortDescription: 'Confirms receipt of a volunteer submission and sets expectations without promising selection.',
    category: 'email_template',
    defaultStatus: 'draft',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 209,
    requiredSettingKeys: ['contact_email'],
    contentMarkdown: `# EMAIL TEMPLATE I: VOLUNTEER APPLICATION ACKNOWLEDGEMENT
**Subject:** Volunteer Application Received | {{FOUNDATION_NAME}}

Dear **[Applicant Name]**,

Thank you for offering your time to volunteer with **{{FOUNDATION_NAME}}**. We have received your application for **[Interest Area]** in **[City]**.

Our coordination team reviews volunteer applications based on active programme schedules and community requirements. If an upcoming field activity matches your availability, a coordinator will contact you directly.

Please note that volunteering with {{FOUNDATION_NAME}} is strictly unpaid and subject to our **Volunteer Policy & Code of Conduct** and **Child Safeguarding Policy** ({{WEBSITE_URL}}/volunteer-policy).

Warm regards,  
**{{FOUNDATION_NAME}}**  
*Together for a Better Tomorrow*  
{{WEBSITE_URL}} | {{CONTACT_EMAIL}}`,
  },
  {
    docCode: 'SAN-EML-010',
    slug: 'email-volunteer-acceptance',
    title: 'Email J: Volunteer Acceptance & Orientation Communication',
    shortDescription: 'Welcomes an approved volunteer, clarifies unpaid non-employment status, and attaches Conduct/Safeguarding reading.',
    category: 'email_template',
    defaultStatus: 'needs_legal_review',
    requiresLegalReview: true,
    publicDownloadAllowed: false,
    sortOrder: 210,
    requiredSettingKeys: ['contact_email', 'grievance_contact'],
    contentMarkdown: `# EMAIL TEMPLATE J: VOLUNTEER ACCEPTANCE COMMUNICATION
**Subject:** Welcome as a Community Volunteer | {{FOUNDATION_NAME}}

Dear **[Volunteer Name]**,

We are glad to welcome you as an unpaid community volunteer with **{{FOUNDATION_NAME}}** for **[Activity / Programme Name]** scheduled on **[Date(s) & Location]**.

**Orientation Details:**
- **Coordinator:** [Coordinator Name & Phone]
- **Reporting Location & Time:** [Details]

**Important Reminders Before Joining:**
1. Please review our **Volunteer Code of Conduct** ({{WEBSITE_URL}}/volunteer-policy) and **Child Safeguarding Policy** ({{WEBSITE_URL}}/child-safeguarding) prior to attending.
2. Please sign and bring (or submit) the **Volunteer Code of Conduct Acknowledgement Form**.
3. As a reminder, volunteering is strictly voluntary and unpaid and creates no employment relationship.

If your schedule changes, please inform us in advance at **{{CONTACT_EMAIL}}**.

Warm regards,  
**{{FOUNDATION_NAME}}**  
*Together for a Better Tomorrow*  
{{WEBSITE_URL}} | {{CONTACT_EMAIL}}`,
  },
  {
    docCode: 'SAN-EML-011',
    slug: 'email-contact-ack',
    title: 'Email K: Contact Enquiry Acknowledgement',
    shortDescription: 'Polite acknowledgement response for general messages and enquiries submitted via the Contact page.',
    category: 'email_template',
    defaultStatus: 'draft',
    requiresLegalReview: false,
    publicDownloadAllowed: false,
    sortOrder: 211,
    requiredSettingKeys: ['contact_email', 'contact_hours'],
    contentMarkdown: `# EMAIL TEMPLATE K: CONTACT ENQUIRY ACKNOWLEDGEMENT
**Subject:** Re: [Enquiry Subject] | {{FOUNDATION_NAME}}

Dear **[Sender Name]**,

Thank you for writing to **{{FOUNDATION_NAME}}** regarding **"[Subject]"**.

We have received your message and shared it with the appropriate coordinator. Our team aims to respond within **3 working days** during normal office hours ({{CONTACT_HOURS}}).

If your enquiry concerns a donation transaction, kindly ensure you have included your Receipt Number or Payment Reference ID (please never share card numbers or UPI PINs).

Warm regards,  
**{{FOUNDATION_NAME}}**  
*Together for a Better Tomorrow*  
{{WEBSITE_URL}} | {{CONTACT_EMAIL}}`,
  },
];

// =============================================================================
// 13 STATUTORY COMPLIANCE CHECKLIST ITEMS (ADMIN-ONLY)
// =============================================================================
export const STATUTORY_CHECKLIST_SEEDS: StatutorySeed[] = [
  {
    itemKey: 'incorporation_registration_certificate',
    title: 'Incorporation or Registration Certificate',
    description:
      'Official Trust Deed registration / Society Registration Certificate / MCA Section 8 Certificate of Incorporation.',
    defaultStatus: 'pending_upload',
    sortOrder: 1,
  },
  {
    itemKey: 'foundation_pan',
    title: 'Permanent Account Number (PAN) of Foundation',
    description:
      'Income Tax PAN card issued in the legal name of Sanwariya Foundation. Keep confidential image internal; publish masked/verified summary only if approved.',
    defaultStatus: 'pending_upload',
    sortOrder: 2,
  },
  {
    itemKey: 'registered_office_proof',
    title: 'Registered Office Address Proof',
    description:
      'Rent agreement, ownership deed, NOC, or recent utility bill matching the official registered office address.',
    defaultStatus: 'pending_upload',
    sortOrder: 3,
  },
  {
    itemKey: 'governing_body_details',
    title: 'Governing Body / Trustees / Directors Register',
    description:
      'Current list of Trustees, Managing Committee members, or Board of Directors with resolutions and authorised signatory designation.',
    defaultStatus: 'pending_upload',
    sortOrder: 4,
  },
  {
    itemKey: 'constitutional_documents',
    title: 'Trust Deed / MOA & AOA / Rules & Regulations',
    description:
      'Signed Memorandum & Articles of Association, Registered Trust Deed, or Society Constitution stating charitable objects.',
    defaultStatus: 'pending_upload',
    sortOrder: 5,
  },
  {
    itemKey: 'annual_filings',
    title: 'Applicable Annual Filings & Audited Accounts',
    description:
      'Annual Income Tax Return (ITR-7), Form 10B/10BB (if applicable), MCA/Charity Commissioner/Registrar of Societies annual filings.',
    defaultStatus: 'verification_required',
    sortOrder: 6,
  },
  {
    itemKey: 'bank_account_details',
    title: 'Foundation Bank Account & Payment Settlement Proof',
    description:
      'Designated domestic charitable bank account verification (cancelled cheque / bank letter) linked to Razorpay settlement.',
    defaultStatus: 'pending_upload',
    sortOrder: 7,
  },
  {
    itemKey: 'charitable_approvals',
    title: 'NGO Darpan / Relevant Charitable Registrations',
    description:
      'NITI Aayog NGO Darpan ID or State Charity Commissioner registration records, where obtained.',
    defaultStatus: 'verification_required',
    sortOrder: 8,
  },
  {
    itemKey: 'approval_12a_12ab',
    title: 'Section 12A / 12AB Income Tax Registration',
    description:
      'Provisional or regular Form 10AC / 10AD order under Section 12AB of the Income Tax Act, 1961 (verify validity dates carefully).',
    defaultStatus: 'verification_required',
    sortOrder: 9,
  },
  {
    itemKey: 'approval_80g',
    title: 'Section 80G Approval Order',
    description:
      'Valid Form 10AC / 10AD approval under Section 80G. Do NOT enable public 80G claims until verified document is uploaded and active.',
    defaultStatus: 'verification_required',
    sortOrder: 10,
  },
  {
    itemKey: 'fcra_registration',
    title: 'FCRA Registration / Prior Permission (If Applicable)',
    description:
      'Ministry of Home Affairs FCRA certificate or prior permission. Keep Not Applicable unless obtained; do not accept foreign funds without FCRA.',
    defaultStatus: 'not_applicable',
    sortOrder: 11,
  },
  {
    itemKey: 'csr_registration',
    title: 'MCA CSR-1 Registration / Section 135 Eligibility',
    description:
      'Form CSR-1 approval letter from Ministry of Corporate Affairs, required prior to claiming Section 135 CSR partnership eligibility.',
    defaultStatus: 'verification_required',
    sortOrder: 12,
  },
  {
    itemKey: 'local_statutory_licences',
    title: 'Local Permissions / Food & Health Camp NOCs',
    description:
      'Local municipal permissions, medical outreach NOCs, or state-specific compliance approvals applicable to field drives.',
    defaultStatus: 'verification_required',
    sortOrder: 13,
  },
];

export const ALL_DOCUMENT_SEEDS: DocumentSeed[] = [
  ...PUBLIC_POLICY_SEEDS,
  ...TEMPLATE_SEEDS,
  ...EMAIL_TEMPLATE_SEEDS,
];
