import { AchievementDef, QuestDef } from './types';

export const QUESTS: QuestDef[] = [
  {
    id: 'q_first_supplies',
    stage: 1,
    title: 'Gather First Supplies',
    summary: 'Scavenge the beach for kindling, stone, and tough fronds to survive your first day.',
    objectives: [
      { id: 'sticks', kind: 'collect_item', targetId: 'stick', required: 5, label: 'Collect 5 sticks' },
      { id: 'stones', kind: 'collect_item', targetId: 'stone', required: 5, label: 'Collect 5 stones' },
      { id: 'fiber', kind: 'collect_item', targetId: 'fiber', required: 4, label: 'Gather 4 plant fiber' },
    ],
    rewards: [
      { itemId: 'coconut', quantity: 2 },
      { itemId: 'bandage', quantity: 1 },
    ],
  },
  {
    id: 'q_first_fire',
    stage: 1,
    title: 'Light the Night',
    summary: 'Build a campfire and drink fresh water so you can survive when darkness falls.',
    objectives: [
      { id: 'campfire', kind: 'build_kind', targetId: 'campfire', required: 1, label: 'Build a campfire' },
      { id: 'water', kind: 'discover_region', targetId: 'freshwater', required: 1, label: 'Find Lagoon Springs' },
    ],
    rewards: [
      { itemId: 'clean_water', quantity: 2 },
      { itemId: 'cooked_fish', quantity: 1 },
    ],
  },
  {
    id: 'q_establishing_camp',
    stage: 2,
    title: 'Establish Camp',
    summary: 'Craft a stone axe, build your first shelter, and place a storage chest.',
    objectives: [
      { id: 'axe', kind: 'craft_item', targetId: 'stone_axe', required: 1, label: 'Craft a stone axe' },
      { id: 'shelter', kind: 'build_kind', targetId: 'shelter', required: 1, label: 'Build a leaf shelter' },
      { id: 'chest', kind: 'build_kind', targetId: 'chest', required: 1, label: 'Place a storage chest' },
    ],
    rewards: [
      { itemId: 'wood', quantity: 6 },
      { itemId: 'rope', quantity: 2 },
    ],
  },
  {
    id: 'q_food_and_night',
    stage: 2,
    title: 'Sustenance & Dawn',
    summary: 'Craft a fishing rod, cook warm food over embers, and endure your first night.',
    objectives: [
      { id: 'rod', kind: 'craft_item', targetId: 'fishing_rod', required: 1, label: 'Craft a fishing rod' },
      { id: 'cook', kind: 'cook_food', required: 1, label: 'Cook 1 meal' },
      { id: 'night', kind: 'survive_nights', required: 1, label: 'Survive 1 night' },
    ],
    rewards: [
      { itemId: 'herbal_salve', quantity: 1 },
      { itemId: 'berries', quantity: 4 },
    ],
  },
  {
    id: 'q_explore_island',
    stage: 3,
    title: 'Chart the Interior',
    summary: 'Venture inland to explore the dense forest, the shipwreck, and Echo Cavern.',
    objectives: [
      { id: 'forest', kind: 'discover_region', targetId: 'forest', required: 1, label: 'Discover Emerald Canopy' },
      { id: 'wreck', kind: 'discover_region', targetId: 'shipwreck', required: 1, label: 'Inspect Wreck of the Halcyon' },
      { id: 'cave', kind: 'discover_region', targetId: 'cave', required: 1, label: 'Find Echo Cavern' },
    ],
    rewards: [
      { itemId: 'iron_ore', quantity: 3 },
      { itemId: 'coal', quantity: 2 },
    ],
  },
  {
    id: 'q_advanced_survival',
    stage: 4,
    title: 'Forge & Sustain',
    summary: 'Build a workbench and water collector, then forge an iron tool.',
    objectives: [
      { id: 'bench', kind: 'build_kind', targetId: 'workbench', required: 1, label: 'Build a workbench' },
      { id: 'collector', kind: 'build_kind', targetId: 'water_collector', required: 1, label: 'Build a water collector' },
      { id: 'iron_axe', kind: 'craft_item', targetId: 'improved_axe', required: 1, label: 'Craft an iron axe' },
    ],
    rewards: [
      { itemId: 'protective_clothing', quantity: 1 },
      { itemId: 'clean_water', quantity: 2 },
    ],
  },
  {
    id: 'q_master_survivor',
    stage: 5,
    title: 'Master of the Island',
    summary: 'Raise a watchtower, reach the Obsidian Ridge summit, and prove mastery.',
    objectives: [
      { id: 'tower', kind: 'build_kind', targetId: 'watchtower', required: 1, label: 'Build a watchtower' },
      { id: 'mountain', kind: 'discover_region', targetId: 'mountain', required: 1, label: 'Climb Obsidian Ridge' },
      { id: 'cliffs', kind: 'discover_region', targetId: 'cliffs', required: 1, label: 'Visit Eastern Sea Cliffs' },
    ],
    rewards: [
      { itemId: 'compass_relic', quantity: 1 },
      { itemId: 'cooked_meat', quantity: 3 },
    ],
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_steps', title: 'First Steps', description: 'Begin your survival journey on the island.', icon: 'footprint' },
  { id: 'first_fire', title: 'First Fire', description: 'Build your first campfire.', icon: 'flame' },
  { id: 'shelter_builder', title: 'Shelter Builder', description: 'Construct a leaf shelter.', icon: 'home' },
  { id: 'explorer', title: 'Explorer', description: 'Discover a new island region.', icon: 'compass' },
  { id: 'fisherman', title: 'Fisherman', description: 'Catch your first fish.', icon: 'fish' },
  { id: 'hunter', title: 'Tracker', description: 'Track or gather supplies from island wildlife.', icon: 'target' },
  { id: 'night_survivor', title: 'Night Survivor', description: 'Endure your first full night on the island.', icon: 'moon' },
  { id: 'master_crafter', title: 'Master Crafter', description: 'Craft an advanced iron tool or reinforced rod.', icon: 'hammer' },
  { id: 'island_explorer', title: 'Island Explorer', description: 'Discover all 8 major regions of the island.', icon: 'map' },
  { id: 'master_survivor', title: 'Master Survivor', description: 'Complete every survival milestone quest.', icon: 'crown' },
];
