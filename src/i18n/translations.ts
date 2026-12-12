export type Lang = 'en' | 'hi';

export interface Translations {
  orgName: string;
  nav: {
    home: string;
    about: string;
    causes: string;
    programs: string;
    campaigns: string;
    impact: string;
    gallery: string;
    volunteer: string;
    verifyReceipt: string;
    contact: string;
    donateNow: string;
    menu: string;
    close: string;
    workSublinks: {
      animalWelfare: string;
      gauSeva: string;
      communityService: string;
      allWork: string;
    };
  };
  hero: {
    kicker: string;
    heading: string;
    subtext: string;
    primaryCta: string;
    secondaryCta: string;
    prevSlide: string;
    nextSlide: string;
    pauseSlides: string;
    resumeSlides: string;
    goToSlide: string;
    carouselLabel: string;
    localizedDefaults: Record<
      string,
      {
        heading: string;
        description: string;
        primaryCta: string;
        secondaryCta: string;
      }
    >;
  };
  about: {
    kicker: string;
    heading: string;
    p1: string;
    p2: string;
    missionLabel: string;
    visionLabel: string;
    missionSummary: string;
    readMore: string;
    pageTitle: string;
    governanceTitle: string;
    orgLabel: string;
    regLabel: string;
    regFallback: string;
    taxLabel: string;
    taxVerified: string;
    taxUnverified: string;
    supportBtn: string;
  };
  causes: {
    kicker: string;
    heading: string;
    subheading: string;
    viewCampaigns: string;
    exploreArea: string;
    items: Array<{
      slug: string;
      anchor: string;
      title: string;
      desc: string;
      image: string;
    }>;
    focusAreas: Array<{
      id: string;
      kicker: string;
      title: string;
      summary: string;
      points: string[];
      image: string;
    }>;
  };
  campaigns: {
    kicker: string;
    sectionHeading: string;
    sectionSubtext: string;
    viewAll: string;
    raised: string;
    goal: string;
    remaining: string;
    donateNow: string;
    viewDetails: string;
    noCampaigns: string;
    searchPlaceholder: string;
    allCategories: string;
    backToList: string;
    verifiedDonors: string;
    donateToThis: string;
    recentSupporters: string;
    detailQuestions: {
      whoTitle: string;
      whoDefault: string;
      problemTitle: string;
      neededTitle: string;
      howUsedTitle: string;
      howUsedDefault: string;
      targetTitle: string;
      helpTitle: string;
      helpDefault: string;
    };
  };
  easyDonate: {
    kicker: string;
    heading: string;
    subtext: string;
    tiers: Array<{ amount: number; desc: string }>;
    customLabel: string;
    customPlaceholder: string;
    otherAmount: string;
    donateSelected: string;
  };
  donatePage: {
    title: string;
    subtitle: string;
    sandboxNoticeTitle: string;
    sandboxNoticeBody: string;
    steps: [string, string, string, string, string];
    step1Title: string;
    step1Label: string;
    generalFund: string;
    customAmountLabel: string;
    customAmountPlaceholder: string;
    step2Title: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    cityAddressLabel: string;
    cityAddressPlaceholder: string;
    noteLabel: string;
    notePlaceholder: string;
    panToggle: string;
    panLabel: string;
    panHint: string;
    anonymousLabel: string;
    step3Title: string;
    paymentMethodGateway: string;
    paymentMethodSandbox: string;
    summaryTitle: string;
    designationLabel: string;
    amountLabel: string;
    proceedBtn: string;
    creatingOrder: string;
    verifyingPayment: string;
    backToCampaign: string;
    securityNote: string;
    sandboxConfirmTitle: string;
    sandboxOrderDesc: string;
    sandboxSuccessBtn: string;
    sandboxPendingBtn: string;
    sandboxFailBtn: string;
    errors: {
      minAmount: string;
      invalidName: string;
      invalidPhone: string;
      invalidEmail: string;
      generic: string;
    };
  };
  outcomes: {
    verifying: string;
    receiptUnavailable: string;
    returnHome: string;
    thankYouTitle: string;
    thankYouSubtitle: string;
    verifiedBadge: string;
    receiptNo: string;
    donorName: string;
    anonTag: string;
    amountVerified: string;
    campaignLabel: string;
    txRef: string;
    statusLabel: string;
    statusVerified: string;
    dateLabel: string;
    downloadReceipt: string;
    pendingTitle: string;
    pendingDesc: string;
    checkStatus: string;
    checking: string;
    failedTitle: string;
    failedDesc: string;
    retryBtn: string;
    contactSupport: string;
    viewActiveQr: string;
  };
  qrPay: {
    completeDonationTitle: string;
    amountToPayLabel: string;
    waitingForPayment: string;
    beneficiaryLabel: string;
    beneficiaryAccount: string;
    paymentRefLabel: string;
    campaignLabel: string;
    expiresInLabel: string;
    scanInstructions: string;
    exactAmountLockedNote: string;
    saveQrBtn: string;
    openUpiAppBtn: string;
    payViaCardBtn: string;
    checkStatusBtn: string;
    checkingBtn: string;
    cancelBtn: string;
    cancellingBtn: string;
    utrToggleTitle: string;
    utrLabel: string;
    utrPlaceholder: string;
    utrSubmitBtn: string;
    utrSubmittingBtn: string;
    utrHelpNote: string;
    backToAmounts: string;
  };
  trust: {
    kicker: string;
    heading: string;
    subtext: string;
    pillars: Array<{ title: string; desc: string }>;
    linksTitle: string;
    links: {
      about: string;
      contact: string;
      privacy: string;
      terms: string;
      refund: string;
      transparency: string;
      allPolicies: string;
      donationPolicy: string;
      transparencyPolicy: string;
      disclaimer: string;
      cookiePolicy: string;
      grievancePolicy: string;
      volunteerPolicy: string;
      childSafeguarding: string;
      photoConsent: string;
      receiptPolicy: string;
      dataRetention: string;
      accessibility: string;
    };
  };
  supporters: {
    heading: string;
    subtext: string;
    emptyMessage: string;
    donateBtn: string;
  };
  testimonials: {
    heading: string;
    emptyMessage: string;
  };
  faq: {
    kicker: string;
    heading: string;
    subtitle: string;
    transparencyLink: string;
    items: Array<{ q: string; a: string }>;
  };
  contact: {
    kicker: string;
    heading: string;
    subtext: string;
    phoneLabel: string;
    emailLabel: string;
    addressLabel: string;
    hoursLabel: string;
    nameLabel: string;
    namePlaceholder: string;
    phoneInputLabel: string;
    phonePlaceholder: string;
    emailInputLabel: string;
    messageLabel: string;
    messagePlaceholder: string;
    sendBtn: string;
    sending: string;
    successMsg: string;
  };
  footer: {
    description: string;
    quickLinks: string;
    causesCampaigns: string;
    policies: string;
    legalPolicies: string;
    connect: string;
    rights: string;
    adminLink: string;
    transparency: string;
  };
  transparencyPage: {
    heading: string;
    subtext: string;
    totalVerified: string;
    verifiedCount: string;
    uniqueDonors: string;
    campaignBreakdown: string;
    campaignCol: string;
    raisedCol: string;
    goalCol: string;
    donorsCol: string;
    emptyCampaigns: string;
    regTitle: string;
    regEmpty: string;
  };
  sections: {
    heroHeadline: string;
    heroTagline: string;
    impactKicker: string;
    impactHeading: string;
    impactSubtext: string;
    pendingBadge: string;
    programsKicker: string;
    programsHeading: string;
    programsSubtext: string;
    whySupportKicker: string;
    whySupportHeading: string;
    processKicker: string;
    processHeading: string;
    processSubtext: string;
    processSteps: Array<{ title: string; desc: string }>;
    valuesHeading: string;
    coreValues: Array<{ title: string; desc: string }>;
    galleryKicker: string;
    galleryHeading: string;
    gallerySubtext: string;
    openGallery: string;
    volunteerKicker: string;
    volunteerHeading: string;
    volunteerSubtext: string;
    newsletterKicker: string;
    newsletterHeading: string;
    newsletterSubtext: string;
    newsletterEmailPlaceholder: string;
    newsletterBtn: string;
    newsletterSuccess: string;
    verifyTitle: string;
    verifySubtitle: string;
    verifyPlaceholder: string;
    verifyBtn: string;
    getInvolved: string;
    madeWithCompassion: string;
  };
}

export const translations: Record<Lang, Translations> = {
  en: {
    orgName: 'Sanwariya Foundation',
    nav: {
      home: 'Home',
      about: 'About Us',
      causes: 'Our Programs',
      programs: 'Our Programs',
      campaigns: 'Our Campaigns',
      impact: 'Our Impact',
      gallery: 'Gallery',
      volunteer: 'Volunteer',
      verifyReceipt: 'Verify Receipt',
      contact: 'Contact Us',
      donateNow: 'Donate Now',
      menu: 'Menu',
      close: 'Close',
      workSublinks: {
        animalWelfare: 'Animal Welfare & Stray Dogs',
        gauSeva: 'Gau Seva',
        communityService: 'Community Service',
        allWork: 'View All Programs',
      },
    },
    hero: {
      kicker: 'Sanwariya Foundation · Compassion in Action',
      heading: 'Every Hungry Street Dog Deserves a Meal',
      subtext:
        'Help provide food to hungry stray dogs and support regular feeding efforts.',
      primaryCta: 'Donate Now',
      secondaryCta: 'Explore Our Work',
      prevSlide: 'Previous slide',
      nextSlide: 'Next slide',
      pauseSlides: 'Pause slideshow',
      resumeSlides: 'Play slideshow',
      goToSlide: 'Go to slide',
      carouselLabel: 'Sanwariya Foundation Animal Welfare Highlights',
      localizedDefaults: {},
    },
    about: {
      kicker: 'Who We Are',
      heading: 'Together, We Can Make a Difference.',
      p1: 'Every act of kindness matters. Through animal welfare, stray dog feeding, Gau Seva, community support, and grassroots humanitarian initiatives, Sanwariya Foundation works towards a more compassionate world.',
      p2: 'We keep every step simple, transparent, and honest—so anyone in a city or village can understand our work and support animals and families in need with complete confidence.',
      missionLabel: 'Our Mission',
      visionLabel: 'Our Vision',
      missionSummary: 'To nourish hungry street dogs, care for rescued animals and cows through Gau Seva, and provide practical food, education, and health support to local communities.',
      readMore: 'Read More About Us',
      pageTitle: 'About Sanwariya Foundation',
      governanceTitle: 'Organisation Details',
      orgLabel: 'Organisation Name',
      regLabel: 'Registration Details',
      regFallback: 'Registration records are updated by foundation leadership once verified.',
      taxLabel: 'Tax Exemption Status',
      taxVerified: 'Verified',
      taxUnverified: 'Not claimed until verified approval is active',
      supportBtn: 'Donate Now',
    },
    causes: {
      kicker: 'Our Work',
      heading: 'How Your Kindness Helps',
      subheading: 'Direct grassroots care across animal welfare, Gau Seva, and essential community support.',
      viewCampaigns: 'View Campaigns',
      exploreArea: 'Explore Area',
      items: [
        {
          slug: 'stray-dog-feeding',
          anchor: 'animal-welfare',
          title: 'Stray Dog Feeding',
          desc: 'Providing fresh meals and clean drinking water to hungry street dogs regularly.',
          image: '/assets/hero/slide-1-1280.webp',
        },
        {
          slug: 'animal-shelter-rescue',
          anchor: 'animal-welfare',
          title: 'Animal Shelter & Rescue',
          desc: 'Supporting safe shelter, treatment, and recovery for sick or injured animals.',
          image: '/assets/hero/slide-4-1280.webp',
        },
        {
          slug: 'gau-seva',
          anchor: 'gau-seva',
          title: 'Gau Seva',
          desc: 'Green fodder, nourishment, shelter upkeep, and compassionate care for cows.',
          image: '/assets/hero/slide-3-1280.webp',
        },
        {
          slug: 'community-food-relief',
          anchor: 'community-service',
          title: 'Community Food Drives',
          desc: 'Supporting essential dry ration kits and meals for vulnerable families.',
          image: '/src/assets/images/hero_food_distribution_1796193275283.jpg',
        },
        {
          slug: 'education',
          anchor: 'community-service',
          title: 'Children’s Education',
          desc: 'Helping children access notebooks, books, and basic school supplies.',
          image: '/src/assets/images/hero_community_education_1796193275271.jpg',
        },
        {
          slug: 'healthcare',
          anchor: 'community-service',
          title: 'Health & Care Outreach',
          desc: 'Organising primary checkup camps and grassroots welfare assistance.',
          image: '/src/assets/images/cause_healthcare_outreach_1796193275983.jpg',
        },
      ],
      focusAreas: [
        {
          id: 'animal-welfare',
          kicker: 'Animal Welfare',
          title: 'Stray Dog Feeding, Shelter & Rescue Care',
          summary:
            'Street dogs and abandoned animals often face hunger, thirst, and untreated injuries. Our volunteers work to keep feeding bowls full, arrange basic first aid and veterinary care, and support safe shelter spaces.',
          points: [
            'Regular neighbourhood feeding with clean, safe food for stray dogs.',
            'Clean drinking water stations for street animals during warm weather.',
            'First-aid, medicine support, and safe recovery care for injured or sick animals.',
          ],
          image: '/assets/hero/slide-2-1280.webp',
        },
        {
          id: 'gau-seva',
          kicker: 'Gau Seva',
          title: 'Nourishment, Shelter & Compassionate Cow Care',
          summary:
            'Dedicated to protecting and caring for cows with dignity—supporting green fodder, nutritious feed, clean shelter spaces, and everyday care.',
          points: [
            'Daily green fodder, dry hay, and clean drinking water arrangements.',
            'Basic shelter hygiene, seasonal protection, and health support.',
            'Grassroots participation from caring donors and local volunteers.',
          ],
          image: '/assets/hero/slide-3-1280.webp',
        },
        {
          id: 'community-service',
          kicker: 'Community Service',
          title: 'Food Relief, Learning Kits & Health Outreach',
          summary:
            'Compassion extends to every neighbour in need—helping vulnerable families with dry ration kits, school children with notebooks, and communities with primary health outreach.',
          points: [
            'Essential food grain and dry ration support for struggling households.',
            'Notebooks, stationery, and learning supplies for local schoolchildren.',
            'Basic community health screening and grassroots welfare drives.',
          ],
          image: '/src/assets/images/hero_food_distribution_1796193275283.jpg',
        },
      ],
    },
    campaigns: {
      kicker: 'Featured Appeals',
      sectionHeading: 'Active Causes & Campaigns',
      sectionSubtext:
        'Choose an active campaign to review what is needed and donate securely. Totals reflect verified payments only.',
      viewAll: 'Explore All Campaigns',
      raised: 'Raised',
      goal: 'Goal',
      remaining: 'Remaining',
      donateNow: 'Donate Now',
      viewDetails: 'View Details',
      noCampaigns: 'No campaigns are open right now. Please check back soon.',
      searchPlaceholder: 'Search campaigns...',
      allCategories: 'All Causes',
      backToList: 'Back to Campaigns',
      verifiedDonors: 'Supporters',
      donateToThis: 'Donate Now',
      recentSupporters: 'Recent Supporters',
      detailQuestions: {
        whoTitle: 'Who needs assistance?',
        whoDefault:
          'Street animals, local families, schoolchildren, and elderly residents who need timely care or essential supplies.',
        problemTitle: 'What is the problem?',
        neededTitle: 'What is needed?',
        howUsedTitle: 'How will donations be used?',
        howUsedDefault:
          'Verified contributions are allocated directly towards purchasing and distributing the supplies or care services described for this campaign.',
        targetTitle: 'What is the fundraising target?',
        helpTitle: 'How can you help?',
        helpDefault:
          'You can donate any amount starting from ₹10, or share this campaign with friends and family.',
      },
    },
    easyDonate: {
      kicker: 'Quick Contribution',
      heading: 'How Your Donation Helps',
      subtext: 'Select a contribution amount or enter your own to proceed to secure checkout.',
      tiers: [
        { amount: 100, desc: 'Helps provide fresh meals and clean water for hungry stray dogs.' },
        { amount: 200, desc: 'Supports green fodder and everyday care in our Gau Seva efforts.' },
        { amount: 500, desc: 'Contributes towards animal rescue care or family dry ration support.' },
        { amount: 1000, desc: 'Helps expand street feeding drives, shelter supplies, and community relief.' },
      ],
      customLabel: 'Or enter another amount (₹22 or more)',
      customPlaceholder: 'Enter ₹ amount',
      otherAmount: 'Other Amount',
      donateSelected: 'Donate Now',
    },
    donatePage: {
      title: 'Make a Donation',
      subtitle: 'Follow these simple steps to send your contribution safely.',
      sandboxNoticeTitle: 'Test Mode Active',
      sandboxNoticeBody:
        'Live payment gateway credentials are not yet connected on this server. You can complete and verify a test donation below to see how receipts and campaign totals update.',
      steps: [
        '1. Choose Amount',
        '2. Your Details',
        '3. Payment Method',
        '4. Pay Safely',
        '5. Receipt',
      ],
      step1Title: 'Step 1: Choose Amount & Cause',
      step1Label: 'Which campaign would you like to help?',
      generalFund: 'General Help (Where Needed Most)',
      customAmountLabel: 'Or type any amount (₹22 or more)',
      customAmountPlaceholder: 'Enter amount in ₹ (min ₹22)',
      step2Title: 'Step 2: Your Basic Details',
      fullNameLabel: 'Your Full Name *',
      fullNamePlaceholder: 'Name for your donation receipt',
      phoneLabel: 'Mobile / WhatsApp Number *',
      phonePlaceholder: '10-digit mobile / WhatsApp number',
      emailLabel: 'Email Address *',
      emailPlaceholder: 'For sending your receipt',
      cityAddressLabel: 'Village / City (Optional)',
      cityAddressPlaceholder: 'Your city or village',
      noteLabel: 'Kind Note (Optional)',
      notePlaceholder: 'Any message you wish to share',
      panToggle: 'Add PAN number (only if needed)',
      panLabel: 'PAN Number (Optional)',
      panHint: 'Only provide PAN if needed for statutory documentation.',
      anonymousLabel: 'Keep my name private on the public supporters list (your receipt will still have your name)',
      step3Title: 'Step 3: Available Payment Method',
      paymentMethodGateway:
        'Online Checkout via configured Indian payment gateway (available methods shown inside checkout window).',
      paymentMethodSandbox:
        'Test Verification Simulator (live payment gateway credentials are not configured yet).',
      summaryTitle: 'Your Donation Summary',
      designationLabel: 'Supporting',
      amountLabel: 'Amount',
      proceedBtn: 'Proceed to Pay',
      creatingOrder: 'Preparing payment...',
      verifyingPayment: 'Confirming payment...',
      backToCampaign: 'Back to Campaign',
      securityNote: 'We never ask for or store your card PIN, CVV, or UPI PIN.',
      sandboxConfirmTitle: 'Step 4: Confirm Test Payment',
      sandboxOrderDesc: 'Order created for',
      sandboxSuccessBtn: 'Complete Payment (Success)',
      sandboxPendingBtn: 'Keep Pending',
      sandboxFailBtn: 'Simulate Payment Failed',
      errors: {
        minAmount: 'Please enter an amount of ₹22 or more.',
        invalidName: 'Please write your full name.',
        invalidPhone: 'Please enter a valid 10-digit mobile or WhatsApp number.',
        invalidEmail: 'Please enter a valid email address.',
        generic: 'Something went wrong. Please check your details and try again.',
      },
    },
    outcomes: {
      verifying: 'Checking your donation status...',
      receiptUnavailable: 'Receipt Not Found',
      returnHome: 'Go to Home Page',
      thankYouTitle: 'Thank You! Your Donation Has Been Received Successfully.',
      thankYouSubtitle: 'Your donation has been verified and recorded by Sanwariya Foundation.',
      verifiedBadge: 'Payment Confirmed',
      receiptNo: 'Receipt Number',
      donorName: 'Donor Name',
      anonTag: '(Shown privately)',
      amountVerified: 'Amount Received',
      campaignLabel: 'Campaign',
      txRef: 'Payment Transaction ID',
      statusLabel: 'Status',
      statusVerified: 'Verified',
      dateLabel: 'Payment Date',
      downloadReceipt: 'Download Receipt',
      pendingTitle: 'Your Donation Payment Is Being Verified',
      pendingDesc:
        'Your payment has not yet been confirmed. Please wait while we verify your transaction.',
      checkStatus: 'Check Payment Status',
      checking: 'Checking...',
      failedTitle: 'Your Donation Was Not Completed',
      failedDesc:
        'Your payment has not been successfully confirmed. You can try again to complete your donation.',
      retryBtn: 'Retry Payment',
      contactSupport: 'Contact Us for Help',
      viewActiveQr: 'View Payment QR',
    },
    qrPay: {
      completeDonationTitle: 'Complete Your Donation',
      amountToPayLabel: 'Payable Donation Amount',
      waitingForPayment: 'Waiting for Payment',
      beneficiaryLabel: 'Beneficiary',
      beneficiaryAccount: 'Verified Foundation Account',
      paymentRefLabel: 'Payment Reference',
      campaignLabel: 'Supporting',
      expiresInLabel: 'Session Expires In',
      scanInstructions:
        'Scan using Google Pay, PhonePe, Paytm, BHIM or another compatible UPI application.',
      exactAmountLockedNote:
        'This unique QR code encodes your exact amount — your UPI app will pre-fill it automatically.',
      saveQrBtn: 'Save QR Image',
      openUpiAppBtn: 'Pay via UPI App',
      payViaCardBtn: 'Pay via Cards / NetBanking',
      checkStatusBtn: 'Check Payment Status',
      checkingBtn: 'Checking Payment...',
      cancelBtn: 'Cancel Payment',
      cancellingBtn: 'Cancelling...',
      utrToggleTitle: 'Already paid via UPI? Enter 12-digit UTR / Reference ID',
      utrLabel: 'UPI Reference / UTR Number',
      utrPlaceholder: 'Enter 12-digit UPI Ref / UTR',
      utrSubmitBtn: 'Submit Reference for Verification',
      utrSubmittingBtn: 'Saving Reference...',
      utrHelpNote:
        'Submitting a UTR places your donation under verification. Receipts are issued strictly after independent confirmation.',
      backToAmounts: 'Change Amount',
    },
    trust: {
      kicker: 'Why Support Us',
      heading: 'Your Trust Matters to Us',
      subtext: 'We keep every step simple, honest, and accountable to every person who supports us.',
      pillars: [
        {
          title: 'Secure Payment Processing',
          desc: 'Payments are handled safely through the configured payment gateway.',
        },
        {
          title: 'Verified Donation Records',
          desc: 'Only confirmed payments are recorded and counted toward campaign progress.',
        },
        {
          title: 'Transparent Campaign Updates',
          desc: 'Clear campaign details, goals, and public transparency records.',
        },
        {
          title: 'Respect for Donor Privacy',
          desc: 'Your phone and email stay private, and anonymous giving is always supported.',
        },
      ],
      linksTitle: 'Helpful Links & Policies',
      links: {
        about: 'About Us',
        contact: 'Contact Us',
        privacy: 'Privacy Policy',
        terms: 'Terms and Conditions',
        refund: 'Refund and Cancellation Policy',
        transparency: 'Financial Transparency',
        allPolicies: 'All Policies (14+)',
        donationPolicy: 'Donation Policy',
        transparencyPolicy: 'Transparency Policy',
        disclaimer: 'Disclaimer',
        cookiePolicy: 'Cookie Policy',
        grievancePolicy: 'Grievance Redressal Policy',
        volunteerPolicy: 'Volunteer Policy',
        childSafeguarding: 'Child Safeguarding',
        photoConsent: 'Photo & Media Consent',
        receiptPolicy: 'Receipt Policy',
        dataRetention: 'Data Retention Policy',
        accessibility: 'Accessibility Statement',
      },
    },
    supporters: {
      heading: 'Recent Verified Supporters',
      subtext: 'Every verified contribution helps bring practical relief to a family or child.',
      emptyMessage: 'Be the first to support an active campaign today.',
      donateBtn: 'Donate Now',
    },
    testimonials: {
      heading: 'What People Say About Us',
      emptyMessage: 'Community experiences and feedback will be published here.',
    },
    faq: {
      kicker: 'Common Questions',
      heading: 'Need Help? We Have Answers',
      subtitle: 'Clear answers about donating, receipts, and our work.',
      transparencyLink: 'View Financial Transparency',
      items: [
        {
          q: 'What is Sanwariya Foundation?',
          a: 'Sanwariya Foundation is a charitable organisation dedicated to animal welfare, stray dog feeding, Gau Seva, and practical community support across food relief, education, and health outreach.',
        },
        {
          q: 'How can I donate?',
          a: 'Click any Donate Now button, choose an amount (starting from ₹10), fill in your name and mobile number, and complete payment on the next screen.',
        },
        {
          q: 'How can I support a particular campaign?',
          a: 'Click Donate Now on any campaign card and that campaign will be selected automatically on the donation page.',
        },
        {
          q: 'Which payment methods are available?',
          a: 'Available payment methods are provided securely through the configured Indian payment gateway during checkout.',
        },
        {
          q: 'Will I receive a donation receipt?',
          a: 'Yes. As soon as your payment is confirmed, you can view and download your official donation receipt.',
        },
        {
          q: 'How can I support or collaborate with Sanwariya Foundation?',
          a: 'You can donate to any active campaign via Donate Now, or reach out to our team through the Contact Us form on this page.',
        },
        {
          q: 'How can I contact the foundation?',
          a: 'You can send us a message using the Contact form below or reach us through the contact details listed on the page.',
        },
        {
          q: 'Is my personal information safe?',
          a: 'Yes. Your mobile number and email are never shown publicly, and payment PINs or card details are never stored on our servers.',
        },
        {
          q: 'Can I donate anonymously?',
          a: 'Yes. Tick the privacy option on the donation form so your name is hidden from public supporter lists.',
        },
      ],
    },
    contact: {
      kicker: 'Contact Us',
      heading: 'We Would Love to Hear From You',
      subtext: 'Have a question or want to help? Write to us in simple words and our team will reply.',
      phoneLabel: 'Phone',
      emailLabel: 'Email',
      addressLabel: 'Office Address',
      hoursLabel: 'Available Hours',
      nameLabel: 'Your Name *',
      namePlaceholder: 'Enter your name',
      phoneInputLabel: 'Mobile Number',
      phonePlaceholder: '10-digit mobile number',
      emailInputLabel: 'Email Address *',
      messageLabel: 'Your Message *',
      messagePlaceholder: 'Write your question or message here...',
      sendBtn: 'Send Message',
      sending: 'Sending...',
      successMsg: 'Thank you! Your message has been sent to Sanwariya Foundation.',
    },
    footer: {
      description:
        'Working with compassion and honesty across stray animal feeding, Gau Seva, and grassroots community welfare.',
      quickLinks: 'Organisation',
      causesCampaigns: 'Causes & Campaigns',
      policies: 'Policies',
      legalPolicies: 'Legal & Policies',
      connect: 'Contact',
      rights: 'All rights reserved.',
      adminLink: 'Admin Login',
      transparency: 'Financial Transparency',
    },
    transparencyPage: {
      heading: 'Financial Transparency',
      subtext:
        'Live numbers below come directly from verified donation records in our system. Pending or failed payments are never counted.',
      totalVerified: 'Total Verified Donations',
      verifiedCount: 'Verified Contributions',
      uniqueDonors: 'Total Supporters',
      campaignBreakdown: 'Campaign-Wise Verified Totals',
      campaignCol: 'Campaign',
      raisedCol: 'Raised (Verified)',
      goalCol: 'Target Goal',
      donorsCol: 'Supporters',
      emptyCampaigns: 'No published campaigns yet.',
      regTitle: 'Registration & Tax Disclosures',
      regEmpty: 'Official registration numbers are displayed here once verified by foundation administration.',
    },
    sections: {
      heroHeadline: 'Together, We Can Build a Better Tomorrow.',
      heroTagline: 'Together, We Can Make a Difference.',
      impactKicker: 'Verified Impact',
      impactHeading: 'Every Contribution Creates a Difference.',
      impactSubtext: 'Published impact metrics update only after field verification and administration approval.',
      pendingBadge: 'Pending field audit',
      programsKicker: 'Our Programs',
      programsHeading: 'Where Compassion Becomes Action.',
      programsSubtext: 'Six dedicated welfare pillars serving communities and voiceless animals with accountability.',
      whySupportKicker: 'Why Support Us',
      whySupportHeading: 'Why Support Sanwariya Foundation?',
      processKicker: 'Simple & Secure',
      processHeading: 'How Your Support Reaches the Ground',
      processSubtext: 'Three transparent steps from contribution to verifiable field impact.',
      processSteps: [
        {
          title: 'Choose a Cause & Amount',
          desc: 'Select an active campaign or general welfare fund, pick a suggested tier or custom amount from ₹10.',
        },
        {
          title: 'Complete Secure Payment',
          desc: 'Pay smoothly via configured Indian payment channels with zero storage of card PINs or UPI credentials.',
        },
        {
          title: 'Receive Official Receipt',
          desc: 'Download your verifiable digital receipt immediately and follow campaign progress openly.',
        },
      ],
      valuesHeading: 'Our 7 Core Values',
      coreValues: [
        { title: 'Humanity', desc: 'Honouring dignity and care across every neighbourhood we serve.' },
        { title: 'Compassion', desc: 'Responding to hunger, distress, and animal suffering with active kindness.' },
        { title: 'Integrity', desc: 'Representing our registration status, programs, and milestones with total honesty.' },
        { title: 'Equality', desc: 'Serving individuals and communities without discrimination of any kind.' },
        { title: 'Transparency', desc: 'Maintaining clear financial records, verifiable receipts, and open policies.' },
        { title: 'Accountability', desc: 'Counting only gateway-verified donations toward every campaign goal.' },
        { title: 'Community Participation', desc: 'Working side by side with local volunteers, families, and supporters.' },
      ],
      galleryKicker: 'Field & Community Gallery',
      galleryHeading: 'Moments of Kindness. Stories of Change.',
      gallerySubtext: 'Authentic glimpses from feeding drives, community support, education kits, and outreach camps.',
      openGallery: 'View Full Gallery',
      volunteerKicker: 'Join Our Mission',
      volunteerHeading: 'Become a Volunteer',
      volunteerSubtext: 'Share your time, local coordination, or skills to strengthen feeding drives and community outreach.',
      newsletterKicker: 'Updates & Field Reports',
      newsletterHeading: 'Stay Connected. Stay Inspired.',
      newsletterSubtext: 'Receive honest updates on active campaigns, feeding initiatives, and impact reports. Zero spam.',
      newsletterEmailPlaceholder: 'Enter your email address',
      newsletterBtn: 'Subscribe',
      newsletterSuccess: 'Thank you for subscribing to Sanwariya Foundation updates.',
      verifyTitle: 'Verify a Donation Receipt',
      verifySubtitle: 'Enter any Sanwariya Foundation receipt number (for example, SF-20260401-XXXXXX) to confirm authenticity without exposing personal donor details.',
      verifyPlaceholder: 'Enter Receipt Number (e.g. SF-2026...)',
      verifyBtn: 'Verify Receipt',
      getInvolved: 'Get Involved',
      madeWithCompassion: 'Made with compassion for humanity.',
    },
  },
  hi: {
    orgName: 'साँवरिया फाउंडेशन',
    nav: {
      home: 'मुख्य पृष्ठ',
      about: 'हमारे बारे में',
      causes: 'हमारे कार्यक्रम',
      programs: 'हमारे कार्यक्रम',
      campaigns: 'अभियान',
      impact: 'हमारा प्रभाव',
      gallery: 'गैलरी',
      volunteer: 'स्वयंसेवक',
      verifyReceipt: 'रसीद सत्यापित करें',
      contact: 'संपर्क करें',
      donateNow: 'अभी दान करें',
      menu: 'मेनू',
      close: 'बंद करें',
      workSublinks: {
        animalWelfare: 'पशु कल्याण एवं श्वान सेवा',
        gauSeva: 'गौ सेवा',
        communityService: 'सामुदायिक सेवा',
        allWork: 'सभी कार्यक्रम देखें',
      },
    },
    hero: {
      kicker: 'साँवरिया फाउंडेशन · सेवा और करुणा',
      heading: 'हर भूखे बेसहारा श्वान को भोजन मिलना चाहिए',
      subtext:
        'सड़कों पर भूखे भटकते श्वानों को ताज़ा भोजन देने और नियमित आहार सेवा को आगे बढ़ाने में मदद करें।',
      primaryCta: 'अभी दान करें',
      secondaryCta: 'हमारे कार्य देखें',
      prevSlide: 'पिछली स्लाइड',
      nextSlide: 'अगली स्लाइड',
      pauseSlides: 'स्लाइडशो रोकें',
      resumeSlides: 'स्लाइडशो चलाएं',
      goToSlide: 'स्लाइड पर जाएं',
      carouselLabel: 'साँवरिया फाउंडेशन पशु कल्याण एवं गौ सेवा झलकियाँ',
      localizedDefaults: {
        'Every Hungry Street Dog Deserves a Meal': {
          heading: 'हर भूखे बेसहारा श्वान को भोजन मिलना चाहिए',
          description:
            'सड़कों पर भूखे भटकते श्वानों को ताज़ा भोजन देने और नियमित आहार सेवा को आगे बढ़ाने में मदद करें।',
          primaryCta: 'अभी दान करें',
          secondaryCta: 'हमारे कार्य देखें',
        },
        'A Safe Place for Every Rescued Animal': {
          heading: 'हर बचाए गए पशु के लिए सुरक्षित आश्रय',
          description:
            'बेसहारा और परित्यक्त पशुओं के भोजन, आश्रय और दैनिक देखभाल में सहयोग करें।',
          primaryCta: 'अभी दान करें',
          secondaryCta: 'हमारे कार्य देखें',
        },
        'A Little Care Goes a Long Way': {
          heading: 'थोड़ी सी सेवा बड़ा बदलाव लाती है',
          description:
            'गौमाता के लिए हरे चारे, भोजन और करुणामयी देखभाल हेतु गौ सेवा में योगदान दें।',
          primaryCta: 'अभी दान करें',
          secondaryCta: 'हमारे कार्य देखें',
        },
        'Stand Beside Animals in Need': {
          heading: 'ज़रूरतमंद पशुओं के साथ खड़े हों',
          description:
            'घायल, बीमार और असहाय सड़क पशुओं को समय पर इलाज और देखभाल दिलाने में मदद करें।',
          primaryCta: 'अभी दान करें',
          secondaryCta: 'हमारे कार्य देखें',
        },
        'Food, Water and Compassion': {
          heading: 'भोजन, स्वच्छ पानी और करुणा',
          description:
            'सड़क पर रहने वाले पशुओं तक नियमित भोजन और पीने का साफ पानी पहुँचाने में सहयोग करें।',
          primaryCta: 'अभी दान करें',
          secondaryCta: 'हमारे कार्य देखें',
        },
        'Together, We Can Make a Difference.': {
          heading: 'मिलकर हम एक बड़ा बदलाव ला सकते हैं',
          description:
            'दया का हर छोटा कदम मायने रखता है। पशु कल्याण, गौ सेवा, सामुदायिक भोजन वितरण और जनसेवा में हमारे साथ जुड़ें।',
          primaryCta: 'अभी दान करें',
          secondaryCta: 'हमारे कार्य देखें',
        },
      },
    },
    about: {
      kicker: 'हम कौन हैं',
      heading: 'मिलकर हम एक सकारात्मक बदलाव ला सकते हैं',
      p1: 'दया का हर छोटा कार्य मायने रखता है। पशु कल्याण, बेसहारा श्वान आहार सेवा, गौ सेवा, सामुदायिक सहयोग और ज़मीनी मानवीय पहलों के माध्यम से साँवरिया फाउंडेशन एक अधिक करुणामय समाज के निर्माण के लिए कार्यरत है।',
      p2: 'हमारा प्रयास हर कदम को सरल, ईमानदार और पारदर्शी बनाए रखना है ताकि शहर या गाँव का कोई भी व्यक्ति बिना किसी उलझन के भरोसा कर सके और सहयोग कर सके।',
      missionLabel: 'हमारा उद्देश्य',
      visionLabel: 'हमारा दृष्टिकोण',
      missionSummary: 'भूखे बेसहारा श्वानों को भोजन, गौ सेवा व पशु उपचार में सहयोग तथा ज़रूरतमंद परिवारों तक राशन, शिक्षा और स्वास्थ्य सहायता पहुँचाना।',
      readMore: 'और पढ़ें',
      pageTitle: 'साँवरिया फाउंडेशन के बारे में',
      governanceTitle: 'संस्था की जानकारी',
      orgLabel: 'संस्था का नाम',
      regLabel: 'पंजीकरण विवरण',
      regFallback: 'सत्यापन के बाद संस्था का पंजीकरण विवरण यहाँ प्रकाशित किया जाता है।',
      taxLabel: 'कर छूट स्थिति',
      taxVerified: 'सत्यापित',
      taxUnverified: 'सत्यापित स्वीकृति सक्रिय होने पर ही लागू',
      supportBtn: 'अभी दान करें',
    },
    causes: {
      kicker: 'हमारे कार्यक्षेत्र',
      heading: 'हम कैसे मदद करते हैं',
      subheading: 'पशु कल्याण, गौ सेवा और ज़रूरतमंद परिवारों तक सीधे पहुँचने वाले व्यावहारिक प्रयास।',
      viewCampaigns: 'अभियान देखें',
      exploreArea: 'विस्तार से देखें',
      items: [
        {
          slug: 'stray-dog-feeding',
          anchor: 'animal-welfare',
          title: 'बेसहारा श्वान आहार सेवा',
          desc: 'सड़क पर रहने वाले भूखे श्वानों को नियमित ताज़ा भोजन और स्वच्छ पानी उपलब्ध कराना।',
          image: '/assets/hero/slide-1-1280.webp',
        },
        {
          slug: 'animal-shelter-rescue',
          anchor: 'animal-welfare',
          title: 'पशु आश्रय एवं उपचार',
          desc: 'घायल, बीमार और असहाय पशुओं के इलाज, देखभाल व सुरक्षित आश्रय में मदद।',
          image: '/assets/hero/slide-4-1280.webp',
        },
        {
          slug: 'gau-seva',
          anchor: 'gau-seva',
          title: 'गौ सेवा',
          desc: 'गौमाता के लिए हरे चारे, पोषण, साफ आश्रय और दैनिक सेवा में सहयोग।',
          image: '/assets/hero/slide-3-1280.webp',
        },
        {
          slug: 'community-food-relief',
          anchor: 'community-service',
          title: 'सामुदायिक भोजन वितरण',
          desc: 'ज़रूरतमंद परिवारों तक राशन किट और आवश्यक भोजन पहुँचाने में मदद करें।',
          image: '/src/assets/images/hero_food_distribution_1796193275283.jpg',
        },
        {
          slug: 'education',
          anchor: 'community-service',
          title: 'बच्चों की शिक्षा',
          desc: 'बच्चों को कॉपी, किताबें और स्टेशनरी दिलाने में सहयोग करें।',
          image: '/src/assets/images/hero_community_education_1796193275271.jpg',
        },
        {
          slug: 'healthcare',
          anchor: 'community-service',
          title: 'स्वास्थ्य सेवा शिविर',
          desc: 'बुनियादी चिकित्सा जांच और स्वास्थ्य शिविरों में मदद करें।',
          image: '/src/assets/images/cause_healthcare_outreach_1796193275983.jpg',
        },
      ],
      focusAreas: [
        {
          id: 'animal-welfare',
          kicker: 'पशु कल्याण',
          title: 'बेसहारा श्वान आहार, आश्रय और उपचार सेवा',
          summary:
            'सड़कों पर रहने वाले श्वान और परित्यक्त पशु अक्सर भूख, प्यास और चोट से जूझते हैं। हमारे स्वयंसेवक नियमित भोजन, स्वच्छ पानी, प्राथमिक उपचार और सुरक्षित आश्रय में सहयोग करते हैं।',
          points: [
            'मोहल्लों में बेसहारा श्वानों के लिए नियमित व सुरक्षित आहार सेवा।',
            'गर्मी और सामान्य दिनों में पीने के साफ पानी के पात्रों की व्यवस्था।',
            'घायल और बीमार पशुओं के प्राथमिक उपचार व दवाइयों में सहयोग।',
          ],
          image: '/assets/hero/slide-2-1280.webp',
        },
        {
          id: 'gau-seva',
          kicker: 'गौ सेवा',
          title: 'गौमाता का संरक्षण, चारा और करुणामयी देखभाल',
          summary:
            'गौमाता की सेवा और सुरक्षा के लिए हरा चारा, पौष्टिक आहार, स्वच्छ आश्रय और दैनिक देखभाल व्यवस्था को सुदृढ़ करना।',
          points: [
            'प्रतिदिन हरे चारे, सूखे भूसे और स्वच्छ पानी की व्यवस्था।',
            'आश्रय स्थल की स्वच्छता, मौसम से बचाव और स्वास्थ्य देखभाल।',
            'स्थानीय दानदाताओं और स्वयंसेवकों के साथ मिलकर सेवा कार्य।',
          ],
          image: '/assets/hero/slide-3-1280.webp',
        },
        {
          id: 'community-service',
          kicker: 'सामुदायिक सेवा',
          title: 'राशन सहायता, शिक्षण सामग्री एवं स्वास्थ्य शिविर',
          summary:
            'जरूरतमंद परिवारों को सूखा राशन, स्कूल के बच्चों को कॉपी-किताबें और ग्रामीण व स्थानीय क्षेत्रों में प्राथमिक स्वास्थ्य शिविरों का सहयोग।',
          points: [
            'आर्थिक रूप से कमजोर परिवारों के लिए अनाज व सूखी राशन किट सहायता।',
            'स्कूल जाने वाले बच्चों के लिए कॉपियाँ, पेंसिल और शिक्षण सामग्री।',
            'स्थानीय स्तर पर प्राथमिक स्वास्थ्य जांच और सेवा अभियान।',
          ],
          image: '/src/assets/images/hero_food_distribution_1796193275283.jpg',
        },
      ],
    },
    campaigns: {
      kicker: 'प्रमुख अभियान',
      sectionHeading: 'सक्रिय सेवा अभियान',
      sectionSubtext:
        'किसी भी अभियान को चुनें, ज़रूरत को समझें और सुरक्षित रूप से मदद करें। यहाँ केवल सत्यापित राशि जोड़ी जाती है।',
      viewAll: 'सभी अभियान देखें',
      raised: 'एकत्रित राशि',
      goal: 'लक्ष्य',
      remaining: 'शेष लक्ष्य',
      donateNow: 'अभी दान करें',
      viewDetails: 'पूरा विवरण देखें',
      noCampaigns: 'अभी कोई अभियान सक्रिय नहीं है। कृपया जल्द ही दोबारा देखें।',
      searchPlaceholder: 'अभियान खोजें...',
      allCategories: 'सभी श्रेणियाँ',
      backToList: 'सभी अभियानों पर वापस जाएं',
      verifiedDonors: 'सहयोगी',
      donateToThis: 'अभी दान करें',
      recentSupporters: 'हाल के सहयोगी',
      detailQuestions: {
        whoTitle: 'किसे मदद की ज़रूरत है?',
        whoDefault:
          'बेसहारा पशु, स्थानीय परिवार, स्कूल जाने वाले बच्चे और बुज़ुर्ग जिन्हें समय पर सहायता की आवश्यकता है।',
        problemTitle: 'समस्या क्या है?',
        neededTitle: 'किस चीज़ की ज़रूरत है?',
        howUsedTitle: 'दान की राशि का उपयोग कैसे होगा?',
        howUsedDefault:
          'सत्यापित दान राशि का उपयोग सीधे इस अभियान से जुड़ी सेवा और आवश्यक सामग्री जुटाने में किया जाता है।',
        targetTitle: 'कुल लक्ष्य राशि क्या है?',
        helpTitle: 'आप कैसे मदद कर सकते हैं?',
        helpDefault:
          'आप ₹10 से लेकर अपनी इच्छानुसार किसी भी राशि का दान कर सकते हैं, या इस अभियान को अपने परिचितों के साथ साझा कर सकते हैं।',
      },
    },
    easyDonate: {
      kicker: 'आसान सहयोग',
      heading: 'आपका दान कैसे मदद करता है',
      subtext: 'सुरक्षित भुगतान के लिए नीचे दी गई राशि चुनें या अपनी पसंद की राशि लिखें।',
      tiers: [
        { amount: 100, desc: 'बेसहारा श्वानों के लिए ताज़ा भोजन और स्वच्छ पानी की व्यवस्था में सहयोग।' },
        { amount: 200, desc: 'गौ सेवा के अंतर्गत हरे चारे और दैनिक देखभाल में योगदान।' },
        { amount: 500, desc: 'घायल पशुओं के प्राथमिक उपचार या परिवार राशन किट में मदद।' },
        { amount: 1000, desc: 'आहार अभियान, पशु आश्रय और सामुदायिक सेवा कार्यों के विस्तार में सहयोग।' },
      ],
      customLabel: 'या कोई अन्य राशि लिखें (₹22 या अधिक)',
      customPlaceholder: 'राशि ₹ में लिखें',
      otherAmount: 'अन्य राशि',
      donateSelected: 'अभी दान करें',
    },
    donatePage: {
      title: 'सहयोग / दान करें',
      subtitle: 'नीचे दिए गए आसान चरणों का पालन करके सुरक्षित रूप से दान करें।',
      sandboxNoticeTitle: 'परीक्षण मोड सक्रिय है',
      sandboxNoticeBody:
        'इस सर्वर पर अभी लाइव पेमेंट गेटवे की जानकारी नहीं जोड़ी गई है। आप नीचे परीक्षण भुगतान पूरा करके रसीद और अभियान अपडेट की प्रक्रिया देख सकते हैं।',
      steps: [
        '1. राशि चुनें',
        '2. आपकी जानकारी',
        '3. भुगतान माध्यम',
        '4. सुरक्षित भुगतान',
        '5. रसीद',
      ],
      step1Title: 'चरण 1: राशि और अभियान चुनें',
      step1Label: 'आप किस अभियान में मदद करना चाहते हैं?',
      generalFund: 'सामान्य सहयोग कोष (जहाँ सबसे अधिक ज़रूरत हो)',
      customAmountLabel: 'या अपनी पसंद की राशि लिखें (कम से कम ₹22)',
      customAmountPlaceholder: 'राशि ₹ में लिखें (न्यूनतम ₹22)',
      step2Title: 'चरण 2: आपकी सामान्य जानकारी',
      fullNameLabel: 'आपका पूरा नाम *',
      fullNamePlaceholder: 'रसीद पर छपने वाला नाम',
      phoneLabel: 'मोबाइल / व्हाट्सएप नंबर *',
      phonePlaceholder: '10 अंकों का मोबाइल / व्हाट्सएप नंबर',
      emailLabel: 'ईमेल पता *',
      emailPlaceholder: 'रसीद भेजने के लिए ईमेल',
      cityAddressLabel: 'गाँव / शहर (वैकल्पिक)',
      cityAddressPlaceholder: 'आपका गाँव या शहर',
      noteLabel: 'शुभकामना संदेश (वैकल्पिक)',
      notePlaceholder: 'कोई संदेश लिखना चाहें तो लिखें',
      panToggle: 'पैन नंबर जोड़ें (केवल आवश्यकता होने पर)',
      panLabel: 'पैन नंबर (वैकल्पिक)',
      panHint: 'केवल वैधानिक रिकॉर्ड के लिए आवश्यक होने पर ही भरें।',
      anonymousLabel: 'सार्वजनिक सूची में मेरा नाम गुप्त रखें (आपकी रसीद पर आपका नाम रहेगा)',
      step3Title: 'चरण 3: उपलब्ध भुगतान माध्यम',
      paymentMethodGateway:
        'अधिकृत भारतीय पेमेंट गेटवे के माध्यम से सुरक्षित ऑनलाइन भुगतान (उपलब्ध माध्यम भुगतान विंडो में दिखेंगे)।',
      paymentMethodSandbox:
        'परीक्षण सत्यापन सिम्युलेटर (लाइव पेमेंट गेटवे अभी सेट नहीं है)।',
      summaryTitle: 'दान का सारांश',
      designationLabel: 'सहयोग क्षेत्र',
      amountLabel: 'कुल राशि',
      proceedBtn: 'भुगतान के लिए आगे बढ़ें',
      creatingOrder: 'भुगतान तैयार हो रहा है...',
      verifyingPayment: 'भुगतान की पुष्टि हो रही है...',
      backToCampaign: 'अभियान पर वापस जाएं',
      securityNote: 'हम कभी भी आपका एटीएम पिन, सीवीवी या यूपीआई पिन नहीं मांगते हैं।',
      sandboxConfirmTitle: 'चरण 4: परीक्षण भुगतान की पुष्टि करें',
      sandboxOrderDesc: 'ऑर्डर तैयार हुआ:',
      sandboxSuccessBtn: 'भुगतान पूरा करें (सफल)',
      sandboxPendingBtn: 'लंबित स्थिति दिखाएं',
      sandboxFailBtn: 'असफल भुगतान दिखाएं',
      errors: {
        minAmount: 'कृपया कम से कम ₹22 की राशि दर्ज करें।',
        invalidName: 'कृपया अपना पूरा नाम लिखें।',
        invalidPhone: 'कृपया सही मोबाइल या व्हाट्सएप नंबर दर्ज करें।',
        invalidEmail: 'कृपया सही ईमेल पता दर्ज करें।',
        generic: 'कुछ त्रुटि हुई। कृपया जानकारी जांचकर दोबारा प्रयास करें।',
      },
    },
    outcomes: {
      verifying: 'आपके दान की पुष्टि की जा रही है...',
      receiptUnavailable: 'रसीद उपलब्ध नहीं है',
      returnHome: 'मुख्य पृष्ठ पर जाएं',
      thankYouTitle: 'धन्यवाद! आपका दान सफलतापूर्वक प्राप्त हो गया है।',
      thankYouSubtitle: 'आपका दान साँवरिया फाउंडेशन द्वारा सत्यापित और दर्ज कर लिया गया है।',
      verifiedBadge: 'भुगतान सत्यापित',
      receiptNo: 'रसीद संख्या',
      donorName: 'दानदाता का नाम',
      anonTag: '(सार्वजनिक रूप से गुप्त)',
      amountVerified: 'प्राप्त राशि',
      campaignLabel: 'अभियान',
      txRef: 'भुगतान लेनदेन आईडी',
      statusLabel: 'स्थिति',
      statusVerified: 'सत्यापित',
      dateLabel: 'भुगतान तिथि',
      downloadReceipt: 'रसीद डाउनलोड करें',
      pendingTitle: 'आपके दान भुगतान की पुष्टि की जा रही है',
      pendingDesc:
        'आपके भुगतान की अभी पुष्टि नहीं हुई है। जब तक हम आपके लेनदेन की पुष्टि करते हैं, कृपया प्रतीक्षा करें।',
      checkStatus: 'भुगतान स्थिति जांचें',
      checking: 'जांच हो रही है...',
      failedTitle: 'आपका दान पूरा नहीं हो सका',
      failedDesc:
        'आपके भुगतान की सफलतापूर्वक पुष्टि नहीं हो सकी। आप अपना दान पूरा करने के लिए पुनः प्रयास कर सकते हैं।',
      retryBtn: 'भुगतान पुनः प्रयास करें',
      contactSupport: 'सहायता के लिए संपर्क करें',
      viewActiveQr: 'भुगतान क्यूआर देखें',
    },
    qrPay: {
      completeDonationTitle: 'अपना दान पूरा करें',
      amountToPayLabel: 'भुगतान की सटीक राशि',
      waitingForPayment: 'भुगतान की प्रतीक्षा है',
      beneficiaryLabel: 'लाभार्थी खाता',
      beneficiaryAccount: 'सत्यापित फाउंडेशन खाता',
      paymentRefLabel: 'भुगतान संदर्भ संख्या',
      campaignLabel: 'सहयोग अभियान',
      expiresInLabel: 'सत्र समाप्ति समय',
      scanInstructions:
        'Google Pay, PhonePe, Paytm, BHIM या किसी भी मान्य UPI ऐप से स्कैन करके भुगतान करें।',
      exactAmountLockedNote:
        'इस अनूठे क्यूआर कोड में आपकी सटीक दान राशि पहले से दर्ज है — आपको राशि टाइप करने की ज़रूरत नहीं होगी।',
      saveQrBtn: 'क्यूआर डाउनलोड करें',
      openUpiAppBtn: 'UPI ऐप से भुगतान करें',
      payViaCardBtn: 'कार्ड / नेटबैंकिंग से भुगतान करें',
      checkStatusBtn: 'भुगतान स्थिति जांचें',
      checkingBtn: 'जांच हो रही है...',
      cancelBtn: 'भुगतान रद्द करें',
      cancellingBtn: 'रद्द हो रहा है...',
      utrToggleTitle: 'क्या आपने पहले ही UPI से भुगतान कर दिया है? 12-अंकीय UTR दर्ज करें',
      utrLabel: 'UPI संदर्भ / UTR संख्या',
      utrPlaceholder: '12-अंकीय UPI Ref / UTR दर्ज करें',
      utrSubmitBtn: 'सत्यापन के लिए दर्ज करें',
      utrSubmittingBtn: 'सहेजा जा रहा है...',
      utrHelpNote:
        'UTR दर्ज करने के बाद आपका भुगतान सत्यापन समीक्षा में रहेगा। रसीद केवल स्वतंत्र पुष्टि के बाद जारी होगी।',
      backToAmounts: 'राशि बदलें',
    },
    trust: {
      kicker: 'विश्वास एवं पारदर्शिता',
      heading: 'आपका विश्वास हमारे लिए सर्वोपरि है',
      subtext: 'हम अपने हर कार्य में ईमानदारी, सादगी और पारदर्शिता बनाए रखते हैं।',
      pillars: [
        {
          title: 'सुरक्षित भुगतान प्रक्रिया',
          desc: 'भुगतान केवल कॉन्फ़िगर किए गए सुरक्षित भुगतान माध्यम से होता है।',
        },
        {
          title: 'सत्यापित दान रिकॉर्ड',
          desc: 'केवल पुष्टि किए गए भुगतान ही अभियान में गिने और दर्ज किए जाते हैं।',
        },
        {
          title: 'पारदर्शी अभियान जानकारी',
          desc: 'प्रत्येक अभियान का उद्देश्य, लक्ष्य और प्रगति स्पष्ट रूप से उपलब्ध है।',
        },
        {
          title: 'दाता की गोपनीयता',
          desc: 'आपका फोन और ईमेल गुप्त रहता है और गुप्त दान का विकल्प भी उपलब्ध है।',
        },
      ],
      linksTitle: 'उपयोगी लिंक एवं नीतियां',
      links: {
        about: 'हमारे बारे में',
        contact: 'संपर्क करें',
        privacy: 'गोपनीयता नीति',
        terms: 'नियम एवं शर्तें',
        refund: 'रिफंड एवं रद्दीकरण नीति',
        transparency: 'वित्तीय पारदर्शिता',
        allPolicies: 'सभी नीतियां (14+)',
        donationPolicy: 'दान नीति',
        transparencyPolicy: 'पारदर्शिता नीति',
        disclaimer: 'अस्वीकरण',
        cookiePolicy: 'कुकी नीति',
        grievancePolicy: 'शिकायत निवारण नीति',
        volunteerPolicy: 'स्वयंसेवक नीति',
        childSafeguarding: 'बाल सुरक्षा नीति',
        photoConsent: 'फोटो एवं मीडिया सहमति',
        receiptPolicy: 'रसीद नीति',
        dataRetention: 'डेटा संरक्षण नीति',
        accessibility: 'सुगम्यता विवरण',
      },
    },
    supporters: {
      heading: 'हाल के सत्यापित सहयोगी',
      subtext: 'प्रत्येक सत्यापित सहयोग किसी परिवार या बच्चे को वास्तविक सहारा देता है।',
      emptyMessage: 'आज किसी सक्रिय अभियान में पहला सहयोग दें।',
      donateBtn: 'अभी दान करें',
    },
    testimonials: {
      heading: 'लोग हमारे बारे में क्या कहते हैं',
      emptyMessage: 'समुदाय के अनुभव और विचार जल्द ही यहाँ प्रकाशित किए जाएंगे।',
    },
    faq: {
      kicker: 'सामान्य प्रश्न',
      heading: 'सहायता चाहिए? यहाँ उत्तर पाएं',
      subtitle: 'दान करने, रसीद पाने और हमारे कार्यों से जुड़े सरल उत्तर।',
      transparencyLink: 'वित्तीय पारदर्शिता देखें',
      items: [
        {
          q: 'साँवरिया फाउंडेशन क्या है?',
          a: 'साँवरिया फाउंडेशन एक सेवाभावी संस्था है जो पशु कल्याण, बेसहारा श्वान आहार सेवा, गौ सेवा तथा ज़रूरतमंद परिवारों तक भोजन, शिक्षा व स्वास्थ्य सहायता पहुँचाने का कार्य करती है।',
        },
        {
          q: 'मैं दान कैसे कर सकता हूँ?',
          a: 'किसी भी "अभी दान करें" बटन पर क्लिक करें, राशि चुनें (₹10 से शुरू), अपना नाम और मोबाइल नंबर भरें और भुगतान पूरा करें।',
        },
        {
          q: 'क्या मैं किसी विशेष अभियान में मदद कर सकता हूँ?',
          a: 'हाँ। किसी भी अभियान के "अभी दान करें" बटन पर क्लिक करने पर वह अभियान अपने-आप चुन लिया जाता है।',
        },
        {
          q: 'भुगतान के कौन-से माध्यम उपलब्ध हैं?',
          a: 'भुगतान पेज पर कॉन्फ़िगर किए गए भारतीय पेमेंट गेटवे के माध्यम से उपलब्ध विकल्प सुरक्षित रूप से दिखाए जाते हैं।',
        },
        {
          q: 'क्या मुझे दान की रसीद मिलेगी?',
          a: 'हाँ। जैसे ही आपका भुगतान सत्यापित होता है, आप तुरंत अपनी डिजिटल रसीद देख और डाउनलोड कर सकते हैं।',
        },
        {
          q: 'मैं साँवरिया फाउंडेशन के कार्यों में कैसे सहयोग कर सकता हूँ?',
          a: 'आप "अभी दान करें" के माध्यम से किसी भी सक्रिय अभियान में सहयोग दे सकते हैं, या संपर्क फ़ॉर्म के ज़रिए हमारी टीम से जुड़ सकते हैं।',
        },
        {
          q: 'मैं संस्था से संपर्क कैसे करूँ?',
          a: 'नीचे दिए गए संपर्क फ़ॉर्म के ज़रिए संदेश भेजें या पेज पर दिए गए फोन/ईमेल से संपर्क करें।',
        },
        {
          q: 'क्या मेरी व्यक्तिगत जानकारी सुरक्षित है?',
          a: 'हाँ। आपका मोबाइल नंबर और ईमेल कभी भी सार्वजनिक रूप से नहीं दिखाया जाता, और कार्ड या यूपीआई पिन हमारे सर्वर पर सुरक्षित नहीं रखे जाते।',
        },
        {
          q: 'क्या मैं गुप्त रूप से दान कर सकता हूँ?',
          a: 'हाँ। दान फ़ॉर्म में नाम गुप्त रखने का विकल्प चुनें ताकि सार्वजनिक सूची में आपका नाम न दिखे।',
        },
      ],
    },
    contact: {
      kicker: 'संपर्क करें',
      heading: 'हम आपसे सुनना चाहेंगे',
      subtext: 'यदि आपका कोई सवाल है या आप मदद करना चाहते हैं, तो सरल शब्दों में हमें संदेश भेजें।',
      phoneLabel: 'फोन',
      emailLabel: 'ईमेल',
      addressLabel: 'कार्यालय का पता',
      hoursLabel: 'संपर्क समय',
      nameLabel: 'आपका नाम *',
      namePlaceholder: 'अपना पूरा नाम लिखें',
      phoneInputLabel: 'मोबाइल नंबर',
      phonePlaceholder: '10 अंकों का मोबाइल नंबर',
      emailInputLabel: 'ईमेल पता *',
      messageLabel: 'आपका संदेश *',
      messagePlaceholder: 'अपना सवाल या संदेश यहाँ लिखें...',
      sendBtn: 'संदेश भेजें',
      sending: 'भेजा जा रहा है...',
      successMsg: 'धन्यवाद! आपका संदेश साँवरिया फाउंडेशन को भेज दिया गया है।',
    },
    footer: {
      description:
        'पशु कल्याण, बेसहारा श्वान सेवा, गौ सेवा और सामुदायिक सहायता में ईमानदारी व करुणा के साथ कार्यरत।',
      quickLinks: 'संस्था',
      causesCampaigns: 'कार्य एवं अभियान',
      policies: 'नीतियां',
      legalPolicies: 'कानूनी एवं नीतियां',
      connect: 'संपर्क',
      rights: 'सर्वाधिकार सुरक्षित।',
      adminLink: 'एडमिन लॉगिन',
      transparency: 'वित्तीय पारदर्शिता',
    },
    transparencyPage: {
      heading: 'वित्तीय पारदर्शिता',
      subtext:
        'नीचे दिए गए आंकड़े सीधे हमारी प्रणाली के सत्यापित दान रिकॉर्ड से लिए गए हैं। लंबित या असफल भुगतान कभी नहीं जोड़े जाते।',
      totalVerified: 'कुल सत्यापित दान राशि',
      verifiedCount: 'सत्यापित योगदान',
      uniqueDonors: 'कुल सहयोगी',
      campaignBreakdown: 'अभियान के अनुसार सत्यापित राशि',
      campaignCol: 'अभियान',
      raisedCol: 'प्राप्त राशि (सत्यापित)',
      goalCol: 'लक्ष्य राशि',
      donorsCol: 'सहयोगी',
      emptyCampaigns: 'अभी कोई प्रकाशित अभियान नहीं है।',
      regTitle: 'पंजीकरण एवं कर जानकारी',
      regEmpty: 'प्रशासन द्वारा सत्यापित होने पर संस्था का पंजीकरण विवरण यहाँ दिखाया जाएगा।',
    },
    sections: {
      heroHeadline: 'मिलकर हम एक बेहतर कल का निर्माण कर सकते हैं।',
      heroTagline: 'सेवा • सहयोग • समर्पण',
      impactKicker: 'सत्यापित प्रभाव',
      impactHeading: 'हर योगदान एक सकारात्मक बदलाव लाता है।',
      impactSubtext: 'जमीनी सत्यापन और प्रशासनिक जांच के बाद ही प्रमाणित आंकड़े यहाँ प्रकाशित किए जाते हैं।',
      pendingBadge: 'सत्यापन प्रक्रियाधीन',
      programsKicker: 'हमारे कार्यक्रम',
      programsHeading: 'जहाँ करुणा वास्तविक सेवा में बदलती है।',
      programsSubtext: 'समुदाय और बेजुबान पशुओं की सेवा हेतु समर्पित हमारे छह प्रमुख सेवा क्षेत्र।',
      whySupportKicker: 'विश्वास एवं सेवा',
      whySupportHeading: 'साँवरिया फाउंडेशन का समर्थन क्यों करें?',
      processKicker: 'सरल और सुरक्षित',
      processHeading: 'आपका सहयोग ज़मीन पर कैसे पहुँचता है',
      processSubtext: 'योगदान से लेकर सत्यापित प्रभाव तक की तीन पारदर्शी प्रक्रियाएँ।',
      processSteps: [
        {
          title: 'अभियान और राशि चुनें',
          desc: 'किसी सक्रिय अभियान या सामान्य कोष का चयन करें और ₹10 से लेकर अपनी इच्छानुसार राशि चुनें।',
        },
        {
          title: 'सुरक्षित भुगतान पूरा करें',
          desc: 'अधिकृत भारतीय भुगतान माध्यम से सुरक्षित रूप से दान करें — कोई भी पिन या कार्ड विवरण सुरक्षित नहीं रखा जाता।',
        },
        {
          title: 'आधिकारिक रसीद प्राप्त करें',
          desc: 'तुरंत अपनी सत्यापित डिजिटल रसीद डाउनलोड करें और अभियान की प्रगति देखें।',
        },
      ],
      valuesHeading: 'हमारे 7 मूल मूल्य',
      coreValues: [
        { title: 'मानवता', desc: 'हर व्यक्ति और समुदाय की गरिमा और सम्मान की रक्षा करना।' },
        { title: 'करुणा', desc: 'भूख, पीड़ा और असहाय पशुओं के प्रति सक्रिय दया और संवेदनशीलता।' },
        { title: 'सत्यनिष्ठा', desc: 'पंजीकरण, कार्यक्रमों और परिणामों को पूर्ण ईमानदारी से प्रस्तुत करना।' },
        { title: 'समानता', desc: 'बिना किसी भेदभाव के सभी जरूरतमंदों की समान भाव से सेवा करना।' },
        { title: 'पारदर्शिता', desc: 'स्पष्ट वित्तीय विवरण, सत्यापनीय रसीदें और खुली सार्वजनिक नीतियाँ।' },
        { title: 'जवाबदेही', desc: 'केवल गेटवे से सत्यापित दान को ही अभियान लक्ष्यों में शामिल करना।' },
        { title: 'सामुदायिक सहभागिता', desc: 'स्थानीय स्वयंसेवकों, परिवारों और समर्थकों के साथ मिलकर कार्य करना।' },
      ],
      galleryKicker: 'सेवा और समुदाय गैलरी',
      galleryHeading: 'दया के पल। बदलाव की कहानियाँ।',
      gallerySubtext: 'आहार सेवा, राशन वितरण, शिक्षण सामग्री और स्वास्थ्य शिविरों की झलकियाँ।',
      openGallery: 'पूरी गैलरी देखें',
      volunteerKicker: 'हमसे जुड़ें',
      volunteerHeading: 'स्वयंसेवक बनें',
      volunteerSubtext: 'पशु आहार सेवा, शिक्षा सहायता और सामुदायिक अभियानों में अपना समय व सहयोग दें।',
      newsletterKicker: 'ताज़ा अपडेट एवं रिपोर्ट',
      newsletterHeading: 'जुड़े रहें। प्रेरित रहें।',
      newsletterSubtext: 'सक्रिय अभियानों, सेवा कार्यों और प्रभाव रिपोर्ट की ईमानदार जानकारी प्राप्त करें।',
      newsletterEmailPlaceholder: 'अपना ईमेल पता लिखें',
      newsletterBtn: 'सदस्यता लें',
      newsletterSuccess: 'साँवरिया फाउंडेशन के अपडेट से जुड़ने के लिए धन्यवाद।',
      verifyTitle: 'दान रसीद सत्यापित करें',
      verifySubtitle: 'किसी भी साँवरिया फाउंडेशन रसीद संख्या (उदा. SF-20260401-XXXXXX) को दर्ज कर उसकी वैधता की पुष्टि करें।',
      verifyPlaceholder: 'रसीद संख्या दर्ज करें (जैसे SF-2026...)',
      verifyBtn: 'सत्यापित करें',
      getInvolved: 'सहयोग करें',
      madeWithCompassion: 'मानवता और सेवा की भावना से समर्पित।',
    },
  },
};
