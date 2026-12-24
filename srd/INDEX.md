# SRD 5.2.1 Summary & Lookup Index

## How to Use This File (Minimize Context Usage)

The `srd/` directory contains ~1.87 MB (~56,000 lines) of SRD 5.2.1 markdown. **Do not read full SRD files into context.**

1. **Check the Core Rules Summary below first** for formulas, enumerations, and core mechanics.
2. **Read only the exact line range** (`StartLine`/`EndLine`) from the **Lookup Index** when you need verbatim rules or tables.
3. **Search A–Z catalogs with `rg -n`**, then read only the matching entry's slice (typically 15–100 lines):
   - Glossary term: `rg -n "^#### <Term>" srd/rules-glossary.md`
   - Spell: `rg -n "^#### <Spell Name>" srd/spells.md`
   - Monster: `rg -n "^#{2,3} <Monster Name>" srd/monsters-A-Z.md`
   - Animal: `rg -n "^## <Animal Name>" srd/animals.md`
   - Magic item: `rg -n "^#### <Item Name>" srd/magic-items.md`

---

## File Directory

| File | Lines | Size | Contents | Catalog Heading Pattern |
| --- | ---: | ---: | --- | --- |
| `playing-the-game.md` | 1,269 | 65 KB | Core mechanics: abilities, D20 tests, proficiency, actions, exploration, combat, damage/healing | Section index below |
| `rules-glossary.md` | 1,537 | 73 KB | Alphabetical authoritative definitions (conditions, actions, AoEs, hazards, rests, senses, terms) | `^#### <Term>` |
| `character-creation.md` | 1,627 | 52 KB | Character creation steps, XP/level advancement, tiers, higher-level starts, multiclassing, trinkets | Section index below |
| `character-origins.md` | 374 | 17 KB | 4 Backgrounds (Acolyte, Criminal, Sage, Soldier) and 9 Species | `^#### <Name>` |
| `classes.md` | 11,546 | 298 KB | All 12 classes (each with 1 SRD subclass), class tables, features, class spell lists | `^## <Class>` |
| `feats.md` | 183 | 8 KB | Origin, General, Fighting Style, and Epic Boon feats | `^#### <Feat>` |
| `equipment.md` | 2,286 | 72 KB | Coins, weapons (properties + masteries), armor, tools, gear, mounts/vehicles, services, crafting | Section index below |
| `spells.md` | 6,025 | 326 KB | Spellcasting rules (`L1–L259`) + A–Z spell descriptions (`L260–L6025`) | `^#### <Spell>` |
| `monsters.md` | 433 | 19 KB | Stat block anatomy, CR/XP table, monster traits/actions/legendary actions/limited usage | Section index below |
| `monsters-A-Z.md` | 19,563 | 517 KB | A–Z monster stat blocks (180+ monster groups) | `^#{2,3} <Monster>` |
| `animals.md` | 6,918 | 140 KB | A–Z beast/animal stat blocks | `^## <Animal>` |
| `magic-items.md` | 5,015 | 244 KB | Magic item rules, rarity, crafting, sentience (`L1–L577`) + A–Z items (`L578–L5015`) | `^#### <Item>` |
| `gameplay-toolbox.md` | 1,007 | 51 KB | Travel, custom backgrounds, curses/contagions, environmental effects, fear/stress, poison, traps, encounters | Section index below |

---

## Core Rules Summary (SRD 5.2.1)

### Fundamental Rules & Abilities
- **Exceptions Supersede General Rules**; **Round Down** whenever dividing or multiplying produces a fraction unless a rule specifies rounding up (`playing-the-game.md:L105-L114`).
- **6 Abilities**: Strength, Dexterity, Constitution, Intelligence, Wisdom, Charisma.
- **Ability Scores & Modifiers**: PCs 1–20 (unless a feature raises the cap), monsters up to 30. `modifier = floor((score - 10) / 2)` (1 → −5, 10–11 → +0, 20–21 → +5, 30 → +10).

### D20 Tests
- Three kinds: **Ability Checks**, **Saving Throws**, **Attack Rolls**. Succeeds if `d20 + ability mod + Proficiency Bonus (if proficient) + circumstantial modifiers >= DC (or AC)`.
- **Saving Throws**: A creature may choose to fail a save without rolling (`playing-the-game.md:L287`).
- **Attack Rolls**: Default ability is Strength (melee weapon / Unarmed Strike), Dexterity (ranged weapon), or spellcasting ability (spell attack). Natural 20 always hits (Critical Hit); natural 1 always misses.
- **Base AC**: `10 + Dexterity modifier`. Only one base AC calculation can be in effect at a time.
- **Advantage / Disadvantage**: Roll 2d20 and take higher / lower. Never stacks (always max 2d20). Any mix of Advantage and Disadvantage cancels out to 1d20. Rerolls/replacements affect only **one** of the two dice.
- **Heroic Inspiration**: Max 1 at a time (overflow can be given to another PC); expend to reroll any die immediately after rolling and use the new roll.

### Proficiency & Skills
- **Proficiency Bonus (PB)** by Level or CR: `1–4: +2`, `5–8: +3`, `9–12: +4`, `13–16: +5`, `17–20: +6`, `21–24: +7`, `25–28: +8`, `29–30: +9`.
- **No Stacking**: PB is added at most once, multiplied at most once (e.g., Expertise = 2×), and divided at most once.
- **Tool + Skill Synergy**: If proficient in both a relevant tool and relevant skill on the same ability check, add PB once and gain **Advantage** (`playing-the-game.md:L608`).
- **18 Skills**:
  - STR: Athletics
  - DEX: Acrobatics, Sleight of Hand, Stealth
  - INT: Arcana, History, Investigation, Nature, Religion
  - WIS: Animal Handling, Insight, Medicine, Perception, Survival
  - CHA: Deception, Intimidation, Performance, Persuasion

### Action Economy & Combat
- **Round**: 6 seconds. **Initiative**: Dexterity check. **Surprise** (5.2.1): Disadvantage on Initiative roll.
- **Your Turn**: Move up to Speed (can split around actions) + 1 **Action** + 1 free object interaction + 1 **Bonus Action** (only if a feature grants one).
- **Reaction**: 1 per round, resets at the start of your next turn. Occurs immediately after its trigger unless stated otherwise.
- **12 Standard Actions**: `Attack`, `Dash`, `Disengage`, `Dodge`, `Help`, `Hide`, `Influence`, `Magic`, `Ready`, `Search`, `Study`, `Utilize`.
- **Cover** (highest only, non-stacking): Half (`+2` AC & DEX saves), Three-Quarters (`+5` AC & DEX saves), Total (can't be targeted directly).
- **6 Creature Sizes**: Tiny (`2.5×2.5 ft`, 4/sq), Small (`5×5 ft`, 1 sq), Medium (`5×5 ft`, 1 sq), Large (`10×10 ft`, 2×2 sq), Huge (`15×15 ft`, 3×3 sq), Gargantuan (`20×20 ft`, 4×4 sq).
- **Difficult Terrain**: +1 ft per foot moved (non-stacking; 2 squares on a 5-ft grid).
- **Ranged Attacks**: Disadvantage beyond normal range (impossible beyond long range) or within 5 ft of a non-Incapacitated enemy who can see you.
- **Opportunity Attacks**: Reaction melee attack (weapon or Unarmed Strike) when a visible creature leaves your reach (default 5 ft); not provoked by Disengage, Teleport, or forced movement.
- **Unarmed Strike** (5.2.1, `rules-glossary.md:L1491-L1502`): Choose **Damage** (STR attack roll, `1 + STR mod` Bludgeoning), **Grapple** (target STR/DEX save vs `8 + STR mod + PB`), or **Shove** (target STR/DEX save vs `8 + STR mod + PB` to push 5 ft or knock Prone).

### Damage, Healing & Death
- **13 Damage Types**: Acid, Bludgeoning, Cold, Fire, Force, Lightning, Necrotic, Piercing, Poison, Psychic, Radiant, Slashing, Thunder.
- **Damage Floors at 0** (never negative). Multiple targets of a single save effect share one damage roll; half damage rounds down.
- **Critical Hits**: Roll all of the attack's damage dice twice (including extra dice like Sneak Attack), then add modifiers once.
- **Order of Damage Modifiers** (`playing-the-game.md:L1189-L1194`):
  1. Adjustments (bonuses, penalties, multipliers)
  2. **Resistance** (halve, round down; non-stacking)
  3. **Vulnerability** (double; non-stacking)
  - **Immunity**: Take 0 damage of that type.
- **Bloodied**: Current HP ≤ half HP maximum (no inherent effect; triggers other rules).
- **Temporary Hit Points**: Absorbed first; don't stack (choose keep or replace); expire on Long Rest; not healing and cannot revive from 0 HP.
- **Dropping to 0 HP**:
  - **Instant Death**: Monsters die at 0 HP (GM may override); any creature dies if HP max reaches 0; PC dies if leftover damage after reaching 0 HP ≥ HP max.
  - **Knocking Out** (5.2.1): Melee attack reducing creature to 0 HP can leave it at **1 HP** + Unconscious and starting a Short Rest.
  - **Death Saves**: At start of turn with 0 HP, roll 1d20 (`>= 10` success; `1` = 2 failures; `20` = regain 1 HP). 3 successes → Stable (regains 1 HP after 1d4 hours); 3 failures → Dead. Damage at 0 HP = 1 failure (2 if Critical Hit). Stabilize via Help action + DC 10 WIS (Medicine).

### Conditions (15)
| Condition | Key Mechanical Effects (SRD 5.2.1) | Glossary |
| --- | --- | --- |
| **Blinded** | Can't see; auto-fail sight checks; attacks against have Adv, your attacks have Disadv | `L255-L262` |
| **Charmed** | Can't attack/harm charmer; charmer has Adv on social checks against you | `L434-L441` |
| **Deafened** | Can't hear; auto-fail hearing checks | `L676-L681` |
| **Exhaustion** | Cumulative levels 1–6 (die at 6); `−2 × level` to D20 Tests; `−5 × level` ft Speed; Long Rest removes 1 level | `L774-L785` |
| **Frightened** | Disadv on ability checks & attacks while source is in sight; can't willingly move closer to source | `L816-L823` |
| **Grappled** | Speed 0; Disadv on attacks against targets other than grappler; grappler moves at half speed (unless Tiny or 2+ sizes smaller) | `L824-L833` |
| **Incapacitated** | No Action/Bonus Action/Reaction; breaks Concentration; can't speak; Disadv on Initiative | `L923-L934` |
| **Invisible** | Adv on Initiative; immune to sight-required effects (unless seen); attacks against have Disadv, your attacks have Adv (unless seen) | `L988-L997` |
| **Paralyzed** | Incapacitated; Speed 0; auto-fail STR/DEX saves; attacks against have Adv; hits within 5 ft are Critical Hits | `L1123-L1136` |
| **Petrified** | Inanimate solid; Incapacitated; Speed 0; auto-fail STR/DEX saves; attacks against have Adv; Resist all damage; Immune to Poisoned | `L1147-L1164` |
| **Poisoned** | Disadv on attack rolls and ability checks | `L1169-L1174` |
| **Prone** | Crawl or spend half Speed to stand; your attacks have Disadv; attacks against have Adv within 5 ft, Disadv beyond 5 ft | `L1183-L1190` |
| **Restrained** | Speed 0; attacks against have Adv; your attacks have Disadv; Disadv on DEX saves | `L1214-L1223` |
| **Stunned** | Incapacitated; auto-fail STR/DEX saves; attacks against have Adv | `L1419-L1428` |
| **Unconscious** | Incapacitated & Prone (drop held items); Speed 0; unaware; auto-fail STR/DEX saves; attacks against have Adv; hits within 5 ft are Critical Hits | `L1503-L1518` |

### Rests & Concentration
- **Short Rest** (`rules-glossary.md:L1277-L1294`): 1 hour; spend Hit Point Dice (`die + CON mod`, min 0); recharge Short Rest features. Interrupted by Initiative, non-cantrip spell, or damage.
- **Long Rest** (`rules-glossary.md:L1027-L1053`): ≥ 8 hours (≥ 6h sleep), requires ≥ 1 HP to start, 16-hour cooldown between finishes. Regain all HP, **all** spent Hit Point Dice (5.2.1), restore reduced HP max & ability scores, reduce Exhaustion by 1, recharge Long Rest features.
- **Concentration** (`rules-glossary.md:L451-L460`): Ends immediately if you start another Concentration effect, become Incapacitated/Dead, or fail a CON save on damage (`DC = min(30, max(10, floor(damage / 2)))`).

### Spellcasting (`spells.md:L1-L259`)
- **Spell Levels**: 0 (Cantrip, no slot) through 9. Upcasting fills a higher-level slot; Long Rest restores expended slots.
- **One Spell with a Spell Slot per Turn** (5.2.1, `L165-L167`): You can expend at most one spell slot to cast a spell on a turn.
- **8 Schools**: Abjuration, Conjuration, Divination, Enchantment, Evocation, Illusion, Necromancy, Transmutation.
- **Components**: Verbal (`V`), Somatic (`S`), Material (`M`; free hand, reusable unless consumed; Component Pouch or Focus substitutes for non-costly, non-consumed `M`).
- **Casting in Armor**: Requires armor training with any armor worn.
- **Rituals**: Must have prepared; +10 minutes casting time (requires Magic action each turn + Concentration); no slot expended.
- **Formulas**: `Spell Save DC = 8 + spellcasting mod + PB`; `Spell Attack = spellcasting mod + PB`.
- **6 Areas of Effect**: Cone, Cube, Cylinder, Emanation (5.2.1), Line, Sphere.
- **Combining Spells**: Different spells stack; duplicate casts of the same spell don't stack (most potent, or most recent if tied, applies).

### Equipment, Creature Types & Character Foundations
- **Coins**: `1 PP = 10 GP = 20 EP = 100 SP = 1000 CP`; 50 coins = 1 lb.
- **10 Weapon Properties**: Ammunition, Finesse, Heavy, Light, Loading, Range, Reach, Thrown, Two-Handed, Versatile (`equipment.md:L64-L89`).
- **8 Weapon Mastery Properties** (5.2.1): Cleave, Graze, Nick, Push, Sap, Slow, Topple, Vex (`equipment.md:L90-L113`).
- **Armor**: Light, Medium, Heavy (1 suit max) + Shield (1 max). Lack of training → Disadv on STR/DEX D20 Tests & no spellcasting; Shield AC requires training.
- **14 Creature Types**: Aberration, Beast, Celestial, Construct, Dragon, Elemental, Fey, Fiend, Giant, Humanoid, Monstrosity, Ooze, Plant, Undead (`rules-glossary.md:L515-L550`).

---

## Lookup Index (Exact Line Ranges)

### `playing-the-game.md`
| Topic | Lines |
| --- | --- |
| Rhythm of Play, Six Abilities, Scores & Modifiers | `L3–L177` |
| D20 Tests (Checks, Saves, Attacks, AC, Nat 20/1, Adv/Disadv, Heroic Inspiration) | `L178–L426` |
| Proficiency Bonus Table, Skills Table, Save & Equipment Proficiencies | `L427–L609` |
| Actions Table, Bonus Actions, Reactions | `L610–L698` |
| Social Interaction & Exploration (Vision/Light, Hiding, Objects, Hazards, Travel Pace) | `L699–L870` |
| Combat (Initiative, Surprise, Turns, Grid, Movement, Size, Attacks, Cover, Ranged/Melee, Mounted, Underwater) | `L871–L1137` |
| Damage & Healing (HP, Crits, Resistance/Vulnerability Order, Immunity, 0 HP, Death Saves, Temp HP) | `L1138–L1269` |

### `rules-glossary.md` (Grouped Quick Links)
- **Conventions**: `L3–L146`
- **Actions**: Attack `L235`, Dash `L664`, Disengage `L748`, Dodge `L752`, Help `L856`, Hide `L871`, Influence `L939`, Magic `L1054`, Ready `L1199`, Search `L1240`, Study `L1380`, Utilize `L1523`
- **Areas of Effect**: Overview `L202`, Cone `L497`, Cube `L555`, Cylinder `L565`, Emanation `L758`, Line `L1012`, Sphere `L1327`
- **Hazards**: Overview `L844`, Burning `L365`, Dehydration `L686`, Falling `L798`, Malnutrition `L1064`, Suffocation `L1429`
- **Senses & Light**: Blindsight `L263`, Bright Light `L361`, Darkness `L656`, Darkvision `L660`, Dim Light `L740`, Heavily Obscured `L852`, Lightly Obscured `L1008`, Passive Perception `L1137`, Tremorsense `L1471`, Truesight `L1477`
- **Movement & Space**: Burrow `L369`, Climbing `L442`, Climb Speed `L447`, Crawling `L507`, Difficult Terrain `L723`, Flying `L804`, Fly Speed `L808`, High Jump `L879`, Hover `L897`, Jumping `L998`, Long Jump `L1018`, Occupied Space `L1115`, Reach `L1191`, Size `L1299`, Speed `L1307`, Swimming `L1437`, Swim Speed `L1441`, Teleportation `L1457`, Unoccupied Space `L1519`
- **Core Mechanics**: Armor Class `L225`, Attunement `L251`, Bloodied `L267`, Breaking Objects `L275`, Carrying Capacity `L381`, Concentration `L451`, Creature Type `L515`, Damage Threshold `L583`, Damage Types `L587`, Expertise `L790`, Grappling `L834`, Heroic Inspiration `L865`, Improvised Weapons `L911`, Knocking Out `L1002`, Long Rest `L1027`, Short Rest `L1277`, Simultaneous Effects `L1295`, Stat Block `L1337`, Surprise `L1433`, Unarmed Strike `L1491`
- **Attitudes**: Overview `L247`, Friendly `L812`, Hostile `L893`, Indifferent `L935`

### `character-creation.md`, `character-origins.md`, `feats.md`
- **`character-creation.md`**: Steps 1–5 (`L7–L648`), Level Advancement & XP Table (`L649–L832`), Starting at Higher Levels (`L833–L884`), Multiclassing & Multiclass Spell Slots (`L885–L1211`), Trinkets (`L1212–L1627`).
- **`character-origins.md`**: Backgrounds (`L3–L64`: Acolyte `L33`, Criminal `L41`, Sage `L49`, Soldier `L57`); Species (`L65–L374`: Dragonborn `L97`, Dwarf `L162`, Elf `L180`, Gnome `L235`, Goliath `L253`, Halfling `L279`, Human `L295`, Orc `L309`, Tiefling `L325`).
- **`feats.md`**: Parts of a Feat (`L7–L18`), Origin Feats (`L19–L58`: Alert, Magic Initiate, Savage Attacker, Skilled), General Feats (`L59–L82`: ASI, Grappler), Fighting Styles (`L83–L108`: Archery, Defense, Great Weapon Fighting, Two-Weapon Fighting), Epic Boons (`L109–L183`).

### `classes.md`
| Class | Lines | SRD Subclass |
| --- | --- | --- |
| Barbarian | `L3–L372` | Path of the Berserker |
| Bard | `L373–L1746` | College of Lore |
| Cleric | `L1747–L3012` | Life Domain |
| Druid | `L3013–L4578` | Circle of the Land |
| Fighter | `L4579–L4895` | Champion |
| Monk | `L4896–L5289` | Warrior of the Open Hand |
| Paladin | `L5290–L6068` | Oath of Devotion |
| Ranger | `L6069–L6840` | Hunter |
| Rogue | `L6841–L7170` | Thief |
| Sorcerer | `L7171–L8689` | Draconic Sorcery |
| Warlock | `L8690–L9797` | Fiend Patron |
| Wizard | `L9798–L11546` | Evoker |

### `equipment.md`
- Coins `L3–L41` | Weapons (Proficiency, Properties, Masteries, Table) `L42–L446` | Armor & Training `L447–L603` | Tools `L604–L763` | Adventuring Gear `L764–L1681` | Mounts & Vehicles `L1682–L1939` | Lifestyle, Food/Lodging, Hirelings, Spellcasting Services `L1940–L2136` | Magic Items (Identifying, Attunement, Wearing) `L2137–L2181` | Crafting (Nonmagical, Potions of Healing, Spell Scrolls) `L2182–L2286`.

### `spells.md`, `monsters.md`, `magic-items.md`, `gameplay-toolbox.md`
- **`spells.md`**: Gaining/Preparing (`L3–L70`), Casting/Slots/Schools (`L71–L160`), Casting Time/Range/Components/Duration (`L161–L219`), Effects/Targets/Saves/Attacks/Combining (`L220–L259`), Spell Descriptions A–Z (`L260–L6025`, search with `rg -n "^#### <Name>" srd/spells.md`).
- **`monsters.md`**: Stat Block Overview (`L3–L22`), Parts of a Stat Block (`L23–L433`: Size/Type/Alignment `L27–L74`, AC/Init/HP/Speed `L75–L142`, Abilities/Skills/Defenses/Gear/Senses/Languages `L143–L198`, CR & XP Table `L199–L368`, Traits/Actions/Bonus/Reactions/Legendary/Limited Usage `L369–L433`).
- **`magic-items.md`**: Categories (`L5–L158`), Rules & Rarity (`L159–L218`), Activating/Cursed/Resilience (`L219–L258`), Crafting (`L259–L376`), Sentient Items (`L377–L577`), Magic Items A–Z (`L578–L5015`, search with `rg -n "^#### <Name>" srd/magic-items.md`).
- **`gameplay-toolbox.md`**: Travel Pace & Vehicles (`L3–L141`), Creating a Background (`L142–L172`), Curses & Contagions (`L173–L264`), Environmental Effects (`L265–L306`), Fear & Mental Stress (`L307–L394`), Poison (`L395–L505`), Traps (`L506–L797`), Combat Encounters & Budgets (`L798–L1007`).
