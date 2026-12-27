import { ROLES } from '../data/constants'
import type { Role, ScoutPlayerReport, TeamDraft } from '../types/lol'

export function buildDemoScoutPlayers(
  allyDraft: TeamDraft,
  enemyDraft: TeamDraft
): ScoutPlayerReport[] {
  const demoAllyProfiles: Record<
    Role,
    Omit<ScoutPlayerReport, 'side' | 'role' | 'championId'>
  > = {
    top: {
      summonerName: 'NoxianDiff#EUW',
      rank: 'Esmeralda II (48 LP)',
      winRate: 56,
      recentWinRate: 70,
      gamesPlayed: 94,
      kda: '6.8/4.2/5.9 (3.02)',
      streak: 4,
      masteryPoints: 184000,
      badges: [
        { type: 'otp', label: 'OTP' },
        { type: 'winstreak', label: 'Racha +4V' },
      ],
    },
    jungle: {
      summonerName: 'SmiteKing99#EUW',
      rank: 'Esmeralda III (22 LP)',
      winRate: 52,
      recentWinRate: 50,
      gamesPlayed: 112,
      kda: '5.4/4.8/8.1 (2.81)',
      streak: 1,
      masteryPoints: 62000,
      badges: [],
    },
    mid: {
      summonerName: 'Tú (Jugador Local)',
      rank: 'Esmeralda I (64 LP)',
      winRate: 58,
      recentWinRate: 70,
      gamesPlayed: 81,
      kda: '7.1/3.9/7.4 (3.72)',
      streak: 3,
      masteryPoints: 145000,
      badges: [
        { type: 'winstreak', label: 'Racha +3V' },
        { type: 'high_wr', label: '70% WR reciente' },
      ],
    },
    adc: {
      summonerName: 'KiteOrDie#EUW',
      rank: 'Platino I (88 LP)',
      winRate: 49,
      recentWinRate: 40,
      gamesPlayed: 67,
      kda: '6.1/5.5/5.2 (2.05)',
      streak: -2,
      masteryPoints: 41000,
      badges: [],
    },
    support: {
      summonerName: 'WardMaster#EUW',
      rank: 'Esmeralda IV (15 LP)',
      winRate: 51,
      recentWinRate: 50,
      gamesPlayed: 53,
      kda: '1.8/5.1/13.2 (2.94)',
      streak: 0,
      masteryPoints: 12000,
      badges: [{ type: 'autofill', label: 'Posible Autofill' }],
    },
  }

  const demoEnemyProfiles: Record<
    Role,
    Omit<ScoutPlayerReport, 'side' | 'role' | 'championId'>
  > = {
    top: {
      summonerName: 'DunkLord#EUW',
      rank: 'Esmeralda I (71 LP)',
      winRate: 59,
      recentWinRate: 80,
      gamesPlayed: 138,
      kda: '7.4/4.6/4.1 (2.50)',
      streak: 5,
      masteryPoints: 420000,
      badges: [
        { type: 'otp', label: 'OTP' },
        { type: 'winstreak', label: 'Racha +5V' },
      ],
    },
    jungle: {
      summonerName: 'BlindMonkTilt#EUW',
      rank: 'Esmeralda III (0 LP)',
      winRate: 46,
      recentWinRate: 20,
      gamesPlayed: 104,
      kda: '4.9/6.7/6.2 (1.66)',
      streak: -4,
      masteryPoints: 95000,
      badges: [{ type: 'tilted', label: 'Tilted (-4D)' }],
    },
    mid: {
      summonerName: 'FoxFire9#EUW',
      rank: 'Esmeralda II (54 LP)',
      winRate: 55,
      recentWinRate: 60,
      gamesPlayed: 76,
      kda: '6.9/4.1/8.0 (3.63)',
      streak: 2,
      masteryPoints: 215000,
      badges: [{ type: 'otp', label: 'OTP' }],
    },
    adc: {
      summonerName: 'RocketsGoBoom#EUW',
      rank: 'Esmeralda IV (39 LP)',
      winRate: 48,
      recentWinRate: 30,
      gamesPlayed: 62,
      kda: '5.8/6.1/5.0 (1.77)',
      streak: -3,
      masteryPoints: 19000,
      badges: [
        { type: 'tilted', label: 'Tilted (-3D)' },
        { type: 'autofill', label: 'Posible Autofill' },
      ],
    },
    support: {
      summonerName: 'HookCity#EUW',
      rank: 'Esmeralda II (83 LP)',
      winRate: 57,
      recentWinRate: 70,
      gamesPlayed: 91,
      kda: '2.2/4.3/14.9 (3.98)',
      streak: 3,
      masteryPoints: 310000,
      badges: [
        { type: 'otp', label: 'OTP' },
        { type: 'winstreak', label: 'Racha +3V' },
      ],
    },
  }

  const allies: ScoutPlayerReport[] = ROLES.map((r) => ({
    side: 'ally',
    role: r.id,
    championId: allyDraft[r.id],
    ...demoAllyProfiles[r.id],
  }))

  const enemies: ScoutPlayerReport[] = ROLES.map((r) => ({
    side: 'enemy',
    role: r.id,
    championId: enemyDraft[r.id],
    ...demoEnemyProfiles[r.id],
  }))

  return [...allies, ...enemies]
}
