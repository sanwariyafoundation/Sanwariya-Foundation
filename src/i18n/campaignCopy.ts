import type { Campaign } from '../types';
import type { Lang } from './translations';

const CAMPAIGN_TRANSLATIONS_HI: Record<
  string,
  {
    title: string;
    shortDesc: string;
    fullDesc: string;
    category: string;
    who: string;
    problem: string;
    needed: string;
    howUsed: string;
  }
> = {
  'community-nutrition-food-kit-drive': {
    title: 'परिवारों के लिए राशन और भोजन किट सहयोग',
    shortDesc: 'ज़रूरतमंद परिवारों तक आटा, चावल, दाल, तेल और आवश्यक सूखा राशन पहुँचाने का प्रयास।',
    fullDesc:
      'कई दिहाड़ी मजदूर और आर्थिक रूप से कमजोर परिवार रोज़ाना के भोजन की व्यवस्था करने में कठिनाई का सामना करते हैं। इस अभियान के माध्यम से परिवारों को बुनियादी सूखे राशन की किट उपलब्ध कराई जाती है ताकि कोई भी परिवार भूखा न सोए।',
    category: 'भोजन और पोषण',
    who: 'आर्थिक रूप से कमजोर परिवार, बुज़ुर्ग और दैनिक मजदूरी पर निर्भर घर।',
    problem: 'महंगाई और अनियमित काम के कारण कई घरों में बुनियादी राशन की कमी रहती है।',
    needed: 'अनाज, दाल, खाना पकाने का तेल और आवश्यक सूखा राशन पैकेट।',
    howUsed: 'आपकी सत्यापित राशि सीधे राशन सामग्री खरीदने और वितरण शिविरों के माध्यम से परिवारों तक पहुँचाने में उपयोग होती है।',
  },
  'childrens-learning-supplies-initiative': {
    title: 'बच्चों के लिए कॉपी, किताबें और स्कूल किट',
    shortDesc: 'पढ़ने वाले बच्चों को कॉपियाँ, पेंसिल, बस्ते और बुनियादी शिक्षण सामग्री उपलब्ध कराना।',
    fullDesc:
      'आर्थिक तंगी के कारण कई बच्चे आवश्यक कॉपियाँ और किताबें नहीं खरीद पाते, जिससे उनकी पढ़ाई बीच में छूटने का डर रहता है। इस अभियान से बच्चों को आवश्यक स्कूल सामग्री प्रदान की जाती है ताकि वे आत्मविश्वास के साथ पढ़ाई जारी रख सकें।',
    category: 'शिक्षा',
    who: 'ग्रामीण और शहरी गरीब बस्तियों के स्कूल जाने वाले बच्चे।',
    problem: 'कॉपियों, बस्तों और स्टेशनरी की कमी से बच्चों की पढ़ाई प्रभावित होती है।',
    needed: 'कॉपियाँ, पेंसिल, रबर, स्कूल बैग और अभ्यास पुस्तकें।',
    howUsed: 'हर सत्यापित दान से बच्चों के लिए शिक्षण किट तैयार कर सामुदायिक अध्ययन केंद्रों में वितरित की जाती है।',
  },
  'rural-primary-health-outreach-camp': {
    title: 'प्राथमिक स्वास्थ्य जांच एवं चिकित्सा सहायता शिविर',
    shortDesc: 'वंचित क्षेत्रों में बुनियादी स्वास्थ्य जांच, डॉक्टर परामर्श और ज़रूरी दवाइयों की सुविधा।',
    fullDesc:
      'ग्रामीण और दूरदराज़ के इलाकों में समय पर डॉक्टर की सलाह और बुनियादी जांच न मिल पाने से छोटी बीमारियाँ भी बड़ी परेशानी बन जाती हैं। इस अभियान से सामुदायिक स्वास्थ्य शिविर आयोजित कर प्राथमिक जांच और सहायता पहुँचाई जाती है।',
    category: 'स्वास्थ्य सेवा',
    who: 'गाँवों और वंचित बस्तियों के बुज़ुर्ग, महिलाएँ और बच्चे।',
    problem: 'नज़दीकी जांच और प्राथमिक चिकित्सा मार्गदर्शन की कमी।',
    needed: 'बुनियादी जांच उपकरण, सामान्य दवाइयाँ और डॉक्टर परामर्श शिविर की व्यवस्था।',
    howUsed: 'सत्यापित सहयोग राशि का उपयोग स्वास्थ्य जांच शिविर आयोजित करने और प्राथमिक दवाइयाँ उपलब्ध कराने में किया जाता है।',
  },
};

const CAMPAIGN_DETAIL_EN: Record<
  string,
  { who: string; problem: string; needed: string; howUsed: string }
> = {
  'community-nutrition-food-kit-drive': {
    who: 'Daily-wage families, elderly residents, and households facing temporary food hardship.',
    problem: 'Irregular income makes it difficult for vulnerable families to keep basic staple grains and pulses at home.',
    needed: 'Dry ration kits containing staple grains, pulses, cooking oil, and essential household food items.',
    howUsed: 'Verified donations go directly toward procuring food supplies and organising transparent community kit distributions.',
  },
  'childrens-learning-supplies-initiative': {
    who: 'School-going children from low-income families in local communities.',
    problem: 'Without basic notebooks, pencils, and school bags, children struggle to participate regularly in class.',
    needed: 'Notebooks, pencils, stationery sets, school bags, and simple reading books.',
    howUsed: 'Verified contributions fund student supply kits distributed directly to children and community study groups.',
  },
  'rural-primary-health-outreach-camp': {
    who: 'Elderly villagers, women, and children in underserved areas with limited clinic access.',
    problem: 'Minor illnesses often go unchecked when basic doctor consultations and screening are far away.',
    needed: 'Community health checkup camps, basic diagnostic screening, and essential primary medicines.',
    howUsed: 'Verified funds support organising outdoor medical screening camps and providing basic preventive care supplies.',
  },
};

export function getLocalizedCampaign(campaign: Campaign, lang: Lang) {
  const hi = CAMPAIGN_TRANSLATIONS_HI[campaign.slug];
  const enDetail = CAMPAIGN_DETAIL_EN[campaign.slug];

  if (lang === 'hi' && hi) {
    return {
      title: hi.title,
      shortDescription: hi.shortDesc,
      fullDescription: hi.fullDesc,
      categoryName: hi.category,
      who: hi.who,
      problem: hi.problem,
      needed: hi.needed,
      howUsed: hi.howUsed,
    };
  }

  return {
    title: campaign.title,
    shortDescription: campaign.short_description,
    fullDescription: campaign.full_description,
    categoryName: campaign.category_name || (lang === 'hi' ? 'सामुदायिक पहल' : 'Community Initiative'),
    who: enDetail?.who || null,
    problem: campaign.short_description,
    needed: enDetail?.needed || campaign.full_description,
    howUsed: enDetail?.howUsed || null,
  };
}
