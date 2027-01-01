export type DisplayUnit = 'ft' | 'mm' | 'in';

export type QuoteStatus = 'draft' | 'sent' | 'followup' | 'accepted' | 'rejected' | 'cancelled';

export type ProfileSeries =
  | '60-series'
  | '80-series'
  | '95-series'
  | '112-series'
  | 'villa-series';

export type WindowType =
  | 'sliding-2'
  | 'sliding-2-5'
  | 'sliding-3'
  | 'sliding-4'
  | 'casement-2'
  | 'casement-1'
  | 'fixed'
  | 'top-hung'
  | 'sliding-fixed-bottom'
  | 'sliding-fixed-top'
  | 'french-door'
  | 'french-sliding-door-3'
  | 'french-sliding-door-4'
  | 'casement-door'
  | 'casement-double-door'
  | 'bi-fold-door'
  | 'louver-partition'
  | 'custom-sketch';

export type FrameColor =
  | 'white'
  | 'anthracite'
  | 'golden-oak'
  | 'dark-walnut'
  | 'matte-black';

export type GlassType =
  | 'clear-5mm'
  | 'tinted-grey'
  | 'tinted-bronze'
  | 'tinted-blue'
  | 'frosted'
  | 'dgu-double'
  | 'toughened-8mm';

export type OpenDirection = 'left' | 'right' | 'both';

export type HardwareKey =
  | 'rollers'
  | 'locking'
  | 'hinges'
  | 'handles'
  | 'gaskets'
  | 'reinforcement'
  | 'fasteners'
  | 'sealant';

export interface WarrantyConfig {
  profileYears: number;
  hardwareYears: number;
  workmanshipYears: number;
  glassNote: string;
  coverageSummary: string;
  exclusions: string;
  careGuide: string;
}

export interface HardwareEntry {
  brand: string;
  grade: string;
  spec: string;
}

export type HardwareSpecs = Record<HardwareKey, HardwareEntry>;

export interface BankDetails {
  accountName: string;
  accountNumber: string;
  bankName: string;
  ifsc: string;
  branch: string;
}

export interface CompanySettings {
  ownerId: string;
  companyName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  gstin: string;
  coverLetter: string;
  bankDetails: BankDetails;
  terms: string;
  defaultGstPercent: number;
  defaultValidityDays: number;
  minBillableSqFt: number;
  meshRatePerSqFt: number;
  grillRatePerSqFt: number;
  installationPerSqFt: number;
  exhaustCutoutFlat: number;
  frameRates: Record<FrameColor, number>;
  seriesAddons: Record<ProfileSeries, number>;
  glassUpgrades: Record<GlassType, number>;
  warranty: WarrantyConfig;
  hardware: HardwareSpecs;
}

export interface QuotationHeader {
  id: string;
  ownerId: string;
  quoteNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerAddress: string;
  siteName: string;
  profileWarranty: string;
  hardwareWarranty: string;
  serviceWarranty: string;
  quoteDate: string; // YYYY-MM-DD
  validityDays: number;
  status: QuoteStatus;
  followUpDate?: string; // YYYY-MM-DD (follow-up, accepted, or rejected date)
  rejectionReason?: string;
  statusNote?: string;
  notes: string;
  gstPercent: number;
  discountPercent: number;
  installationCharge: number;
  transportCharge: number;
  totalItems: number;
  totalQty: number;
  totalAreaSqFt: number;
  subtotal: number;
  grandTotal: number;
  paidAmount: number;
  paidOutAmount: number;
  invoiceNumber: string;
  invoiceDate: string; // YYYY-MM-DD
  createdAtMs?: number;
  updatedAtMs?: number;
}

export type PaymentDirection = 'in' | 'out';

export type PaymentMode = 'UPI' | 'NEFT/RTGS' | 'Cash' | 'Cheque' | 'Card' | 'Other';

export interface PaymentRecord {
  id: string;
  ownerId: string;
  quoteId: string;
  direction: PaymentDirection;
  stage: string;
  amount: number;
  paymentDate: string; // YYYY-MM-DD
  mode: PaymentMode;
  reference: string;
  note: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface QuotationItem {
  id: string;
  ownerId: string;
  quoteId: string;
  sortOrder: number;
  code: string;
  location: string;
  windowType: WindowType;
  profileBrand: string;
  profileSeries: ProfileSeries;
  widthMm: number;
  heightMm: number;
  displayUnit: DisplayUnit;
  frameColor: FrameColor;
  glassType: GlassType;
  glassSpec: string;
  hardwareSpec: string;
  hasMesh: boolean;
  hasGrill: boolean;
  hasTopFixed: boolean;
  topFixedMm: number;
  hasBottomFixed: boolean;
  bottomFixedMm: number;
  hasExhaustCutout: boolean;
  openDirection: OpenDirection;
  quantity: number;
  areaSqFt: number;
  ratePerSqFt: number;
  meshAddonSqFt: number;
  grillAddonSqFt: number;
  exhaustFlatCharge: number;
  lineTotal: number;
  remarks: string;
  customSketch?: string;
}

export interface ProfileSeriesMeta {
  id: ProfileSeries;
  label: string;
  shortLabel: string;
  frameDepthMm: number;
  tracksLabel: string;
  bestFor: string;
  frameScale: number;
}

export const PROFILE_SERIES: ProfileSeriesMeta[] = [
  {
    id: '60-series',
    label: '60 Series (Standard)',
    shortLabel: '60 Series',
    frameDepthMm: 60,
    tracksLabel: '2-Track / Casement',
    bestFor: 'Standard residential bedrooms, kitchens, and ventilators',
    frameScale: 1,
  },
  {
    id: '80-series',
    label: '80 Series (Heavy-Duty)',
    shortLabel: '80 Series',
    frameDepthMm: 80,
    tracksLabel: '2.5 / 3-Track Ready',
    bestFor: 'Wide living rooms, master bedrooms, and dedicated mosquito mesh track',
    frameScale: 1.24,
  },
  {
    id: '95-series',
    label: '95 Series (Heavy 3-Track)',
    shortLabel: '95 Series',
    frameDepthMm: 95,
    tracksLabel: '3-Track + Heavy Door',
    bestFor: 'Large balcony sliding doors, high-wind floors, and DGU acoustic glazing',
    frameScale: 1.44,
  },
  {
    id: '112-series',
    label: '112 Series (Ultra Heavy)',
    shortLabel: '112 Series',
    frameDepthMm: 112,
    tracksLabel: '3-Track / Lift & Slide',
    bestFor: 'Wide patio doors, high-rise towers, and maximum wind-load resistance',
    frameScale: 1.62,
  },
  {
    id: 'villa-series',
    label: 'Villa Series (Grand Architectural)',
    shortLabel: 'Villa Series',
    frameDepthMm: 120,
    tracksLabel: 'Multi-Track / French & Bi-Fold',
    bestFor: 'Luxury villas, French sliding doors, casement double doors, and wide bi-fold openings',
    frameScale: 1.72,
  },
];

export interface HardwareMeta {
  key: HardwareKey;
  label: string;
  role: string;
}

export const HARDWARE_COMPONENTS: HardwareMeta[] = [
  { key: 'rollers', label: 'Sliding Rollers', role: 'Load-bearing track movement' },
  { key: 'locking', label: 'Locking System', role: 'Multi-point security espagnolette / crescent lock' },
  { key: 'hinges', label: 'Hinges & Friction Stays', role: 'Casement, ventilator, and door support' },
  { key: 'handles', label: 'Handles', role: 'Ergonomic touch-lock, lever, or D-handle' },
  { key: 'gaskets', label: 'Gaskets & Wool Pile', role: 'Air, water, dust, and noise sealing' },
  { key: 'reinforcement', label: 'Steel Reinforcement', role: 'Galvanized Iron (GI) internal structural core' },
  { key: 'fasteners', label: 'Screws & Fasteners', role: 'Frame anchoring and hardware mounting' },
  { key: 'sealant', label: 'Silicone Sealant', role: 'Weatherproof perimeter joint sealing' },
];

export interface WindowTypeMeta {
  id: WindowType;
  label: string;
  shortLabel: string;
  category: 'Windows' | 'Doors' | 'Special';
  defaultWidthMm: number;
  defaultHeightMm: number;
  supportsMesh: boolean;
  supportsExhaust: boolean;
  description: string;
}

export const WINDOW_TYPES: WindowTypeMeta[] = [
  {
    id: 'sliding-2',
    label: '2-Track Sliding Window',
    shortLabel: '2-Track Sliding',
    category: 'Windows',
    defaultWidthMm: 1200,
    defaultHeightMm: 1200,
    supportsMesh: true,
    supportsExhaust: false,
    description: 'Two sliding glass sashes on dual track',
  },
  {
    id: 'sliding-2-5',
    label: '2.5-Track Sliding Window',
    shortLabel: '2.5-Track + Mesh',
    category: 'Windows',
    defaultWidthMm: 1500,
    defaultHeightMm: 1200,
    supportsMesh: true,
    supportsExhaust: false,
    description: 'Slim 2.5-track frame with 2 glass panels and integrated mesh track',
  },
  {
    id: 'sliding-3',
    label: '3-Track Sliding Window',
    shortLabel: '3-Track + Mesh',
    category: 'Windows',
    defaultWidthMm: 1500,
    defaultHeightMm: 1200,
    supportsMesh: true,
    supportsExhaust: false,
    description: 'Two glass panels with dedicated mosquito mesh track',
  },
  {
    id: 'sliding-4',
    label: '4-Panel Sliding Window',
    shortLabel: '4-Panel Sliding',
    category: 'Windows',
    defaultWidthMm: 2400,
    defaultHeightMm: 1350,
    supportsMesh: true,
    supportsExhaust: false,
    description: 'Wide living-room opening with center-meeting panels',
  },
  {
    id: 'casement-2',
    label: '2-Panel Casement Window',
    shortLabel: '2-Panel Casement',
    category: 'Windows',
    defaultWidthMm: 1200,
    defaultHeightMm: 1200,
    supportsMesh: true,
    supportsExhaust: false,
    description: 'Outward-opening hinged shutters for full ventilation',
  },
  {
    id: 'casement-1',
    label: 'Single Casement Window',
    shortLabel: '1-Panel Casement',
    category: 'Windows',
    defaultWidthMm: 600,
    defaultHeightMm: 1200,
    supportsMesh: true,
    supportsExhaust: false,
    description: 'Compact single hinged sash window',
  },
  {
    id: 'fixed',
    label: 'Fixed Picture Window',
    shortLabel: 'Fixed Glass',
    category: 'Windows',
    defaultWidthMm: 1200,
    defaultHeightMm: 1500,
    supportsMesh: false,
    supportsExhaust: false,
    description: 'Sealed non-opening daylight view panel',
  },
  {
    id: 'top-hung',
    label: 'Top-Hung / Ventilator',
    shortLabel: 'Ventilator',
    category: 'Windows',
    defaultWidthMm: 600,
    defaultHeightMm: 600,
    supportsMesh: true,
    supportsExhaust: true,
    description: 'Bathroom/kitchen ventilator with optional exhaust cutout',
  },
  {
    id: 'sliding-fixed-bottom',
    label: 'Sliding + Bottom Fixed',
    shortLabel: 'Slide + Bot Fix',
    category: 'Windows',
    defaultWidthMm: 1500,
    defaultHeightMm: 1650,
    supportsMesh: true,
    supportsExhaust: false,
    description: 'Upper sliding sashes with safety fixed panel below',
  },
  {
    id: 'sliding-fixed-top',
    label: 'Sliding + Top Fixed',
    shortLabel: 'Slide + Top Fix',
    category: 'Windows',
    defaultWidthMm: 1500,
    defaultHeightMm: 1650,
    supportsMesh: true,
    supportsExhaust: false,
    description: 'Top transom fixed glass above smooth sliding window',
  },
  {
    id: 'french-door',
    label: 'Balcony Sliding Door',
    shortLabel: 'Sliding Door',
    category: 'Doors',
    defaultWidthMm: 1800,
    defaultHeightMm: 2100,
    supportsMesh: true,
    supportsExhaust: false,
    description: 'Full-height balcony patio sliding door',
  },
  {
    id: 'french-sliding-door-3',
    label: 'French Sliding Door (3-Panel)',
    shortLabel: 'French 3-Panel',
    category: 'Doors',
    defaultWidthMm: 2400,
    defaultHeightMm: 2100,
    supportsMesh: true,
    supportsExhaust: false,
    description: '3-panel full-height French patio sliding door with smooth multi-track glide',
  },
  {
    id: 'french-sliding-door-4',
    label: 'French Sliding Door (4-Panel)',
    shortLabel: 'French 4-Panel',
    category: 'Doors',
    defaultWidthMm: 3000,
    defaultHeightMm: 2100,
    supportsMesh: true,
    supportsExhaust: false,
    description: '4-panel wide center-meeting French sliding door for balconies & villas',
  },
  {
    id: 'casement-door',
    label: 'uPVC Casement Door',
    shortLabel: 'Casement Door',
    category: 'Doors',
    defaultWidthMm: 900,
    defaultHeightMm: 2100,
    supportsMesh: true,
    supportsExhaust: false,
    description: 'Hinged main, balcony, or utility room door',
  },
  {
    id: 'casement-double-door',
    label: 'Casement Double Door',
    shortLabel: 'Double Door',
    category: 'Doors',
    defaultWidthMm: 1500,
    defaultHeightMm: 2100,
    supportsMesh: true,
    supportsExhaust: false,
    description: 'Twin hinged uPVC casement door shutters with multi-point locking',
  },
  {
    id: 'bi-fold-door',
    label: 'Bi-Fold Door',
    shortLabel: 'Bi-Fold Door',
    category: 'Doors',
    defaultWidthMm: 2700,
    defaultHeightMm: 2100,
    supportsMesh: false,
    supportsExhaust: false,
    description: 'Multi-panel folding concertina door opening wide for patios & gardens',
  },
  {
    id: 'louver-partition',
    label: 'Modular / Louvered Partition',
    shortLabel: 'Partition',
    category: 'Special',
    defaultWidthMm: 1500,
    defaultHeightMm: 2100,
    supportsMesh: false,
    supportsExhaust: false,
    description: 'Office/utility multi-pane uPVC glazed partition',
  },
  {
    id: 'custom-sketch',
    label: 'Custom Sketch (Draw Pad)',
    shortLabel: 'Custom Sketch',
    category: 'Special',
    defaultWidthMm: 1800,
    defaultHeightMm: 1500,
    supportsMesh: true,
    supportsExhaust: true,
    description: 'Hand-draw any custom layout (half fixed, middle window, half board, etc.)',
  },
];

export const FRAME_COLORS: {
  id: FrameColor;
  label: string;
  swatch: string;
  border: string;
  accent: string;
  isWood: boolean;
}[] = [
  { id: 'white', label: 'Pure White', swatch: '#F8FAFC', border: '#94A3B8', accent: '#CBD5E1', isWood: false },
  { id: 'anthracite', label: 'Anthracite Grey', swatch: '#3E4651', border: '#1F2937', accent: '#566170', isWood: false },
  { id: 'golden-oak', label: 'Golden Oak', swatch: '#A96E38', border: '#6C3F17', accent: '#C98A4B', isWood: true },
  { id: 'dark-walnut', label: 'Dark Walnut', swatch: '#4F3424', border: '#2B1B12', accent: '#6F4C37', isWood: true },
  { id: 'matte-black', label: 'Matte Black', swatch: '#1F2429', border: '#0B0E11', accent: '#374151', isWood: false },
];

export const GLASS_TYPES: {
  id: GlassType;
  label: string;
  shortLabel: string;
  fillTop: string;
  fillBottom: string;
  frosted?: boolean;
  double?: boolean;
}[] = [
  { id: 'clear-5mm', label: 'Clear Float Glass (5mm)', shortLabel: 'Clear 5mm', fillTop: '#DCEEFB', fillBottom: '#EDF6FD' },
  { id: 'tinted-grey', label: 'Grey Tinted Glass (5mm)', shortLabel: 'Grey Tinted', fillTop: '#8C9BA8', fillBottom: '#BCC6CF' },
  { id: 'tinted-bronze', label: 'Bronze Tinted Glass (5mm)', shortLabel: 'Bronze Tinted', fillTop: '#B09277', fillBottom: '#D3BEA9' },
  { id: 'tinted-blue', label: 'Blue Reflective Glass', shortLabel: 'Blue Reflective', fillTop: '#6CA6CD', fillBottom: '#AED1E8' },
  { id: 'frosted', label: 'Frosted / Acid-Etched', shortLabel: 'Frosted', fillTop: '#E2E8F0', fillBottom: '#F1F5F9', frosted: true },
  { id: 'dgu-double', label: 'DGU Double Glazed (18mm)', shortLabel: 'DGU Double', fillTop: '#BEE3F8', fillBottom: '#E0F2FE', double: true },
  { id: 'toughened-8mm', label: 'Toughened Safety Glass (8mm)', shortLabel: 'Toughened 8mm', fillTop: '#C7E0F4', fillBottom: '#E4F0FA' },
];

export const DEFAULT_WARRANTY: WarrantyConfig = {
  profileYears: 0,
  hardwareYears: 0,
  workmanshipYears: 0,
  glassNote:
    'Glass breakage, thermal cracks, and scratches after site handover are excluded from warranty unless covered by manufacturer seal defect (DGU).',
  coverageSummary:
    '• uPVC Profile: Covered against excessive yellowing/discoloration, cracking, warping, and corner weld failure under normal Indian weather conditions.\n• Hardware & Accessories: Covered against manufacturing defects in rollers, locks, hinges, and handles during normal residential operation.\n• Installation Workmanship: Covered against alignment drift, frame fastening failure, and exterior perimeter silicone leakage.',
  exclusions:
    '• Physical damage, accidental glass breakage, improper handling, or unauthorized alterations by third parties.\n• Damage caused by corrosive chemicals, paint thinners, acid wash, cement splatter, or abrasive cleaners.\n• Normal wear and tear of wool pile, rubber gaskets, and insect mesh caused by heavy dust, pets, or improper force.\n• Natural calamities (floods, storms, earthquakes) or structural wall movement/settlement after installation.',
  careGuide:
    '• Clean uPVC frames with mild soap water and a soft microfiber cloth every 2–3 months.\n• Keep bottom sliding tracks vacuumed and free of sand, pebbles, or construction debris.\n• Avoid paint, acid, or harsh solvent splashes on laminated finishes and hardware.\n• Lubricate rollers and locking points lightly with silicone spray once a year.',
};

// Hardware starts empty so ONLY hardware added by the user is shown on pages and PDF.
export const DEFAULT_HARDWARE: HardwareSpecs = {
  rollers: { brand: '', grade: '', spec: '' },
  locking: { brand: '', grade: '', spec: '' },
  hinges: { brand: '', grade: '', spec: '' },
  handles: { brand: '', grade: '', spec: '' },
  gaskets: { brand: '', grade: '', spec: '' },
  reinforcement: { brand: '', grade: '', spec: '' },
  fasteners: { brand: '', grade: '', spec: '' },
  sealant: { brand: '', grade: '', spec: '' },
};

// All prices intentionally start at 0 so the business sets exact rates per quote or in Rate Card.
export const DEFAULT_COMPANY_SETTINGS: Omit<CompanySettings, 'ownerId'> = {
  companyName: 'Sri Shambhavi UPVC Manufacturers',
  tagline: 'Custom uPVC Windows, Doors & Villa Series (60 / 80 / 95 / 112 / Villa)',
  address: 'H.No. 5-1-3/37, Venkat Reddy Colony, Boduppal, Hyderabad, Telangana - 500092',
  phone: '',
  email: 'srishambhaviupvc@gmail.com',
  gstin: '36AFIFS7279C1ZM',
  coverLetter:
    'Dear Customer,\n\nWe are delighted that you are considering Sri Shambhavi UPVC Manufacturers for your custom uPVC Windows, Doors, and Partition requirements.\n\nWe fabricate precision-engineered uPVC fenestration systems across our 60, 80, 95, and 112 Series profiles using lead-free UV-stabilized compounds, galvanized steel reinforcement, and weatherproof multi-point sealing for lasting acoustic comfort, thermal efficiency, and architectural elegance.\n\nPlease find enclosed our detailed unit-wise elevation drawings, technical specifications, pricing schedule, and terms & conditions prepared specifically for your project. We look forward to partnering with you and delivering timely, high-quality installation at your premises.\n\nWarm Regards,\nSri Shambhavi UPVC Manufacturers',
  bankDetails: {
    accountName: '',
    accountNumber: '',
    bankName: '',
    ifsc: '',
    branch: '',
  },
  terms:
    '1. BINDING CONTRACT & VALIDITY\n(a) This quotation and attached drawings constitute the proposed scope of supply and installation between the Customer and Sri Shambhavi UPVC Manufacturers.\n(b) Quoted prices remain valid for the specified validity period from the date of quotation unless revised in writing. Any verbal commitment not documented herein shall not apply.\n\n2. SITE SURVEY & FINAL MEASUREMENTS\n(a) Prices are indicative based on provided opening sizes. Final billing will strictly follow actual site aperture measurements taken jointly after plastering, granite/marble sill fixing, and leveling.\n(b) Production begins only after final drawing approval, signed measurement confirmation, and receipt of advance payment.\n\n3. ORDER MODIFICATIONS & CANCELLATION\n(a) All uPVC windows and doors are custom-fabricated to exact site dimensions. Once profile cutting starts, orders cannot be cancelled or altered without cost and schedule revision.\n\n4. DELIVERY & INSTALLATION SCHEDULE\n(a) Standard fabrication and supply timeline is 14–21 working days from final measurement sign-off and advance payment (special laminated colors or toughened/DGU glass may take additional lead time).\n(b) Finished uPVC units are not intended for prolonged site storage; readiness for immediate installation should be confirmed prior to dispatch.\n\n5. SITE READINESS & HANDOVER\n(a) Client shall ensure finished plumb apertures, safe working area, power supply, and external scaffolding above ground floor prior to installation.\n(b) Removal of old frames/windows, civil plastering, re-tiling, and granite drilling touch-ups are excluded unless specifically agreed.\n(c) Accidental glass breakage, scratches, paint/cement/acid splatter, or damage by third-party site workers after handover is not covered.\n\n6. PAYMENT TERMS\n(a) Standard Payment Terms: 50% advance with confirmed order & drawings; 40% prior to dispatch from factory; 10% immediately upon installation completion.\n(b) Applicable GST and statutory levies are charged extra as detailed in the quotation summary.\n(c) Customers are requested to verify official company bank details before initiating NEFT/RTGS transfers.\n\n7. WARRANTIES & EXCLUSIONS\n(a) Warranty periods for uPVC Profile, Hardware, and Service/Installation apply strictly as specified in this quotation upon full payment settlement.\n(b) Warranty does not cover physical impact, accidental glass breakage, harsh acid/solvent cleaning, unauthorized third-party repairs, natural calamities, or building settlement.\n\n8. FORCE MAJEURE & JURISDICTION\n(a) Neither party shall be liable for delays caused by events beyond reasonable control including natural disasters, transport strikes, or government restrictions.\n(b) All disputes arising out of this quotation/order are subject to Hyderabad, Telangana jurisdiction only.',
  defaultGstPercent: 18,
  defaultValidityDays: 15,
  minBillableSqFt: 0,
  meshRatePerSqFt: 0,
  grillRatePerSqFt: 0,
  installationPerSqFt: 0,
  exhaustCutoutFlat: 0,
  frameRates: {
    white: 0,
    anthracite: 0,
    'golden-oak': 0,
    'dark-walnut': 0,
    'matte-black': 0,
  },
  seriesAddons: {
    '60-series': 0,
    '80-series': 0,
    '95-series': 0,
    '112-series': 0,
    'villa-series': 0,
  },
  glassUpgrades: {
    'clear-5mm': 0,
    'tinted-grey': 0,
    'tinted-bronze': 0,
    'tinted-blue': 0,
    frosted: 0,
    'dgu-double': 0,
    'toughened-8mm': 0,
  },
  warranty: DEFAULT_WARRANTY,
  hardware: DEFAULT_HARDWARE,
};

export const ROOM_PRESETS = [
  'Living Room',
  'Master Bedroom',
  'Bedroom 2',
  'Kitchen',
  'Balcony',
  'Bathroom',
  'Dining Area',
  'Pooja Room',
  'Hallway',
  'Office / Study',
];

export const GLASS_SPEC_PRESETS = [
  '5mm Clear Float Glass (Saint-Gobain)',
  '5mm Toughened Clear Glass',
  '6mm Toughened Clear Glass',
  '8mm Toughened Safety Glass',
  '5mm Grey Tinted Glass',
  '5mm Bronze Tinted Glass',
  '5mm Blue Reflective Glass',
  '5mm Frosted / Acid-Etched Privacy Glass',
  '5+12+5mm DGU Double Glazed Unit',
  'Laminated Acoustic Safety Glass (6.38mm)',
];

export const HARDWARE_SPEC_PRESETS = [
  'Multi-Point Espagnolette Lock',
  'Touch Lock',
  'SS 304 Double Rollers',
  'SS 304 Friction Stay',
  '3D Heavy-Duty Door Hinges',
  'Pop-Up Lever Handle',
  'D-Type Balcony Handle',
  '1.5mm GI Steel Reinforcement',
  '1.8mm GI Steel Reinforcement',
  'EPDM Gasket + Finned Wool Pile',
];

export const PROFILE_BRAND_PRESETS = [
  'ProMax uPVC',
  'Kommerling',
  'Rehau',
  'Aluplast',
  'Prominance',
  'Encraft',
  'Lingel',
  'Simta',
  'Aparna Venster',
  'NCL Veka',
  'Deceuninck',
  'Fenesta',
  'Custom / Local',
];

export const PAYMENT_MODES: PaymentMode[] = [
  'UPI',
  'NEFT/RTGS',
  'Cash',
  'Cheque',
  'Card',
  'Other',
];

export const PAYMENT_IN_STAGES = [
  'Initial Advance',
  'Middle Payment',
  'Before Dispatch',
  'On Installation',
  'Final Balance',
];

export const PAYMENT_OUT_STAGES = [
  'Customer Refund',
  'Rate Adjustment',
  'Order Return / Reversal',
  'Credit Note',
];

export const WARRANTY_PRESETS = [
  '15 Years',
  '12 Years',
  '10 Years',
  '7 Years',
  '5 Years',
  '3 Years',
  '2 Years',
  '1 Year',
  '6 Months',
  'No Warranty',
  'As per brand spec',
];

export const REJECTION_REASON_PRESETS = [
  'Price too high',
  'Budget postponed',
  'Chose another vendor',
  'Project delayed / cancelled',
  'Size or design changed',
  'No response from customer',
];

// Unit conversion helpers
export function mmToFt(mm: number): number {
  return mm / 304.8;
}

export function mmToIn(mm: number): number {
  return mm / 25.4;
}

export function ftToMm(ft: number): number {
  return Math.round(ft * 304.8);
}

export function inToMm(inches: number): number {
  return Math.round(inches * 25.4);
}

export function toDisplayValue(mm: number, unit: DisplayUnit): string {
  if (unit === 'mm') return `${Math.round(mm)}`;
  if (unit === 'in') return `${Number(mmToIn(mm).toFixed(1))}`;
  return `${Number(mmToFt(mm).toFixed(2))}`;
}

export function fromDisplayValue(val: number, unit: DisplayUnit): number {
  if (!Number.isFinite(val) || val <= 0) return 0;
  if (unit === 'mm') return Math.round(val);
  if (unit === 'in') return inToMm(val);
  return ftToMm(val);
}

export function formatDimensions(widthMm: number, heightMm: number, unit: DisplayUnit): string {
  const w = toDisplayValue(widthMm, unit);
  const h = toDisplayValue(heightMm, unit);
  const primary = `${w} × ${h} ${unit}`;
  if (unit === 'mm') {
    return `${primary} (${mmToFt(widthMm).toFixed(2)} × ${mmToFt(heightMm).toFixed(2)} ft)`;
  }
  return `${primary} (${Math.round(widthMm)} × ${Math.round(heightMm)} mm)`;
}

export function calcAreaSqFt(widthMm: number, heightMm: number): number {
  const raw = (widthMm / 304.8) * (heightMm / 304.8);
  return Number(raw.toFixed(2));
}

export function calculateItemPricing(
  item: Pick<
    QuotationItem,
    | 'widthMm'
    | 'heightMm'
    | 'profileSeries'
    | 'frameColor'
    | 'glassType'
    | 'hasMesh'
    | 'hasGrill'
    | 'hasExhaustCutout'
    | 'quantity'
  >,
  settings: Pick<
    CompanySettings,
    | 'frameRates'
    | 'seriesAddons'
    | 'glassUpgrades'
    | 'meshRatePerSqFt'
    | 'grillRatePerSqFt'
    | 'minBillableSqFt'
    | 'exhaustCutoutFlat'
  >,
  overrides?: {
    ratePerSqFt?: number | null;
    meshRate?: number | null;
    grillRate?: number | null;
    exhaustFlat?: number | null;
  }
) {
  const actualAreaSqFt = calcAreaSqFt(item.widthMm, item.heightMm);
  const billableArea = Math.max(actualAreaSqFt, settings.minBillableSqFt || 0);
  const baseFrameRate = settings.frameRates[item.frameColor] ?? 0;
  const seriesAddon = settings.seriesAddons[item.profileSeries] ?? 0;
  const glassUpgrade = settings.glassUpgrades[item.glassType] ?? 0;

  const computedBase = baseFrameRate + seriesAddon + glassUpgrade;
  const ratePerSqFt =
    overrides?.ratePerSqFt !== null &&
    overrides?.ratePerSqFt !== undefined &&
    overrides.ratePerSqFt >= 0
      ? overrides.ratePerSqFt
      : computedBase;

  const meshAddonSqFt = item.hasMesh
    ? overrides?.meshRate !== null && overrides?.meshRate !== undefined && overrides.meshRate >= 0
      ? overrides.meshRate
      : settings.meshRatePerSqFt ?? 0
    : 0;

  const grillAddonSqFt = item.hasGrill
    ? overrides?.grillRate !== null && overrides?.grillRate !== undefined && overrides.grillRate >= 0
      ? overrides.grillRate
      : settings.grillRatePerSqFt ?? 0
    : 0;

  const exhaustFlatCharge = item.hasExhaustCutout
    ? overrides?.exhaustFlat !== null &&
      overrides?.exhaustFlat !== undefined &&
      overrides.exhaustFlat >= 0
      ? overrides.exhaustFlat
      : settings.exhaustCutoutFlat ?? 0
    : 0;

  const perSqFtTotal = ratePerSqFt + meshAddonSqFt + grillAddonSqFt;
  const unitPrice = Math.round(billableArea * perSqFtTotal + exhaustFlatCharge);
  const lineTotal = unitPrice * Math.max(1, Math.round(item.quantity));

  return {
    actualAreaSqFt,
    billableArea: Number(billableArea.toFixed(2)),
    computedBase,
    ratePerSqFt,
    meshAddonSqFt,
    grillAddonSqFt,
    exhaustFlatCharge,
    unitPrice,
    lineTotal,
  };
}

export function computeQuotationSummary(
  items: QuotationItem[],
  discountPercent: number,
  gstPercent: number,
  installationCharge: number,
  transportCharge: number
) {
  const totalItems = items.length;
  const totalQty = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalAreaSqFt = Number(
    items.reduce((sum, i) => sum + i.areaSqFt * i.quantity, 0).toFixed(2)
  );
  const subtotal = Math.round(items.reduce((sum, i) => sum + i.lineTotal, 0));
  const discountAmount = Math.round((subtotal * Math.max(0, Math.min(50, discountPercent))) / 100);
  const afterDiscount = subtotal - discountAmount;
  const taxableAmount = afterDiscount + Math.round(installationCharge) + Math.round(transportCharge);
  const gstAmount = Math.round((taxableAmount * Math.max(0, Math.min(28, gstPercent))) / 100);
  const grandTotal = taxableAmount + gstAmount;

  return {
    totalItems,
    totalQty,
    totalAreaSqFt,
    subtotal,
    discountAmount,
    afterDiscount,
    taxableAmount,
    gstAmount,
    cgstAmount: Math.round(gstAmount / 2),
    sgstAmount: gstAmount - Math.round(gstAmount / 2),
    grandTotal,
  };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount || 0));
}

export function numberToIndianWords(num: number): string {
  const n = Math.round(Math.abs(num));
  if (n === 0) return 'Zero Rupees Only';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function twoDigits(v: number): string {
    if (v < 20) return ones[v];
    return `${tens[Math.floor(v / 10)]}${v % 10 ? ` ${ones[v % 10]}` : ''}`;
  }

  function threeDigits(v: number): string {
    const h = Math.floor(v / 100);
    const rem = v % 100;
    return `${h ? `${ones[h]} Hundred${rem ? ' ' : ''}` : ''}${rem ? twoDigits(rem) : ''}`;
  }

  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const hundred = n % 1000;

  if (crore) parts.push(`${threeDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (hundred) parts.push(threeDigits(hundred));

  return `${parts.join(' ')} Rupees Only`;
}

export function generateQuoteNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = String(Math.floor(100 + Math.random() * 900));
  return `SSU-${y}${m}${d}-${rand}`;
}

export function generateInvoiceNumber(quoteNumber: string): string {
  const cleaned = quoteNumber.trim().replace(/^SSU-/i, '');
  return `INV-${cleaned || todayISO().replace(/-/g, '')}`.slice(0, 40);
}

export function computePaymentSummary(grandTotal: number, payments: PaymentRecord[]) {
  const totalIn = Math.round(
    payments.reduce((sum, p) => (p.direction === 'in' ? sum + (Number(p.amount) || 0) : sum), 0)
  );
  const totalOut = Math.round(
    payments.reduce((sum, p) => (p.direction === 'out' ? sum + (Number(p.amount) || 0) : sum), 0)
  );
  const inCount = payments.filter((p) => p.direction === 'in').length;
  const outCount = payments.filter((p) => p.direction === 'out').length;
  const netReceived = totalIn - totalOut;
  const balanceDue = Math.round(grandTotal || 0) - netReceived;

  let status: 'No Amount' | 'Unpaid' | 'Partially Paid' | 'Paid' | 'Overpaid' = 'No Amount';
  if (grandTotal > 0) {
    if (netReceived <= 0) status = 'Unpaid';
    else if (balanceDue > 0) status = 'Partially Paid';
    else if (balanceDue === 0) status = 'Paid';
    else status = 'Overpaid';
  } else if (netReceived > 0) {
    status = 'Overpaid';
  }

  return {
    totalIn,
    totalOut,
    inCount,
    outCount,
    netReceived,
    balanceDue,
    status,
  };
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function getWindowMeta(type: WindowType): WindowTypeMeta {
  return WINDOW_TYPES.find((t) => t.id === type) ?? WINDOW_TYPES[0];
}

export function getSeriesMeta(series: ProfileSeries): ProfileSeriesMeta {
  return PROFILE_SERIES.find((s) => s.id === series) ?? PROFILE_SERIES[1];
}

export function getFrameMeta(color: FrameColor) {
  return FRAME_COLORS.find((c) => c.id === color) ?? FRAME_COLORS[0];
}

export function getGlassMeta(glass: GlassType) {
  return GLASS_TYPES.find((g) => g.id === glass) ?? GLASS_TYPES[0];
}
