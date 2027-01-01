export type HardwareCategory =
  | 'lock'
  | 'handle'
  | 'roller'
  | 'hinge'
  | 'espag'
  | 'accessory';

export interface HardwareCatalogItem {
  id: string;
  name: string;
  shortLabel: string;
  category: HardwareCategory;
  categoryLabel: string;
  bestFor: string;
  description: string;
  imageUrl: string;
  matchKeywords: string[];
  brandNote?: string;
}

export const HARDWARE_CATEGORIES: { id: 'all' | HardwareCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'roller', label: 'Rollers' },
  { id: 'handle', label: 'Handles' },
  { id: 'lock', label: 'Locks' },
  { id: 'hinge', label: 'Hinges' },
  { id: 'espag', label: 'Espag & Bolts' },
  { id: 'accessory', label: 'Accessories' },
];

export const HARDWARE_CATALOG: HardwareCatalogItem[] = [
  // ---- SLIDING SERIES: ROLLERS (RHYLON PDF p.2-3) ----
  {
    id: 'single-roller-zinc',
    name: 'Single Roller (Groove Zinc)',
    shortLabel: 'Single Roller Zinc',
    category: 'roller',
    categoryLabel: 'Rollers',
    bestFor: 'Sliding Windows',
    description: '16mm / 14mm groove wheel single roller in zinc blue finish.',
    imageUrl: '/assets/hardware/rhylon_single_roller_zinc.jpg',
    matchKeywords: ['single roller (groove zinc)', 'single roller zinc', 'groove wheel zinc'],
    brandNote: 'RHYLON',
  },
  {
    id: 'single-roller-chrome',
    name: 'Single Roller (Chrome/SS)',
    shortLabel: 'Single Roller SS',
    category: 'roller',
    categoryLabel: 'Rollers',
    bestFor: 'Sliding Windows',
    description: '16mm / 14mm groove wheel single roller in chrome / stainless finish.',
    imageUrl: '/assets/hardware/rhylon_single_roller_chrome.jpg',
    matchKeywords: ['single roller (chrome', 'single roller ss', 'single roller chrome'],
    brandNote: 'RHYLON / YUANDA',
  },
  {
    id: 'double-rollers',
    name: 'Double Swing Roller (SS)',
    shortLabel: 'SS Double Roller',
    category: 'roller',
    categoryLabel: 'Rollers',
    bestFor: 'Sliding Windows & Doors',
    description: '16mm groove wheel stainless steel double swing tandem roller carriage.',
    imageUrl: '/assets/hardware/rhylon_double_roller_ss.jpg',
    matchKeywords: [
      'double swing roller (ss)',
      'ss double roller',
      'ss 304 double rollers',
      'double roller',
      'ss 304 roller',
      'tandem roller',
      'roller carriage',
    ],
    brandNote: 'RHYLON / YUANDA',
  },
  {
    id: 'double-roller-zinc',
    name: 'Double Swing Roller (Zinc)',
    shortLabel: 'Double Roller Zinc',
    category: 'roller',
    categoryLabel: 'Rollers',
    bestFor: 'Sliding Windows',
    description: '16mm groove wheel double swing roller in zinc blue finish.',
    imageUrl: '/assets/hardware/rhylon_double_roller_zinc.jpg',
    matchKeywords: ['double swing roller (zinc)', 'double roller zinc'],
    brandNote: 'RHYLON',
  },
  {
    id: 'mesh-roller-ss',
    name: 'Mesh Roller (Nylon/SS)',
    shortLabel: 'Mesh Roller SS',
    category: 'roller',
    categoryLabel: 'Rollers',
    bestFor: 'Mosquito Mesh Sash',
    description: '10mm nylon wheel mosquito mesh roller with stainless steel body.',
    imageUrl: '/assets/hardware/rhylon_mesh_roller_ss.jpg',
    matchKeywords: ['mesh roller'],
    brandNote: 'RHYLON / YUANDA',
  },
  {
    id: 'bearing-roller',
    name: 'Bearing Roller (12mm)',
    shortLabel: 'Bearing Roller',
    category: 'roller',
    categoryLabel: 'Rollers',
    bestFor: 'Sliding Windows',
    description: '12mm smooth ball-bearing sliding roller.',
    imageUrl: '/assets/hardware/rhylon_bearing_roller.jpg',
    matchKeywords: ['bearing roller'],
    brandNote: 'RHYLON',
  },
  {
    id: 'adj-double-metal-roller',
    name: 'Adjustable Metal Roller',
    shortLabel: 'Adj. Metal Roller',
    category: 'roller',
    categoryLabel: 'Rollers',
    bestFor: 'Heavy Sliding Windows',
    description: '16mm height-adjustable double roller with heavy metal wheels.',
    imageUrl: '/assets/hardware/rhylon_adj_double_metal.jpg',
    matchKeywords: ['adjustable metal roller', 'adj. metal roller', 'metal wheels'],
    brandNote: 'RHYLON / YUANDA',
  },
  {
    id: 'door-roller-2w',
    name: 'Door Roller (2 Nylon Wheels)',
    shortLabel: 'Door Roller 2W',
    category: 'roller',
    categoryLabel: 'Rollers',
    bestFor: 'Sliding Doors',
    description: 'Adjustable sliding door roller carriage with 2 heavy-duty nylon wheels (SS finish).',
    imageUrl: '/assets/hardware/rhylon_door_roller_2w.jpg',
    matchKeywords: ['door roller (2', 'door roller 2w', '2 nylon wheels'],
    brandNote: 'RHYLON / YUANDA',
  },
  {
    id: 'door-roller-4w',
    name: 'Door Roller (4 Nylon Wheels)',
    shortLabel: 'Door Roller 4W',
    category: 'roller',
    categoryLabel: 'Rollers',
    bestFor: 'French & Villa Sliding Doors',
    description: 'Heavy-duty adjustable door roller with 4 nylon wheels for large glass doors.',
    imageUrl: '/assets/hardware/rhylon_door_roller_4w.jpg',
    matchKeywords: ['door roller (4', 'door roller 4w', '4 nylon wheels', 'heavy door roller'],
    brandNote: 'RHYLON / YUANDA',
  },

  // ---- SLIDING HANDLES & LOCKS (RHYLON PDF p.4 & p.7) ----
  {
    id: 'touch-lock',
    name: 'Touch Lock',
    shortLabel: 'Touch Lock',
    category: 'lock',
    categoryLabel: 'Lock',
    bestFor: 'Sliding Windows',
    description: 'Flush recessed touch lock in Aluminium / Zamak.',
    imageUrl: '/assets/hardware/rhylon_touch_lock.jpg',
    matchKeywords: ['touch lock', 'touch-lock', 'flush lock'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'touch-lock-lg',
    name: 'Touch Lock LG with Keep',
    shortLabel: 'Touch Lock LG',
    category: 'lock',
    categoryLabel: 'Lock',
    bestFor: 'Sliding Windows & Doors',
    description: 'LG type heavy touch lock supplied with matching keep hook.',
    imageUrl: '/assets/hardware/rhylon_touch_lock_lg.jpg',
    matchKeywords: ['touch lock lg', 'lg touch lock'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'touch-lock-black',
    name: 'Touch Lock (Black)',
    shortLabel: 'Touch Lock Black',
    category: 'lock',
    categoryLabel: 'Lock',
    bestFor: 'Dark / Anthracite Frames',
    description: 'Matte black powder-coated recessed touch lock with keep.',
    imageUrl: '/assets/hardware/rhylon_touch_lock_black.jpg',
    matchKeywords: ['touch lock (black', 'touch lock black'],
    brandNote: 'RHYLON',
  },
  {
    id: 'touch-lock-gold',
    name: 'Touch Lock (Gold)',
    shortLabel: 'Touch Lock Gold',
    category: 'lock',
    categoryLabel: 'Lock',
    bestFor: 'Premium / Woodgrain Frames',
    description: 'Gold finish recessed touch lock with keep.',
    imageUrl: '/assets/hardware/rhylon_touch_lock_gold.jpg',
    matchKeywords: ['touch lock (gold', 'touch lock gold'],
    brandNote: 'RHYLON',
  },
  {
    id: 'popup-handle',
    name: 'Pop-Up Handle',
    shortLabel: 'Pop-Up Handle',
    category: 'handle',
    categoryLabel: 'Handle',
    bestFor: 'Sliding Windows & Doors',
    description: 'Slim flush pop-up handle (standard & LG big type).',
    imageUrl: '/assets/hardware/rhylon_popup_handle.jpg',
    matchKeywords: ['pop-up handle', 'popup handle', 'pop up handle'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'popup-handle-key',
    name: 'Pop-Up Handle with Key',
    shortLabel: 'Pop-Up w/ Key',
    category: 'handle',
    categoryLabel: 'Handle',
    bestFor: 'Balcony Sliding Doors',
    description: 'Flush pop-up handle with integrated cylinder key lock.',
    imageUrl: '/assets/hardware/rhylon_popup_handle_key.jpg',
    matchKeywords: ['pop-up handle with key', 'pop-up w/ key', 'popup with key'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'sliding-handle',
    name: 'Sliding Handle',
    shortLabel: 'Sliding Handle',
    category: 'handle',
    categoryLabel: 'Handle',
    bestFor: 'Sliding Windows & Doors',
    description: 'Ergonomic L-lever sliding sash handle with square spindle.',
    imageUrl: '/assets/hardware/rhylon_sliding_handle.jpg',
    matchKeywords: ['sliding handle'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'sliding-handle-key',
    name: 'Sliding Handle with Key',
    shortLabel: 'Sliding Handle Key',
    category: 'handle',
    categoryLabel: 'Handle',
    bestFor: 'Security Sliding Doors',
    description: 'Key-locking sliding lever handle for ground floor & balcony doors.',
    imageUrl: '/assets/hardware/rhylon_sliding_handle_key.jpg',
    matchKeywords: ['sliding handle with key', 'sliding handle key'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'double-handle-key',
    name: 'Double Side Handle w/ Key',
    shortLabel: 'Double Handle Key',
    category: 'handle',
    categoryLabel: 'Handle',
    bestFor: 'Sliding & Balcony Doors',
    description: 'Inside-outside double side handle set with key cylinder.',
    imageUrl: '/assets/hardware/rhylon_double_handle_key.jpg',
    matchKeywords: ['double side handle w/ key', 'double handle key', 'double side handles with key'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'double-handle-knob',
    name: 'Double Handle Key & Knob',
    shortLabel: 'Double Key & Knob',
    category: 'handle',
    categoryLabel: 'Handle',
    bestFor: 'French & Patio Doors',
    description: 'Double side lever handle with key outside & thumb knob inside.',
    imageUrl: '/assets/hardware/rhylon_double_handle_knob.jpg',
    matchKeywords: ['double handle key & knob', 'double key & knob', 'double side handles with key & knob'],
    brandNote: 'RHYLON / CHUGN',
  },

  // ---- CASEMENT HANDLES & LOCKS (RHYLON PDF p.5 & p.7) ----
  {
    id: 'lever-handle',
    name: 'Casement Handle',
    shortLabel: 'Casement Handle',
    category: 'handle',
    categoryLabel: 'Handle',
    bestFor: 'Casement Windows',
    description: 'Ergonomic casement lever handle on escutcheon plate with square spindle.',
    imageUrl: '/assets/hardware/rhylon_casement_handle.jpg',
    matchKeywords: ['casement handle', 'lever handle', 'espag handle', 'window handle'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'casement-handle-key',
    name: 'Casement Handle with Key',
    shortLabel: 'Casement w/ Key',
    category: 'handle',
    categoryLabel: 'Handle',
    bestFor: 'Ground-Floor Casement',
    description: 'Child-safe key-locking casement window handle.',
    imageUrl: '/assets/hardware/rhylon_casement_handle_key.jpg',
    matchKeywords: ['casement handle with key', 'casement w/ key'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'casement-handle-black',
    name: 'Casement Handle (Black)',
    shortLabel: 'Casement Black',
    category: 'handle',
    categoryLabel: 'Handle',
    bestFor: 'Dark / Anthracite Frames',
    description: 'Matte black casement handle matching dark uPVC profiles.',
    imageUrl: '/assets/hardware/rhylon_casement_handle_black.jpg',
    matchKeywords: ['casement handle (black', 'casement black'],
    brandNote: 'RHYLON',
  },
  {
    id: 'cockspur-handle',
    name: 'Cockspur Handle (L/R)',
    shortLabel: 'Cockspur Handle',
    category: 'handle',
    categoryLabel: 'Handle',
    bestFor: 'Casement & Top-Hung',
    description: 'Single-point left/right cockspur latching handle.',
    imageUrl: '/assets/hardware/rhylon_cockspur_handle.jpg',
    matchKeywords: ['cockspur'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'crescent-lock',
    name: 'Crescent Lock (L/R)',
    shortLabel: 'Crescent Lock',
    category: 'lock',
    categoryLabel: 'Lock',
    bestFor: 'Sliding Windows',
    description: 'Half-moon cam crescent lock (left & right hand).',
    imageUrl: '/assets/hardware/rhylon_crescent_lock.jpg',
    matchKeywords: ['crescent lock', 'crescent'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'd-handle',
    name: 'D-Type Door Handle',
    shortLabel: 'D-Type Handle',
    category: 'handle',
    categoryLabel: 'Handle',
    bestFor: 'Sliding & Balcony Doors',
    description: 'Heavy-duty D-type pull handle set for patio & balcony sliding doors.',
    imageUrl: '/assets/hardware/rhylon_d_type_handle.jpg',
    matchKeywords: ['d-type', 'd type', 'balcony handle', 'pull handle', 'd-handle'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'mortise-lock-set',
    name: 'Mortise Door Lock Set',
    shortLabel: 'Mortise Lock Set',
    category: 'lock',
    categoryLabel: 'Lock',
    bestFor: 'Casement & Main Doors',
    description: 'Complete mortise door lock handle set with cylinder and strike plate.',
    imageUrl: '/assets/hardware/rhylon_mortise_lock_set.jpg',
    matchKeywords: ['mortise', 'mortice'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'crank-handle',
    name: 'Crank Handle',
    shortLabel: 'Crank Handle',
    category: 'handle',
    categoryLabel: 'Handle',
    bestFor: 'Casement Windows',
    description: 'Offset crank handle available with or without key.',
    imageUrl: '/assets/hardware/rhylon_crank_handle.jpg',
    matchKeywords: ['crank handle'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 't-lock',
    name: 'T Lock',
    shortLabel: 'T Lock',
    category: 'lock',
    categoryLabel: 'Lock',
    bestFor: 'Utility / Vent Windows',
    description: 'Compact heavy-duty T latch lock for small windows and doors.',
    imageUrl: '/assets/hardware/rhylon_t_lock.jpg',
    matchKeywords: ['t lock', 't-lock'],
    brandNote: 'RHYLON / CHUGN',
  },

  // ---- HINGES & FRICTION STAYS (RHYLON PDF p.6-7) ----
  {
    id: 'hinge-2d',
    name: '2D Hinge (Flat Type)',
    shortLabel: '2D Flat Hinge',
    category: 'hinge',
    categoryLabel: 'Hinges',
    bestFor: 'Casement Doors & Windows',
    description: '2D adjustable flat-type butt hinge.',
    imageUrl: '/assets/hardware/rhylon_hinge_2d.jpg',
    matchKeywords: ['2d hinge', 'flat hinge'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'hinge-stay',
    name: '3D Hinge (90/120 kg)',
    shortLabel: '3D Hinge',
    category: 'hinge',
    categoryLabel: 'Hinges',
    bestFor: 'Casement, Double & Bi-Fold Doors',
    description: '3D adjustable Alu & Zamak heavy-duty door hinge (90 & 120 kg load).',
    imageUrl: '/assets/hardware/rhylon_hinge_3d.jpg',
    matchKeywords: ['3d hinge', '3d heavy-duty', 'door hinge', '3d hinges & friction stay'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'hinge-3d-black',
    name: '3D Hinge (Black)',
    shortLabel: '3D Hinge Black',
    category: 'hinge',
    categoryLabel: 'Hinges',
    bestFor: 'Dark / Anthracite Doors',
    description: 'Heavy-duty 3D adjustable hinge in matte black finish.',
    imageUrl: '/assets/hardware/rhylon_hinge_3d_black.jpg',
    matchKeywords: ['3d hinge (black', '3d hinge black'],
    brandNote: 'RHYLON',
  },
  {
    id: 'concealed-hinge',
    name: 'Concealed Hinge',
    shortLabel: 'Concealed Hinge',
    category: 'hinge',
    categoryLabel: 'Hinges',
    bestFor: 'Slimline Windows & Doors',
    description: 'Flush concealed hinge hidden inside the profile rebate.',
    imageUrl: '/assets/hardware/rhylon_concealed_hinge.jpg',
    matchKeywords: ['concealed hinge'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'butt-hinge',
    name: 'Butt Hinge (80/100mm)',
    shortLabel: 'Butt Hinge',
    category: 'hinge',
    categoryLabel: 'Hinges',
    bestFor: 'Casement Windows & Doors',
    description: '80mm / 100mm standard uPVC butt hinge.',
    imageUrl: '/assets/hardware/rhylon_butt_hinge.jpg',
    matchKeywords: ['butt hinge'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'friction-hinge',
    name: 'Friction Hinge (SS 304)',
    shortLabel: 'Friction Stay',
    category: 'hinge',
    categoryLabel: 'Hinges',
    bestFor: 'Casement & Top-Hung',
    description: 'SS 202 / 304 4-bar friction stay (8" to 24", 2mm/2.5mm/3mm thickness).',
    imageUrl: '/assets/hardware/rhylon_friction_hinge.jpg',
    matchKeywords: ['friction hinge', 'friction stay', '4-bar'],
    brandNote: 'RHYLON',
  },
  {
    id: 'friction-arm-stay',
    name: 'Friction Arm Stay (10"/12")',
    shortLabel: 'Arm Stay',
    category: 'hinge',
    categoryLabel: 'Hinges',
    bestFor: 'Top-Hung & Ventilators',
    description: '10" & 12" SS 202 / 304 limit arm stay for controlled opening.',
    imageUrl: '/assets/hardware/rhylon_friction_arm_stay.jpg',
    matchKeywords: ['friction arm stay', 'arm stay'],
    brandNote: 'RHYLON',
  },

  // ---- ESPAG RODS, SHOOT BOLTS & CYLINDERS (RHYLON PDF p.9-10) ----
  {
    id: 'sliding-espag',
    name: 'Sliding Espag (7.5/15mm)',
    shortLabel: 'Sliding Espag',
    category: 'espag',
    categoryLabel: 'Espag',
    bestFor: 'Sliding Windows & Doors',
    description: '7.5mm window (800–2000mm) & 15mm door (1600/1800mm) multi-point espag with SS keeps.',
    imageUrl: '/assets/hardware/rhylon_sliding_espag.jpg',
    matchKeywords: ['sliding espag', '7.5mm', '15mm backset'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'espagnolette-lock',
    name: 'Casement Espag Rod',
    shortLabel: 'Casement Espag',
    category: 'espag',
    categoryLabel: 'Espag',
    bestFor: 'Casement Windows & Doors',
    description: '19/22/32/35mm backset multi-point rod (400–1800mm) with 2–4 mushroom cams.',
    imageUrl: '/assets/hardware/rhylon_casement_espag.jpg',
    matchKeywords: ['casement espag', 'espagnolette', 'multi-point', 'multipoint', 'espag rod', 'espag lock'],
    brandNote: 'RHYLON / CHUGN',
  },
  {
    id: 'shoot-bolts',
    name: 'Shoot Bolts',
    shortLabel: 'Shoot Bolts',
    category: 'espag',
    categoryLabel: 'Bolts',
    bestFor: 'Double & Bi-Fold Doors',
    description: 'Heavy-duty top & bottom slave-sash shoot bolts for French & double doors.',
    imageUrl: '/assets/hardware/rhylon_shoot_bolts.jpg',
    matchKeywords: ['shoot bolt', 'shootbolt'],
    brandNote: 'RHYLON',
  },
  {
    id: 'cylinder-both-key',
    name: 'Door Cylinder (Both Key)',
    shortLabel: 'Cylinder Both Key',
    category: 'lock',
    categoryLabel: 'Lock',
    bestFor: 'Main Entry Doors',
    description: 'Double-side key euro profile door cylinder.',
    imageUrl: '/assets/hardware/rhylon_cylinder_both_key.jpg',
    matchKeywords: ['both key', 'both side key', 'double key cylinder'],
    brandNote: 'RHYLON',
  },
  {
    id: 'cylinder-key-knob',
    name: 'Door Cylinder (Key & Knob)',
    shortLabel: 'Cylinder Key/Knob',
    category: 'lock',
    categoryLabel: 'Lock',
    bestFor: 'Balcony & Bedroom Doors',
    description: 'Euro cylinder with key outside and convenient thumb knob inside.',
    imageUrl: '/assets/hardware/rhylon_cylinder_key_knob.jpg',
    matchKeywords: ['cylinder (key & knob', 'cylinder key/knob', 'one side key one knob'],
    brandNote: 'RHYLON',
  },

  // ---- COMPLETE DOORSET SERIES (RHYLON PDF p.11) ----
  {
    id: 'doorset-casement-l',
    name: 'Casement Doorset (L Handle)',
    shortLabel: 'Doorset L-Handle',
    category: 'espag',
    categoryLabel: 'Doorset',
    bestFor: 'Casement Doors',
    description: 'Complete 1680/1800mm casement doorset with L-handle, espag, cylinder & keeps.',
    imageUrl: '/assets/hardware/rhylon_doorset_casement_l.jpg',
    matchKeywords: ['doorset (l handle', 'doorset l-handle', 'casement doorset'],
    brandNote: 'RHYLON',
  },
  {
    id: 'doorset-sliding-d',
    name: 'Sliding Door Set (D Handle)',
    shortLabel: 'Sliding Doorset',
    category: 'espag',
    categoryLabel: 'Doorset',
    bestFor: 'French & Balcony Sliding Doors',
    description: 'Complete 1800mm sliding doorset with D-handle, espag rod & SS keeps.',
    imageUrl: '/assets/hardware/rhylon_doorset_sliding_d.jpg',
    matchKeywords: ['sliding door set', 'sliding doorset'],
    brandNote: 'RHYLON',
  },
  {
    id: 'doorset-casement-mortise',
    name: 'Mortise Doorset (1800mm)',
    shortLabel: 'Mortise Doorset',
    category: 'espag',
    categoryLabel: 'Doorset',
    bestFor: 'Main Casement Doors',
    description: 'Complete 1600/1800mm casement door set with mortise handle, lock body & cylinder.',
    imageUrl: '/assets/hardware/rhylon_doorset_mortise.jpg',
    matchKeywords: ['mortise doorset', 'mortice doorset'],
    brandNote: 'RHYLON',
  },

  // ---- WEATHER STRIP, GASKET, MESH, FASTENERS & ACCESSORIES (RHYLON PDF p.11-14) ----
  {
    id: 'weather-strip',
    name: 'Silicated Weather Strip',
    shortLabel: 'Weather Strip',
    category: 'accessory',
    categoryLabel: 'Seal',
    bestFor: 'All Sliding Windows & Doors',
    description: '3P grey silicated wool pile (4.8×6 to 6.8×6mm) for dust & wind sealing.',
    imageUrl: '/assets/hardware/rhylon_weather_strip.jpg',
    matchKeywords: ['weather strip', 'wool pile'],
    brandNote: 'RHYLON',
  },
  {
    id: 'epdm-gasket',
    name: 'EPDM Gasket',
    shortLabel: 'EPDM Gasket',
    category: 'accessory',
    categoryLabel: 'Gasket',
    bestFor: 'All uPVC Windows & Doors',
    description: 'Weatherproof K/O/E/L/Bubble EPDM rubber glazing gasket.',
    imageUrl: '/assets/hardware/rhylon_epdm_gasket.jpg',
    matchKeywords: ['epdm', 'gasket'],
    brandNote: 'RHYLON',
  },
  {
    id: 'wire-mesh-ss304',
    name: 'SS 304 Wire Mesh',
    shortLabel: 'SS 304 Mesh',
    category: 'accessory',
    categoryLabel: 'Mesh',
    bestFor: 'Mosquito Mesh Track',
    description: 'High-strength SS 304 / Aluminium / Nylon mosquito wire mesh.',
    imageUrl: '/assets/hardware/rhylon_wire_mesh_ss304.jpg',
    matchKeywords: ['wire mesh', 'ss 304 mesh', 'mosquito mesh'],
    brandNote: 'RHYLON / SAINT-GOBAIN',
  },
  {
    id: 'sds-fasteners',
    name: 'SDS Screws & Fasteners',
    shortLabel: 'SDS Screws',
    category: 'accessory',
    categoryLabel: 'Fastener',
    bestFor: 'All Frames (Installation)',
    description: 'SS 430 SDS CSK & SS 304 PVC CSK screws (3.9×13 to 4.8×75mm).',
    imageUrl: '/assets/hardware/rhylon_sds_fasteners.jpg',
    matchKeywords: ['sds', 'screw', 'fastener'],
    brandNote: 'RHYLON',
  },
  {
    id: 'nylon-anchors',
    name: 'Nylon Anchors',
    shortLabel: 'Nylon Anchors',
    category: 'accessory',
    categoryLabel: 'Fastener',
    bestFor: 'Wall Frame Fixing',
    description: 'Frame fixing nylon anchors (6×60, 8×60, 8×80, 8×100mm).',
    imageUrl: '/assets/hardware/rhylon_nylon_anchors.jpg',
    matchKeywords: ['nylon anchor', 'anchor'],
    brandNote: 'RHYLON',
  },
  {
    id: 'silicone-sealant',
    name: 'Silicone / PU Sealant',
    shortLabel: 'Silicone Sealant',
    category: 'accessory',
    categoryLabel: 'Sealant',
    bestFor: 'Perimeter Weatherproofing',
    description: 'McCoy Soudal / BOSS / V-Tech silicone & PU foam sealant (White/Brown/Black/Clear).',
    imageUrl: '/assets/hardware/rhylon_sealant.jpg',
    matchKeywords: ['silicone', 'sealant', 'pu foam'],
    brandNote: 'McCoy / BOSS / V-Tech',
  },
  {
    id: 'anti-lift',
    name: 'Anti Lift Block',
    shortLabel: 'Anti Lift',
    category: 'accessory',
    categoryLabel: 'Security',
    bestFor: 'Sliding Windows & Doors',
    description: 'Security anti-lift stopper preventing external sash lifting.',
    imageUrl: '/assets/hardware/rhylon_anti_lift.jpg',
    matchKeywords: ['anti lift', 'anti-lift'],
    brandNote: 'RHYLON',
  },
  {
    id: 'drain-caps',
    name: 'Drain Caps',
    shortLabel: 'Drain Caps',
    category: 'accessory',
    categoryLabel: 'Cap',
    bestFor: 'All uPVC Outer Frames',
    description: 'Water drainage slot caps in matching White / Brown / Black colors.',
    imageUrl: '/assets/hardware/rhylon_drain_caps.jpg',
    matchKeywords: ['drain cap'],
    brandNote: 'RHYLON',
  },
];

export const EXTRA_HARDWARE_CHIPS = [
  '1.5mm GI Reinforcement',
  '1.8mm GI Reinforcement',
  'Silicated Weather Strip',
  'EPDM Gasket',
  'SDS Screws',
  'Silicone / PU Sealant',
];

export function isHardwareItemSelected(
  hardwareSpec: string | undefined | null,
  item: HardwareCatalogItem
): boolean {
  const lower = (hardwareSpec || '').toLowerCase();
  if (!lower.trim()) return false;
  if (lower.includes(item.name.toLowerCase())) return true;
  if (lower.includes(item.shortLabel.toLowerCase())) return true;
  // Exact segment check for keywords so shorter names don't falsely highlight longer variants
  const parts = lower.split(/\s*[·,]\s*/).map((p) => p.trim());
  return parts.some((part) => {
    if (part === item.name.toLowerCase() || part === item.shortLabel.toLowerCase()) return true;
    // Prevent "Touch Lock" matching "Touch Lock (Black)" / "Touch Lock LG" / "Touch Lock (Gold)"
    if (item.id === 'touch-lock' && (part.includes('lg') || part.includes('black') || part.includes('gold'))) {
      return false;
    }
    if (item.id === 'popup-handle' && part.includes('key')) return false;
    if (item.id === 'sliding-handle' && part.includes('key')) return false;
    if (item.id === 'lever-handle' && (part.includes('key') || part.includes('black'))) return false;
    if (item.id === 'hinge-stay' && part.includes('black')) return false;
    if (item.id === 'double-handle-key' && part.includes('knob')) return false;
    return item.matchKeywords.some((kw) => part.includes(kw));
  });
}

export function getMatchedHardwareItems(
  hardwareSpec: string | undefined | null
): HardwareCatalogItem[] {
  if (!hardwareSpec || !hardwareSpec.trim()) return [];
  return HARDWARE_CATALOG.filter((item) => isHardwareItemSelected(hardwareSpec, item));
}

export function getRecommendedHardwareSpec(windowType: string): string {
  switch (windowType) {
    case 'sliding-2':
    case 'sliding-2-5':
    case 'sliding-3':
    case 'sliding-4':
    case 'sliding-fixed-bottom':
    case 'sliding-fixed-top':
      return 'Touch Lock · Double Swing Roller (SS) · Silicated Weather Strip · EPDM Gasket · Anti Lift Block';
    case 'french-door':
    case 'french-sliding-door-3':
    case 'french-sliding-door-4':
      return 'Sliding Door Set (D Handle) · Door Roller (4 Nylon Wheels) · Sliding Espag (7.5/15mm) · Anti Lift Block';
    case 'bi-fold-door':
      return '3D Hinge (90/120 kg) · Casement Espag Rod · Shoot Bolts · D-Type Door Handle · Door Roller (2 Nylon Wheels)';
    case 'casement-1':
    case 'casement-2':
      return 'Casement Handle · Casement Espag Rod · Friction Hinge (SS 304) · EPDM Gasket';
    case 'casement-door':
      return 'Casement Doorset (L Handle) · 3D Hinge (90/120 kg) · Door Cylinder (Key & Knob) · EPDM Gasket';
    case 'casement-double-door':
      return 'Mortise Door Lock Set · 3D Hinge (90/120 kg) · Shoot Bolts · Door Cylinder (Both Key) · EPDM Gasket';
    case 'top-hung':
      return 'Friction Arm Stay (10"/12") · Cockspur Handle (L/R) · EPDM Gasket';
    case 'fixed':
    case 'louver-partition':
      return 'EPDM Gasket · Drain Caps';
    case 'custom-sketch':
    default:
      return '';
  }
}

export function toggleHardwareItemInSpec(
  currentSpec: string,
  item: HardwareCatalogItem
): string {
  const trimmed = currentSpec.trim();
  const isSelected = isHardwareItemSelected(trimmed, item);
  if (isSelected) {
    const parts = trimmed
      .split(/\s*[·,]\s*/)
      .map((p) => p.trim())
      .filter((p) => {
        if (!p) return false;
        const low = p.toLowerCase();
        if (low === item.name.toLowerCase() || low === item.shortLabel.toLowerCase()) return false;
        if (item.id === 'touch-lock' && (low.includes('lg') || low.includes('black') || low.includes('gold'))) return true;
        if (item.id === 'popup-handle' && low.includes('key')) return true;
        if (item.id === 'sliding-handle' && low.includes('key')) return true;
        if (item.id === 'lever-handle' && (low.includes('key') || low.includes('black'))) return true;
        if (item.id === 'hinge-stay' && low.includes('black')) return true;
        if (item.id === 'double-handle-key' && low.includes('knob')) return true;
        if (item.matchKeywords.some((kw) => low.includes(kw))) return false;
        return true;
      });
    return parts.join(' · ');
  }
  const next = trimmed ? `${trimmed} · ${item.name}` : item.name;
  return next.slice(0, 200);
}

export function addCustomHardwareToSpec(currentSpec: string, customName: string): string {
  const clean = customName.trim().replace(/[·,]+/g, ' ').slice(0, 60);
  if (!clean) return currentSpec;
  const trimmed = currentSpec.trim();
  const parts = trimmed
    ? trimmed
        .split(/\s*[·,]\s*/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];
  if (parts.some((p) => p.toLowerCase() === clean.toLowerCase())) return trimmed;
  parts.push(clean);
  return parts.join(' · ').slice(0, 200);
}

/**
 * Loads a bundled/public hardware image URL into a JPEG data URL suitable for jsPDF.
 * Always draws onto a pure white canvas so studio backgrounds match cleanly.
 */
export async function loadHardwareImageDataUrl(url: string): Promise<string | null> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.onload = () => resolve(i);
      i.onerror = (err) => reject(err);
      i.src = url;
    });
    const size = 260;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
    const scale = Math.min(size / img.naturalWidth, size / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = (size - dw) / 2;
    const dy = (size - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
    return canvas.toDataURL('image/jpeg', 0.88);
  } catch {
    return null;
  }
}
