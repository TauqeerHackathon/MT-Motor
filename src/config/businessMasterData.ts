import type { CmsContent, SiteSettings } from '../types/domain';

export const BRAND_LOGO_PROPOSED_PATH =
  '/assets/aistudio/Sleek_Red_and_Gold_Car_Emblem__1__14b3aa4d.png';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  businessName: 'MT MOTORS & MT CAR DEALS',
  primaryDisplayName: 'MT MOTORS',
  alternativeBusinessName: 'MT Car Deals',
  businessCategory: 'Pre-Owned Car Dealership',
  whatsappBusinessCategory: 'Vehicle service',
  address:
    'Shop No. 34, Ground Floor, Aarohi Complex, Sector H, Purania, Aliganj, Lucknow, Uttar Pradesh 226024, India',
  phone: '+91 9453131473',
  phoneUrl: 'tel:+919453131473',
  email: 'mtcarsdeals@gmail.com',
  emailUrl: 'mailto:mtcarsdeals@gmail.com',
  candidateWhatsappUrl: 'https://wa.me/919453131473',
  whatsappConfirmedByDealer: false,
  whatsappTemplates: {
    vehicleEnquiry:
      'Hello MT Motors, I am interested in the {vehicleTitle}, advertised at {price}. Please confirm availability, vehicle condition and the final price.',
    testDrive:
      'Hello MT Motors, I would like to request a test drive for {vehicleTitle} at your Aliganj, Lucknow showroom.',
    sellCar:
      'Hello MT Motors, I want to sell my car ({vehicleTitle}). Please share the assessment process at your Lucknow showroom.',
    exchange:
      'Hello MT Motors, I am interested in exchanging my car towards {vehicleTitle}. Please let me know when I can visit.',
    finance:
      'Hello MT Motors, I would like to discuss financing options for {vehicleTitle}. Please contact me.',
    showroomVisit:
      'Hello MT Motors, I plan to visit your Aarohi Complex, Aliganj showroom. Please confirm today’s visiting hours.',
    callback:
      'Hello MT Motors, please arrange a callback regarding pre-owned cars in Lucknow.',
  },
  businessHours: 'Monday to Sunday, 10:00 AM to 7:00 PM (subject to dealer confirmation)',
  openingHour24: 10,
  closingHour24: 19,
  showroomHourlySlotCapacity: 2,
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  branding: {
    mainLogoUrl: BRAND_LOGO_PROPOSED_PATH,
    darkLogoUrl: BRAND_LOGO_PROPOSED_PATH,
    mobileLogoUrl: BRAND_LOGO_PROPOSED_PATH,
    faviconUrl: BRAND_LOGO_PROPOSED_PATH,
    socialShareImageUrl: BRAND_LOGO_PROPOSED_PATH,
    primaryColor: '#B51224',
    secondaryColor: '#F4B321',
    officialLogoConfirmed: false,
  },
  socialLinks: {
    instagramUsername: '@mt_car_deals_',
    instagramUrl: 'https://www.instagram.com/mt_car_deals_/',
    instagramHistoricalFollowers: 224,
    facebookPageName: 'MT Motors',
    facebookUrl: '', // Pending dealer verification — never invent official URL
    facebookDiscoveryReferenceAdminOnly:
      'https://www.facebook.com/search/pages/?q=MT%20Motors%20Lucknow',
    facebookHistoricalLikes: 18,
    youtubeUrl: '', // Pending dealer verification
    googlePlaceId: 'ChIJtf-bXwBXmTkR3nN4unfIaaY',
    googleBusinessProfileUrl:
      'https://www.google.com/maps/search/?api=1&query=MT+Car+Deals+Aliganj+Lucknow&query_place_id=ChIJtf-bXwBXmTkR3nN4unfIaaY',
    googleMapsDirectionsUrl:
      'https://www.google.com/maps/dir/?api=1&destination=MT+Car+Deals+Aliganj+Lucknow&destination_place_id=ChIJtf-bXwBXmTkR3nN4unfIaaY',
    googleMapsEmbedUrl:
      'https://maps.google.com/maps?q=MT%20Car%20Deals%20Aarohi%20Complex%20Aliganj%20Lucknow&t=&z=16&ie=UTF8&iwloc=&output=embed',
    olxProfileUrl: 'https://www.olx.in/profile/431532751',
    olxSellerId: '431532751',
    carwaleProfileUrl: 'https://www.carwale.com/used/lucknow/dealers/mt-car-deal/',
    existingWebsiteUrl: 'https://mtmotors.shop/',
    justdialUrl:
      'https://www.justdial.com/Lucknow/Mt-Motors-Second-Hand-Car-Aliganj/0522PX522-X522-240527213449-T8Y8_BZDET',
  },
  integrations: {
    metaPixelId: '',
    metaConversionsApiEnabled: false,
    metaTestMode: true,
    metaConsentRequired: true,
    metaInstantFormsConfigured: false,
    metaFacebookPageId: '',
    ga4MeasurementId: '',
    gtmContainerId: '',
    gscVerificationCode: '',
    analyticsApproved: false,
    emailNotificationsEnabled: false,
    whatsappApiConfigured: false,
    autoSyncEnabled: false,
    dataRetentionDays: 365,
  },
  updatedAt: '2026-12-05T10:00:00+05:30',
  updatedBy: 'system',
};

export const DEFAULT_CMS_CONTENT: CmsContent = {
  heroHeadlineEn: 'Your Next Car. Your Next Journey.',
  heroHeadlineHi: 'आपकी अगली कार। आपका अगला सफ़र।',
  heroDescriptionEn:
    'Explore cars across different brands, budgets and lifestyles with MT Motors & MT Car Deals in Aliganj, Lucknow.',
  heroDescriptionHi:
    'आरोही कॉम्प्लेक्स, पुरनिया, अलीगंज, लखनऊ में MT MOTORS & MT CAR DEALS के साथ विभिन्न ब्रांड्स, बजट और श्रेणियों में प्री-ओन्ड कारें देखें।',
  tagline: 'Discover Premium Pre-Owned Cars in Lucknow.',
  aboutHeading: 'About MT MOTORS & MT CAR DEALS',
  aboutBody:
    'Located at Shop No. 34, Ground Floor, Aarohi Complex, Sector H, Purania, Aliganj, Lucknow (UP 226024), MT MOTORS & MT CAR DEALS assists car buyers and sellers across Lucknow with pre-owned vehicle sourcing, showroom inspections, car exchanges, and purchase guidance. Vehicle availability, final pricing, and documentation status are confirmed directly at the dealership.',
  services: [
    {
      id: 'srv-buy',
      title: 'Pre-Owned Car Catalogue',
      description:
        'Explore hatchbacks, sedans, SUVs, and CNG vehicles with clear source provenance and direct dealer confirmation.',
    },
    {
      id: 'srv-sell',
      title: 'Sell Your Car in Lucknow',
      description:
        'Submit your vehicle details online to schedule an in-person inspection and dealer valuation at our Aliganj showroom.',
    },
    {
      id: 'srv-exchange',
      title: 'Car Exchange Assistance',
      description:
        'Upgrade your existing car with transparent showroom evaluation and indicative exchange value estimates.',
    },
    {
      id: 'srv-finance',
      title: 'EMI Planning & Finance Enquiry',
      description:
        'Estimate monthly instalments with our reducing-balance EMI calculator and request assistance with financing options.',
    },
  ],
  faqs: [
    {
      id: 'faq-1',
      question: 'Where is the MT MOTORS showroom located?',
      answer:
        'Shop No. 34, Ground Floor, Aarohi Complex, Sector H, Purania, Aliganj, Lucknow, Uttar Pradesh 226024, India.',
    },
    {
      id: 'faq-2',
      question: 'Are all listed vehicles guaranteed to be immediately available?',
      answer:
        'No. Because pre-owned vehicles are unique units also referenced across dealer portals, availability marked as Unconfirmed should always be verified directly with the dealership before visiting.',
    },
    {
      id: 'faq-3',
      question: 'How do I book a test drive?',
      answer:
        'Select your preferred vehicle and submit a test-drive request with your preferred date and time within showroom hours (10:00 AM to 7:00 PM IST). Our team will confirm the slot.',
    },
    {
      id: 'faq-4',
      question: 'Is the EMI calculator figure a guaranteed loan offer?',
      answer:
        'No. The EMI calculator provides an illustrative mathematical estimate only. Final loan eligibility, interest rates, and approval depend on lender assessment.',
    },
  ],
  privacyPolicy:
    'MT MOTORS & MT CAR DEALS collects only the contact details and vehicle preferences you explicitly submit through enquiry, test-drive, sell-car, exchange, or finance forms. Customer personal information is restricted to authorized dealership staff for responding to your request. We do not collect Aadhaar, PAN, or banking credentials via public web forms. You may request access to or deletion of your enquiry records by contacting mtcarsdeals@gmail.com or +91 9453131473. Please review legal policies with qualified counsel prior to public commercial launch.',
  termsAndConditions:
    'All vehicle listings, specifications, and prices displayed on this platform are subject to physical verification and dealer confirmation at Shop No. 34, Aarohi Complex, Aliganj, Lucknow. Submitting a test-drive, valuation, exchange, or finance request does not constitute a binding sale agreement or guaranteed loan approval.',
  disclaimer:
    'Source-referenced catalogue records preserve historical marketplace provenance (OLX Seller ID 431532751 / CarWale). Vehicles without dealer-approved photography display an official MT MOTORS placeholder rather than substituted stock images. Brand emblem currently shown is a proposed concept pending final commercial approval.',
  footerNote: 'MT MOTORS & MT CAR DEALS · Aliganj, Lucknow · Platform engineered by GXA Tech.',
  seoDefaultTitle: 'MT MOTORS & MT CAR DEALS — Pre-Owned Cars in Aliganj, Lucknow',
  seoDefaultDescription:
    'Browse pre-owned cars in Aliganj, Lucknow at MT MOTORS & MT CAR DEALS. Check catalogue listings, calculate EMI, book test drives, or request a car valuation.',
  allowPublicIndexing: false,
};

export interface CampaignLandingConfig {
  slug: string;
  title: string;
  headline: string;
  subheadline: string;
  metaDescription: string;
  introParagraph: string;
  filter: {
    maxPrice?: number;
    bodyType?: string;
    fuel?: string;
    transmission?: string;
    mode?: 'sell' | 'test-drive';
  };
}

export const CAMPAIGN_LANDING_PAGES: CampaignLandingConfig[] = [
  {
    slug: 'used-cars-lucknow',
    title: 'Used Cars in Lucknow — MT MOTORS & MT CAR DEALS',
    headline: 'Pre-Owned & Used Cars in Lucknow',
    subheadline: 'Visit our Aliganj showroom or enquire online for current availability and inspection.',
    metaDescription:
      'Browse pre-owned and second-hand cars in Lucknow at MT MOTORS & MT CAR DEALS, Aarohi Complex, Aliganj.',
    introParagraph:
      'MT MOTORS & MT CAR DEALS serves buyers across Aliganj, Purania, Jankipuram, Vikas Nagar, Gomti Nagar, and Indira Nagar with transparent pre-owned vehicle listings and direct showroom support.',
    filter: {},
  },
  {
    slug: 'second-hand-cars-aliganj',
    title: 'Second Hand Cars in Aliganj, Lucknow — MT MOTORS',
    headline: 'Second Hand Cars in Aliganj, Purania',
    subheadline: 'Showroom located at Shop No. 34, Ground Floor, Aarohi Complex, Sector H, Purania.',
    metaDescription:
      'Looking for second-hand cars in Aliganj, Lucknow? Inspect pre-owned hatchbacks, sedans, and SUVs at MT MOTORS.',
    introParagraph:
      'Conveniently located in Sector H, Purania, Aliganj, our showroom makes it straightforward to inspect pre-owned vehicles in person, review paperwork, and arrange a test drive.',
    filter: {},
  },
  {
    slug: 'cars-under-3-lakh',
    title: 'Used Cars Under 3 Lakh in Lucknow — MT MOTORS',
    headline: 'Pre-Owned Cars Under ₹3 Lakh in Lucknow',
    subheadline: 'Budget-friendly city hatchbacks and commuter cars, subject to showroom availability.',
    metaDescription:
      'Explore pre-owned cars under ₹3 Lakh in Lucknow at MT MOTORS, Aliganj. Check availability and book a test drive.',
    introParagraph:
      'First-time drivers and daily city commuters looking for reliable cars under ₹3,00,000 can browse matching listings below or request an inventory alert from our Aliganj showroom.',
    filter: { maxPrice: 300000 },
  },
  {
    slug: 'cars-under-5-lakh',
    title: 'Used Cars Under 5 Lakh in Lucknow — MT MOTORS',
    headline: 'Pre-Owned Cars Under ₹5 Lakh in Lucknow',
    subheadline: 'Popular Maruti Suzuki, Hyundai, and Tata models for Lucknow roads.',
    metaDescription:
      'Find second-hand cars under ₹5 Lakh in Lucknow at MT MOTORS & MT CAR DEALS, Aliganj.',
    introParagraph:
      'Discover practical family hatchbacks, compact sedans, and CNG cars priced up to ₹5,00,000. Contact our team to confirm live availability and final showroom pricing.',
    filter: { maxPrice: 500000 },
  },
  {
    slug: 'cars-under-8-lakh',
    title: 'Used Cars Under 8 Lakh in Lucknow — MT MOTORS',
    headline: 'Pre-Owned Cars Under ₹8 Lakh in Lucknow',
    subheadline: 'Well-equipped sedans, compact SUVs, and highway-ready pre-owned cars.',
    metaDescription:
      'Shop pre-owned cars under ₹8 Lakh in Lucknow at MT MOTORS, Aliganj. Compare features and estimate EMI.',
    introParagraph:
      'Step up to spacious sedans and compact SUVs under ₹8,00,000 with easy EMI estimation and direct dealer inspection at Aarohi Complex, Aliganj.',
    filter: { maxPrice: 800000 },
  },
  {
    slug: 'cars-under-10-lakh',
    title: 'Used Cars Under 10 Lakh in Lucknow — MT MOTORS',
    headline: 'Pre-Owned Cars Under ₹10 Lakh in Lucknow',
    subheadline: 'Premium SUVs, sedans, and feature-rich family vehicles in Lucknow.',
    metaDescription:
      'Explore quality used cars under ₹10 Lakh in Lucknow from MT MOTORS & MT CAR DEALS.',
    introParagraph:
      'Compare pre-owned SUVs, automatic models, and executive sedans priced up to ₹10,00,000. Request a callback to verify stock availability.',
    filter: { maxPrice: 1000000 },
  },
  {
    slug: 'used-suv-cars-lucknow',
    title: 'Used SUV Cars in Lucknow — MT MOTORS & MT CAR DEALS',
    headline: 'Pre-Owned SUV & Compact SUV Cars in Lucknow',
    subheadline: 'High ground clearance SUVs suited for Uttar Pradesh highways and city travel.',
    metaDescription:
      'Browse used SUVs and compact SUVs in Lucknow at MT MOTORS, Aliganj. Schedule an inspection and test drive.',
    introParagraph:
      'From compact urban crossovers to seven-seat highway SUVs, view matching pre-owned SUVs and schedule a physical inspection at our Aliganj showroom.',
    filter: { bodyType: 'SUV' },
  },
  {
    slug: 'used-cng-cars-lucknow',
    title: 'Used CNG Cars in Lucknow — MT MOTORS',
    headline: 'Pre-Owned CNG Cars in Lucknow',
    subheadline: 'Fuel-efficient Petrol + CNG vehicles for economical daily commuting.',
    metaDescription:
      'Find second-hand CNG cars in Lucknow at MT MOTORS & MT CAR DEALS, Aliganj.',
    introParagraph:
      'Save on running costs with pre-owned factory-fitted and endorsed CNG vehicles. Ask our showroom team to confirm cylinder endorsement and RC documentation.',
    filter: { fuel: 'CNG' },
  },
  {
    slug: 'automatic-cars-lucknow',
    title: 'Used Automatic Cars in Lucknow — MT MOTORS',
    headline: 'Pre-Owned Automatic Cars in Lucknow',
    subheadline: 'AMT, CVT, and Automatic transmission cars for effortless city driving.',
    metaDescription:
      'Explore used automatic transmission cars in Lucknow at MT MOTORS, Aliganj.',
    introParagraph:
      'Navigate Lucknow traffic comfortably with automatic, AMT, and CVT pre-owned cars. Submit an enquiry if your preferred automatic model is currently being sourced.',
    filter: { transmission: 'Automatic' },
  },
  {
    slug: 'family-cars-lucknow',
    title: 'Used Family Cars in Lucknow — MT MOTORS',
    headline: 'Spacious Pre-Owned Family Cars in Lucknow',
    subheadline: 'Comfortable sedans, MUVs, and 5-to-7 seater SUVs for family journeys.',
    metaDescription:
      'Browse spacious pre-owned family cars, sedans, and MUVs in Lucknow at MT MOTORS.',
    introParagraph:
      'Compare comfortable family sedans, MUVs, and SUVs with generous cabin and boot space. Book a family test-drive visit at Aarohi Complex, Aliganj.',
    filter: { bodyType: 'Family' },
  },
  {
    slug: 'luxury-used-cars-lucknow',
    title: 'Luxury Used Cars in Lucknow — MT MOTORS',
    headline: 'Premium & Executive Pre-Owned Cars in Lucknow',
    subheadline: 'Upper-segment sedans and premium SUVs sourced on request.',
    metaDescription:
      'Enquire about luxury and executive pre-owned cars in Lucknow with MT MOTORS & MT CAR DEALS.',
    introParagraph:
      'Looking for an executive sedan or premium SUV? View matching catalogue entries below or share your exact specification for bespoke sourcing in Lucknow.',
    filter: { bodyType: 'Luxury' },
  },
  {
    slug: 'sell-your-car-lucknow',
    title: 'Sell Your Car in Lucknow — MT MOTORS & MT CAR DEALS',
    headline: 'Sell Your Used Car in Lucknow',
    subheadline: 'Request a transparent in-person inspection and dealer offer in Aliganj.',
    metaDescription:
      'Sell your used car in Lucknow directly to MT MOTORS & MT CAR DEALS. Submit car details for showroom inspection.',
    introParagraph:
      'Share your car details and preferred assessment date below. Our team inspects vehicles in person before making a firm purchase offer — no misleading automated price promises.',
    filter: { mode: 'sell' },
  },
  {
    slug: 'book-test-drive-lucknow',
    title: 'Book a Test Drive in Lucknow — MT MOTORS',
    headline: 'Book a Showroom Test Drive in Aliganj, Lucknow',
    subheadline: 'Choose a vehicle and preferred IST time slot between 10:00 AM and 7:00 PM.',
    metaDescription:
      'Schedule a pre-owned car test drive at MT MOTORS & MT CAR DEALS, Aarohi Complex, Aliganj, Lucknow.',
    introParagraph:
      'Select your preferred vehicle and visiting window below. Every request is checked against showroom availability and confirmed directly by our team.',
    filter: { mode: 'test-drive' },
  },
];
