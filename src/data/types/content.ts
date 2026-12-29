import type { MonsterDef, BossDef, EliteAffixDef, PackDef } from './monsters';
import type { SkillDef, PassiveDef, StatusDef } from './skills';
import type { AffixDef, GemDef, ItemBaseDef, LegendaryDef, LegendaryGemDef, SetDef } from './items';
import type { AchievementDef, AreaDef, AreaTextDef, BestiaryDef, CinematicDef, DialogueDef, DifficultyDef, LoreDef, NpcDef, ParagonDef, PotionDef, PropDef, QuestDef, RealmDef, RiftThemeDef, ShrineDef, TipDef, VoiceDef, WorldEventDef } from './world';

/** 一个内容文件可以贡献任意几类数据。放在 src/data/content/ 下即被自动收集。 */
export interface Content {
  skills?: SkillDef[]; passives?: PassiveDef[]; statuses?: StatusDef[];
  monsters?: MonsterDef[]; bosses?: BossDef[]; eliteAffixes?: EliteAffixDef[]; packs?: PackDef[];
  itemBases?: ItemBaseDef[]; affixes?: AffixDef[]; legendaries?: LegendaryDef[]; sets?: SetDef[]; gems?: GemDef[]; legendaryGems?: LegendaryGemDef[];
  areas?: AreaDef[]; props?: PropDef[]; npcs?: NpcDef[]; quests?: QuestDef[]; dialogues?: DialogueDef[]; lore?: LoreDef[]; events?: WorldEventDef[]; shrines?: ShrineDef[];
  realms?: RealmDef[]; potions?: PotionDef[]; difficulties?: DifficultyDef[]; paragon?: ParagonDef[]; achievements?: AchievementDef[]; riftThemes?: RiftThemeDef[];
  cinematics?: CinematicDef[]; voices?: VoiceDef[]; areaTexts?: AreaTextDef[]; tips?: TipDef[]; bestiary?: BestiaryDef[];
}
export const defineContent = (c: Content): Content => c;
