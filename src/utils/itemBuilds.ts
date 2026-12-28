import { getItemIconUrl } from '../data/constants'
import type {
  BuildItemEntry,
  Champion,
  ChampionLiveMeta,
  DDragonAssets,
  EnemyDraft,
  LcuImportItemSetPayload,
  SituationalBuild,
} from '../types/lol'

export const LIFELINE_IDS = new Set(['3053', '3156'])
export const ARMOR_PEN_IDS = new Set(['3033', '3036', '6694'])
const EXCLUSIVE_ITEM_GROUPS = [LIFELINE_IDS, ARMOR_PEN_IDS]

export function conflictsWithExisting(
  candidateId: string,
  existingIds: Iterable<string>
): boolean {
  for (const group of EXCLUSIVE_ITEM_GROUPS) {
    if (!group.has(candidateId)) continue
    for (const existing of existingIds) {
      if (existing !== candidateId && group.has(existing)) return true
    }
  }
  return false
}

const FALLBACK_ITEM_NAMES: Record<string, { name: string; gold: number }> = {
  '3006': { name: 'Grebas de berserker', gold: 1100 },
  '3020': { name: 'Botas de hechicero', gold: 1100 },
  '3047': { name: 'Botas blindadas', gold: 1200 },
  '3111': { name: 'Botas de mercurio', gold: 1250 },
  '3158': { name: 'Botas jonias de la lucidez', gold: 900 },
  '3009': { name: 'Botas de rapidez', gold: 1000 },
  '3078': { name: 'Fuerza de trinidad', gold: 3333 },
  '3071': { name: 'Cuchilla negra', gold: 3000 },
  '3053': { name: 'Calibrador de Sterak', gold: 3200 },
  '3161': { name: 'Lanza de Shojin', gold: 3100 },
  '3074': { name: 'Hidra voraz', gold: 3300 },
  '3142': { name: 'Filo fantasmal de Youmuu', gold: 2800 },
  '6692': { name: 'Eclipse', gold: 2900 },
  '3031': { name: 'Filo infinito', gold: 3500 },
  '3036': { name: 'Recuerdos de lord Dominik', gold: 3300 },
  '3033': { name: 'Recordatorio letal', gold: 3000 },
  '3085': { name: 'Huracán de Runaan', gold: 2650 },
  '3046': { name: 'Bailarín espectral', gold: 2650 },
  '3094': { name: 'Cañón de fuego rápido', gold: 2650 },
  '6672': { name: 'Verdugo de krakens', gold: 3000 },
  '3124': { name: 'Hoja de furia de Guinsoo', gold: 3000 },
  '3153': { name: 'Hoja del rey arruinado', gold: 3200 },
  '3089': { name: 'Sombrero mortal de Rabadon', gold: 3500 },
  '3157': { name: 'Reloj de arena de Zhonya', gold: 3250 },
  '3135': { name: 'Bastón del Vacío', gold: 3000 },
  '3165': { name: 'Morellonomicón', gold: 2850 },
  '6653': { name: 'Tormento de Liandry', gold: 3000 },
  '6655': { name: 'Eco de Luden', gold: 2750 },
  '3116': { name: 'Cetro de cristal de Rylai', gold: 2600 },
  '4645': { name: 'Llamasombría', gold: 3200 },
  '3102': { name: 'Velo del hada de la muerte', gold: 3000 },
  '3115': { name: 'Diente de Nashor', gold: 2900 },
  '3068': { name: 'Égida de fuego solar', gold: 2800 },
  '3075': { name: 'Malla de espinas', gold: 2450 },
  '3110': { name: 'Corazón de hielo', gold: 2500 },
  '3065': { name: 'Rostro espiritual', gold: 2700 },
  '3143': { name: 'Presagio de Randuin', gold: 2700 },
  '3084': { name: 'Corazón de acero', gold: 3000 },
  '3190': { name: 'Medallón de los Solari de Hierro', gold: 2200 },
  '3107': { name: 'Redención', gold: 2300 },
  '3504': { name: 'Incensario ardiente', gold: 2200 },
  '3109': { name: 'Promesa de caballero', gold: 2300 },
  '3050': { name: 'Convergencia de Zeke', gold: 2200 },
  '6609': { name: 'Mecanoespada punki', gold: 3000 },
  '3091': { name: 'Final del ingenio', gold: 2800 },
  '3156': { name: 'Fauces de Malmortius', gold: 3100 },
  '3026': { name: 'Ángel de la guarda', gold: 3200 },
  '6617': { name: 'Renovación de piedra lunar', gold: 2200 },
  '2502': { name: 'Desesperanza eterna', gold: 2800 },
  '2503': { name: 'Antorcha de fuego negro', gold: 2800 },
  '2504': { name: 'Rookern kaénico', gold: 2900 },
  '6694': { name: 'Rencor de Serylda', gold: 3000 },
  '3814': { name: 'Filo de la noche', gold: 3000 },
}

function makeItem(
  id: string,
  assets: DDragonAssets,
  tag?: string,
  reason?: string
): BuildItemEntry {
  const live = assets.itemsById[id]
  const fb = FALLBACK_ITEM_NAMES[id]
  return {
    id,
    name: live?.name ?? fb?.name ?? `Objeto #${id}`,
    gold: live?.gold ?? fb?.gold ?? 0,
    iconUrl: live?.iconUrl ?? getItemIconUrl(id, assets.version),
    tag,
    reason,
  }
}

/**
 * Generates a dynamic Core + Boots + Situational build adapted to the current enemy draft,
 * using real live meta (OP.GG) as primary source and Fighter > Tank fallback priority.
 */
export function buildSituationalItems(
  champion: Champion,
  enemyDraft: EnemyDraft,
  assets: DDragonAssets,
  liveMeta?: ChampionLiveMeta | null
): SituationalBuild {
  const enemies = Object.values(enemyDraft)
    .filter((id): id is string => Boolean(id))
    .map((id) => assets.championsById[id])
    .filter(Boolean)

  const adEnemies = enemies.filter((e) => e.damageType === 'AD')
  const apEnemies = enemies.filter((e) => e.damageType === 'AP')
  const healEnemies = enemies.filter((e) => e.tags.includes('healing'))
  const tankEnemies = enemies.filter((e) => e.tags.includes('tank'))
  const ccEnemies = enemies.filter((e) => e.tags.includes('cc-heavy'))

  const isMarksman = champion.riotTags.includes('Marksman')
  const isSupport = champion.primaryRole === 'support'
  // Prioritize Fighter (Bruiser) over Tank whenever a champion has both tags (e.g. Trundle)
  const isFighter = champion.riotTags.includes('Fighter')
  const isTank = !isFighter && (champion.damageType === 'Tanque' || champion.riotTags[0] === 'Tank')
  const isEnchanter = champion.tags.includes('enchanter')
  const isMage =
    !isTank &&
    (champion.damageType === 'AP' || (!isFighter && champion.riotTags.includes('Mage')))
  const isAssassinAd =
    champion.tags.includes('assassin') && champion.damageType === 'AD'

  // 1. Dynamic Boots choice (starts from live Meta boots if available!)
  let bootsId = liveMeta?.bootsId || '3158'
  let bootsTag = liveMeta?.bootsId ? 'Meta Real' : 'Estándar'
  let bootsReason = liveMeta?.bootsId
    ? `Botas más jugadas en el meta actual para ${champion.name}.`
    : 'Aceleración de habilidades y hechizos de invocador.'

  if (!liveMeta?.bootsId) {
    if (isMarksman) {
      bootsId = '3006'
      bootsReason = 'Velocidad de ataque clave para maximizar tu DPS temprano.'
    } else if (isMage && !isSupport) {
      bootsId = '3020'
      bootsReason = 'Penetración mágica plana para maximizar el burst en objetivos frágiles.'
    } else if (isTank || isFighter || champion.tags.includes('bruiser')) {
      bootsId = '3047'
      bootsReason = 'Mitigación de daño físico y ataques básicos en intercambios.'
    }
  }

  // Override boots dynamically against extreme enemy profiles (unless strict crit marksman)
  if (!isMarksman && !isEnchanter) {
    if (adEnemies.length >= 3) {
      bootsId = '3047'
      bootsTag = 'Anti-AD'
      bootsReason = `Mitiga el alto daño físico enemigo (${adEnemies.length} AD).`
    } else if (ccEnemies.length >= 2 || apEnemies.length >= 3) {
      bootsId = '3111'
      bootsTag = ccEnemies.length >= 2 ? 'Anti-CC' : 'Anti-AP'
      bootsReason =
        ccEnemies.length >= 2
          ? `Tenacidad esencial contra el fuerte CC enemigo (${ccEnemies.slice(0, 2).map((e) => e.name).join(', ')}).`
          : `Resistencia mágica temprana contra ${apEnemies.length} campeones AP.`
    }
  }

  // 2. Core 3 items: use REAL live meta core order first, else archetype fallback (Fighter > Tank!)
  let coreIds: string[] = []
  if (liveMeta && liveMeta.coreItems.length >= 2) {
    coreIds = liveMeta.coreItems.slice(0, 3)
  }

  if (coreIds.length < 3) {
    let fallbackCore: [string, string, string] = ['3074', '3078', '3053']
    if (isMarksman) {
      if (champion.id === 'vayne' || champion.id === 'kaisa' || champion.id === 'kogmaw') {
        fallbackCore = ['6672', '3124', '3153']
      } else if (champion.id === 'ezreal') {
        fallbackCore = ['3078', '3161', '6694']
      } else {
        fallbackCore = ['6672', '3031', '3094']
      }
    } else if (isEnchanter) {
      fallbackCore = ['6617', '3107', '3504']
    } else if (isSupport && isTank) {
      fallbackCore = ['3190', '3109', '3050']
    } else if (isTank) {
      fallbackCore = ['3068', '2502', '3110']
    } else if (isMage) {
      if (champion.id === 'lillia' || champion.id === 'brand' || champion.id === 'mordekaiser') {
        fallbackCore = ['6653', '3116', '3157']
      } else if (champion.id === 'sylas' || champion.id === 'diana' || champion.id === 'gwen') {
        fallbackCore = ['3115', '4645', '3157']
      } else {
        fallbackCore = ['6655', '4645', '3089']
      }
    } else if (isAssassinAd) {
      fallbackCore = ['3142', '6692', '6694']
    } else {
      // Fighter / Bruiser / Splitpusher priority
      fallbackCore =
        champion.id === 'aatrox' || champion.id === 'riven'
          ? ['6692', '3071', '3053']
          : ['3078', '3074', '3053']
    }

    for (const id of fallbackCore) {
      if (coreIds.length >= 3) break
      if (!coreIds.includes(id)) coreIds.push(id)
    }
  }

  // 3. Dynamic Situational Items (3 slots tailored to current enemy team!)
  const situational: BuildItemEntry[] = []
  const usedIds = new Set<string>([bootsId, ...coreIds])

  const pushSituational = (id: string, tag: string, reason: string) => {
    if (usedIds.has(id) || conflictsWithExisting(id, usedIds) || situational.length >= 3) return
    usedIds.add(id)
    situational.push(makeItem(id, assets, tag, reason))
  }

  // Anti-Heal trigger
  if (healEnemies.length >= 1) {
    const healers = healEnemies.slice(0, 2).map((e) => e.name).join(', ')
    if (isMarksman) {
      pushSituational('3033', 'Anti-Curación', `Corta la curación de ${healers} y perfora armadura.`)
    } else if (isMage || isEnchanter) {
      pushSituational('3165', 'Anti-Curación', `Aplica Heridas Graves constantes contra ${healers}.`)
    } else if (isTank) {
      pushSituational('3075', 'Anti-Curación', `Refleja daño y corta la curación de ${healers}.`)
    } else {
      pushSituational('6609', 'Anti-Curación', `Corta la regeneración de ${healers} en duelos.`)
    }
  }

  // Anti-AP / Magic Resist trigger
  if (apEnemies.length >= 2) {
    const apNames = apEnemies.slice(0, 2).map((e) => e.name).join(', ')
    if (isMage) {
      pushSituational('3102', 'Anti-AP', `Escudo de hechizos y RM contra el burst de ${apNames}.`)
    } else if (isTank) {
      pushSituational('2504', 'Anti-AP', `Escudo mágico masivo contra el daño de ${apNames}.`)
    } else if (isMarksman) {
      pushSituational('3091', 'Anti-AP', `Velocidad de ataque + Tenacidad y RM frente a ${apNames}.`)
    } else {
      pushSituational('3156', 'Anti-AP', `Escudo Salvavidas contra el burst mágico de ${apNames}.`)
    }
  }

  // Anti-AD / Armor trigger
  if (adEnemies.length >= 3) {
    const adNames = adEnemies.slice(0, 2).map((e) => e.name).join(', ')
    if (isMage) {
      pushSituational('3157', 'Anti-AD', `Armadura + Estasis para anular a ${adNames}.`)
    } else if (isTank) {
      pushSituational('3143', 'Anti-AD', `Reduce críticos y el DPS físico de ${adNames}.`)
    } else if (isEnchanter) {
      if (!usedIds.has('3190')) {
        pushSituational('3190', 'Anti-AD', `Escudo en área y armadura para proteger al equipo de ${adNames}.`)
      } else {
        pushSituational('3157', 'Anti-AD', `Armadura + Estasis para anular el burst físico de ${adNames}.`)
      }
    } else {
      pushSituational('3026', 'Anti-AD', `Armadura y resurrección frente al daño físico de ${adNames}.`)
    }
  }

  // Anti-Tank Penetration trigger
  if (tankEnemies.length >= 2) {
    const tankNames = tankEnemies.slice(0, 2).map((e) => e.name).join(', ')
    if (isMarksman) {
      pushSituational('3036', 'Anti-Tanque', `Penetración de armadura porcentual para fundir a ${tankNames}.`)
    } else if (isMage) {
      pushSituational('3135', 'Anti-Tanque', `40% de penetración mágica contra la RM de ${tankNames}.`)
    } else if (!isTank && !isSupport) {
      pushSituational('3153', 'Anti-Tanque', `Daño porcentual por vida actual contra ${tankNames}.`)
    }
  }

  // Fill remaining situational slots from REAL live meta situational items first!
  if (liveMeta && liveMeta.situationalItems.length > 0) {
    for (const sit of liveMeta.situationalItems) {
      if (situational.length >= 3) break
      pushSituational(
        sit.id,
        'Meta Real',
        `Opción situacional frecuente en el parche (${sit.winRate.toFixed(1)}% WR · ${sit.pickRate.toFixed(1)}% PR).`
      )
    }
  }

  // Fill remaining situational slots with reliable class options
  const fallbackPool: [string, string, string][] = isMarksman
    ? [
        ['3036', 'Penetración', 'Imprescindible cuando los rivales acumulan armadura.'],
        ['3026', 'Supervivencia', 'Segunda vida clave en peleas decisivas de late game.'],
        ['3046', 'Movilidad', 'Velocidad de ataque y movimiento para kitear mejor.'],
      ]
    : isMage
      ? [
          ['3157', 'Defensivo', 'Estasis para esquivar definitivas y ganar tiempo.'],
          ['3135', 'Penetración', 'Atraviesa la resistencia mágica en juego tardío.'],
          ['3102', 'Escudo', 'Bloquea iniciaciones y combos de control clave.'],
        ]
      : isTank
        ? [
            ['3075', 'Armadura', 'Castiga a los tiradores enemigos y aplica Cortacuras.'],
            ['3065', 'Res. Mágica', 'Potencia tus curaciones y escudos junto a RM.'],
            ['3143', 'Anti-Crítico', 'Reduce el daño crítico de hipercarries enemigos.'],
          ]
        : isEnchanter
          ? [
              ['3190', 'Escudo Área', 'Protege a todo tu equipo contra daño explosivo.'],
              ['3165', 'Anti-Curación', 'Aplica Cortacuras si tu equipo no lo compró.'],
              ['3157', 'Supervivencia', 'Evita ser el objetivo principal de asesinos.'],
            ]
          : [
              ['3026', 'Supervivencia', 'Permite iniciar peleas agresivas con red de seguridad.'],
              ['3814', 'Anti-CC', 'Escudo de hechizos para evitar ser frenado al entrar.'],
              ['3156', 'Anti-Burst AP', 'Asegura duelos contra magos con mucho daño.'],
            ]

  for (const [id, tag, reason] of fallbackPool) {
    if (situational.length >= 3) break
    pushSituational(id, tag, reason)
  }

  const adaptationReasons: string[] = []
  if (healEnemies.length >= 1) adaptationReasons.push('anti-curación')
  if (adEnemies.length >= 3) adaptationReasons.push('armadura anti-AD')
  if (apEnemies.length >= 2) adaptationReasons.push('resistencia mágica')
  if (tankEnemies.length >= 2) adaptationReasons.push('penetración anti-tanques')

  const metaPrefix =
    liveMeta && liveMeta.coreItems.length >= 2
      ? `Build real del meta (${liveMeta.source.toUpperCase()})`
      : 'Build recomendada'

  const adaptationSummary =
    adaptationReasons.length > 0
      ? `${metaPrefix} adaptada priorizando ${adaptationReasons.join(', ')}.`
      : `${metaPrefix} en orden óptimo del parche; añade enemigos arriba para ajustar situacionales.`

  return {
    boots: makeItem(bootsId, assets, bootsTag, bootsReason),
    core: coreIds.map((id) => makeItem(id, assets)),
    situational,
    adaptationSummary,
  }
}

export function buildLcuItemSetPayload(
  champion: Champion,
  build: SituationalBuild
): LcuImportItemSetPayload {
  return {
    title: `HextechDraft: ${champion.name}`,
    championKey: champion.numericKey,
    championName: champion.name,
    blocks: [
      {
        type: `Botas recomendadas (${build.boots.tag ?? 'Estándar'})`,
        items: [{ id: build.boots.id, count: 1 }],
      },
      {
        type: 'Core Build (3 principales)',
        items: build.core.map((i) => ({ id: i.id, count: 1 })),
      },
      {
        type: 'Situacionales contra el equipo enemigo',
        items: build.situational.map((i) => ({ id: i.id, count: 1 })),
      },
    ],
  }
}
