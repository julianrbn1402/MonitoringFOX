import { Shift, Material } from './types';

export const SHIFT_TIMES: Record<Shift, string[]> = {
  'Shift 1': [
    '06:00', '07:00', '08:00', '09:00', '10:00', '11:00', 
    '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'
  ],
  'Shift 2': [
    '18:00', '19:00', '20:00', '21:00', '22:00', '23:00', 
    '00:00', '01:00', '02:00', '03:00', '04:00', '05:00'
  ],
};

export const SHIFT_TIME_BLOCKS: Record<Shift, string[]> = {
  'Shift 1': [
    '06:00-08:00', '08:00-10:00', '10:00-12:00',
    '12:00-14:00', '14:00-16:00', '16:00-18:00'
  ],
  'Shift 2': [
    '18:00-20:00', '20:00-22:00', '22:00-00:00',
    '00:00-02:00', '02:00-04:00', '04:00-06:00'
  ],
};

export const MATERIAL_CONFIG: Record<Material, { ritaseFactor: number; productivityTarget: number }> = {
  'ON Kat. 1': {
    ritaseFactor: 41,
    productivityTarget: 540,
  },
  'ON/Daywork Kat. 2': {
    ritaseFactor: 41,
    productivityTarget: 486,
  },
  'MD/Daywork': {
    ritaseFactor: 24.6,
    productivityTarget: 260,
  },
  'Rehandling CC': {
    ritaseFactor: 24.6, // Assuming same as MD/Daywork
    productivityTarget: Infinity, // No productivity target
  },
};

const rawUnits = [
    'EX1217', 'EX1204', 'EX1197', 'DZ585', 'DZ573', 'DZ1351', 'GD626', 'GD444', 
    'HD4150', 'HD5482', 'HD4288', 'HD5460', 'HD3394', 'HD5479', 'HD4473', 
    'HD4214', 'HD4236', 'HD4529', 'HD4591', 'HD4466', 'HD3930', 'HD4129', 
    'HD4369', 'HD4189', 'TW228', 'TW2653', 'LOWBOY 2798'
];

const getUnitInfo = (unit: string) => {
    const match = unit.match(/^([A-Z]+)(\d+.*)$/);
    if (match) {
        return { prefix: match[1], number: parseInt(match[2].replace(/\s/g, ''), 10), original: unit };
    }
    const lowboyMatch = unit.match(/^(LOWBOY)\s(\d+)$/);
     if (lowboyMatch) {
        return { prefix: lowboyMatch[1], number: parseInt(lowboyMatch[2], 10), original: unit };
    }
    return { prefix: unit, number: 0, original: unit };
};

export const UNIT_OPTIONS = rawUnits
  .map(getUnitInfo)
  .sort((a, b) => {
    if (a.prefix < b.prefix) return -1;
    if (a.prefix > b.prefix) return 1;
    return a.number - b.number;
  })
  .map(u => u.original);

const prodtyDelayRawUnits = [
    'EX1217', 'EX1204', 'EX1197', 'EX1082', 'EX1148', 'EX1169', 
    'EX1191', 'EX1233', 'EX1301', 'EX1065', 'EX1104', 'EX2380'
];

export const PRODTY_DELAY_UNIT_OPTIONS = prodtyDelayRawUnits
  .map(getUnitInfo)
  .sort((a, b) => {
    if (a.prefix < b.prefix) return -1;
    if (a.prefix > b.prefix) return 1;
    return a.number - b.number;
  })
  .map(u => u.original);

export const PIT_OPTIONS = [
    'Jumbang', 'Pit 12', 'Pit 9N'
];