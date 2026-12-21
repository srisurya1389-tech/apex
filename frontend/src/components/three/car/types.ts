export type CarPartId =
  | 'front_wing'
  | 'rear_wing'
  | 'nose'
  | 'floor'
  | 'sidepods'
  | 'suspension'
  | 'brakes'
  | 'tires'
  | 'cockpit';

export interface CarPartEngineeringSpec {
  id: CarPartId;
  name: string;
  role: string;
  detail: string;
  aeroShare: string;
}

export const CAR_PART_SPECS: Record<CarPartId, CarPartEngineeringSpec> = {
  front_wing: {
    id: 'front_wing',
    name: 'Front Wing Assembly',
    role: 'Front Downforce & Wake Conditioning',
    detail:
      'Multi-element swept mainplane and cascade flaps generate ~25-30% of total downforce while shaping outwash vortices cleanly past the rotating front tyres.',
    aeroShare: '~28% Downforce',
  },
  rear_wing: {
    id: 'rear_wing',
    name: 'Rear Wing & Beam Wing',
    role: 'Rear Axle Load & Drag Balance',
    detail:
      'Swan-neck pylons suspend the upper mainplane and slot-gapped DRS flap above the beam wing, balancing high-speed stability against straight-line drag.',
    aeroShare: '~24% Downforce',
  },
  nose: {
    id: 'nose',
    name: 'Nose Cone & Survival Monocoque',
    role: 'Crash Structure & Airflow Splitting',
    detail:
      'Tapered carbon-composite nose cone houses the front impact structure while feeding clean high-energy air toward the Venturi floor inlets.',
    aeroShare: 'Primary Structure',
  },
  floor: {
    id: 'floor',
    name: 'Venturi Floor & Rear Diffuser',
    role: 'Ground-Effect Suction',
    detail:
      'Underbody Venturi tunnels accelerate airflow through a low-pressure throat before expanding cleanly out the multi-strake rear diffuser with minimal drag penalty.',
    aeroShare: '~48% Downforce',
  },
  sidepods: {
    id: 'sidepods',
    name: 'Undercut Sidepods & Radiators',
    role: 'Power Unit Cooling & Coke-Bottle Flow',
    detail:
      'High-lip radiator inlets feed internal heat exchangers while deep lower undercuts channel clean air along the floor edge to energize the rear diffuser.',
    aeroShare: 'Thermal + Flow',
  },
  suspension: {
    id: 'suspension',
    name: 'Double-Wishbone & Push/Pullrod',
    role: 'Platform Pitch & Contact Patch Control',
    detail:
      'Aerofoil-profiled carbon A-arms and diagonal rods control camber gain, anti-dive under braking, and ride height consistency for the Venturi floor.',
    aeroShare: 'Mechanical Grip',
  },
  brakes: {
    id: 'brakes',
    name: 'Carbon Brake Discs, Calipers & Ducts',
    role: 'Kinetic Energy Dissipation',
    detail:
      'Drilled carbon-carbon rotors operate up to ~1,000 °C under heavy braking; carbon scoops cool the assembly while managing wheel wake.',
    aeroShare: '>5G Deceleration',
  },
  tires: {
    id: 'tires',
    name: '18-Inch Racing Slicks',
    role: 'Traction, Lateral Grip & Thermal Degradation',
    detail:
      'Wide rear and narrow front slick tyres deform under vertical aero load and thermal stress, driving the stint lap-time degradation slope (k).',
    aeroShare: 'Road Contact',
  },
  cockpit: {
    id: 'cockpit',
    name: 'Cockpit Tub & Halo Safety Structure',
    role: 'Driver Ergonomics & Impact Protection',
    detail:
      'Recessed carbon survival tub, telemetry steering wheel, and teardrop-faired titanium Halo protect the driver without starving the overhead roll-hoop intake.',
    aeroShare: 'FIA Safety Cell',
  },
};

export const CAR_PART_ORDER: CarPartId[] = [
  'front_wing',
  'nose',
  'tires',
  'brakes',
  'suspension',
  'cockpit',
  'sidepods',
  'floor',
  'rear_wing',
];
