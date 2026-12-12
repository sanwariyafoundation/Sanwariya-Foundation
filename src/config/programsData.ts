export interface ProgramDetail {
  slug: string;
  categoryMatch: string;
  title: string;
  titleHi: string;
  shortDesc: string;
  shortDescHi: string;
  image: string;
  overview: string;
  whoBenefits: string;
  activities: string[];
  howDonationsHelp: string;
}

export const PROGRAMS_CATALOG: ProgramDetail[] = [
  {
    slug: 'education',
    categoryMatch: 'Education',
    title: 'Education & Literacy Support',
    titleHi: 'शिक्षा एवं साक्षरता सहायता',
    shortDesc: 'Supplying notebooks, textbooks, school bags, and study essentials to children in underserved communities.',
    shortDescHi: 'वंचित परिवारों के बच्चों को कॉपियाँ, किताबें, स्कूल बैग और शिक्षण सामग्री उपलब्ध कराना।',
    image: '/src/assets/images/hero_community_education_1796193275271.jpg',
    overview:
      'Consistent access to stationery, school bags, and reading workbooks helps children stay confident in the classroom and reduces school dropouts caused by household financial strain.',
    whoBenefits:
      'Primary and middle-school students from daily-wage and rural households across our local outreach areas.',
    activities: [
      'Annual and mid-term distribution of student learning kits (notebooks, pencils, geometry boxes, and school bags).',
      'Support for community reading corners and foundational literacy sessions.',
      'Guidance for families on maintaining steady school attendance.',
    ],
    howDonationsHelp:
      'Every ₹251 to ₹501 contribution directly funds complete notebook and stationery packs for school-going children.',
  },
  {
    slug: 'food-nutrition',
    categoryMatch: 'Food & Nutrition',
    title: 'Food & Nutrition Relief',
    titleHi: 'भोजन एवं पोषण सहायता',
    shortDesc: 'Providing dry ration kits, staple grains, and freshly cooked meal drives for vulnerable families.',
    shortDescHi: 'ज़रूरतमंद परिवारों तक सूखा राशन, अनाज और ताज़ा भोजन पहुँचाने के सेवा प्रयास।',
    image: '/src/assets/images/hero_food_distribution_1796193275283.jpg',
    overview:
      'Temporary income loss, illness, or old age can leave vulnerable households without daily staple grains. Our nutrition drives organise balanced dry-ration kits and community meals with dignity.',
    whoBenefits:
      'Elderly residents without family support, daily-wage households, and families experiencing acute hardship.',
    activities: [
      'Assembling hygienic dry-ration kits containing wheat flour, rice, lentils, cooking oil, and spices.',
      'Organising seasonal warm meal distributions in coordination with community volunteers.',
      'Transparent record-keeping of kit distributions managed through the foundation team.',
    ],
    howDonationsHelp:
      'Verified funds go straight toward wholesale grain procurement and sealed household ration kit assembly.',
  },
  {
    slug: 'healthcare',
    categoryMatch: 'Healthcare',
    title: 'Healthcare & Medical Outreach',
    titleHi: 'स्वास्थ्य सेवा एवं चिकित्सा शिविर',
    shortDesc: 'Organising primary health checkup camps, essential preventive medicines, and community hygiene guidance.',
    shortDescHi: 'ग्रामीण एवं स्थानीय क्षेत्रों में प्राथमिक स्वास्थ्य जांच शिविर और बुनियादी चिकित्सा सहायता।',
    image: '/src/assets/images/cause_healthcare_outreach_1796193275983.jpg',
    overview:
      'Preventive screenings and early medical consultations prevent treatable ailments from becoming emergencies. We partner with local doctors and volunteers to bring primary care closer to neighbourhoods.',
    whoBenefits:
      'Senior citizens, mothers, children, and outdoor workers with limited access to neighbourhood clinics.',
    activities: [
      'Primary blood-pressure, haemoglobin, and general wellness screening camps.',
      'Distribution of basic hygiene and first-aid essentials.',
      'Referral guidance to public hospitals when specialist follow-up is needed.',
    ],
    howDonationsHelp:
      'Contributions support basic diagnostic camp logistics, first-aid consumables, and preventive care outreach.',
  },
  {
    slug: 'women-empowerment',
    categoryMatch: 'Women Empowerment',
    title: 'Women Empowerment & Livelihood',
    titleHi: 'महिला सशक्तिकरण एवं आजीविका',
    shortDesc: 'Supporting skill training, self-reliance groups, and practical livelihood guidance for women.',
    shortDescHi: 'महिलाओं के कौशल विकास, स्वावलंबन और आजीविका प्रशिक्षण के लिए सहयोग।',
    image: '/src/assets/images/about_foundation_supplies_1796193276396.jpg',
    overview:
      'Strengthening women’s economic independence creates lasting stability for entire households. We focus on foundational tailoring, artisan craft support, and practical financial literacy awareness.',
    whoBenefits:
      'Women from low-income urban neighbourhoods and rural clusters seeking sustainable home-based skills.',
    activities: [
      'Community workshops on practical vocational and craft skills.',
      'Guidance on household budgeting, digital payments, and savings awareness.',
      'Linking local women groups with community welfare drives.',
    ],
    howDonationsHelp:
      'Donations help underwrite workshop materials, basic sewing/craft training supplies, and training coordination.',
  },
  {
    slug: 'community-development',
    categoryMatch: 'Community Development',
    title: 'Community Development & Humanitarian Relief',
    titleHi: 'सामुदायिक विकास एवं मानवीय सहायता',
    shortDesc: 'Seasonal winter relief, clean drinking water stations, and grassroots humanitarian support.',
    shortDescHi: 'शीतकालीन कंबल वितरण, स्वच्छ पेयजल और स्थानीय सामुदायिक सहयोग कार्य।',
    image: '/assets/hero/slide-6-1280.webp',
    overview:
      'Responsive local action addresses urgent seasonal needs—from summer drinking water stations and winter woollens to clean neighbourhood drives organised with local residents.',
    whoBenefits:
      'Outdoor workers, shelterless individuals, and underserved neighbourhoods during peak summer and winter months.',
    activities: [
      'Summer clean drinking water points and hydration support.',
      'Winter blanket and warm clothing distribution drives.',
      'Collaborative neighbourhood cleanliness and civic awareness drives.',
    ],
    howDonationsHelp:
      'Supports timely procurement of blankets, water containers, and neighbourhood relief supplies.',
  },
  {
    slug: 'animal-welfare',
    categoryMatch: 'Animal Welfare',
    title: 'Animal Welfare, Stray Dog Feeding & Gau Seva',
    titleHi: 'पशु कल्याण, बेसहारा श्वान सेवा एवं गौ सेवा',
    shortDesc: 'Daily fresh meals for street dogs, first-aid rescue care, clean water bowls, and compassionate Gau Seva.',
    shortDescHi: 'बेसहारा श्वानों को ताज़ा भोजन, घायल पशुओं का उपचार, स्वच्छ पानी और गौ सेवा।',
    image: '/assets/hero/slide-1-1280.webp',
    overview:
      'Voiceless street animals and abandoned cattle depend on community kindness for food, water, and emergency medical attention. Our volunteers maintain daily feeding routes, shelter care, and Gau Seva fodder support.',
    whoBenefits:
      'Hungry street dogs, injured or ill community animals, and cows in need of daily green fodder and shelter care.',
    activities: [
      'Regular neighbourhood stray dog feeding routes with nutritious, safe food and clean drinking water.',
      'Green fodder, dry hay, and shelter upkeep for cows through dedicated Gau Seva.',
      'First-aid, medicine support, and safe recovery assistance for injured or vulnerable street animals.',
    ],
    howDonationsHelp:
      'Every ₹101–₹1,001 feeds hungry street dogs, refills water bowls, or contributes directly toward Gau Seva fodder.',
  },
];
