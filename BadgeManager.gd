extends Node

signal badge_unlocked(badge_id: String)

var unlocked_badges: Array = []
var careful_levels_completed: Array = [] # Tracks module_ids (1, 2, 3) finished thoughtfully
const SAVE_PATH = "user://unlocked_badges.save"

const BADGES = {
	BEST_OF_THEM_ALL = "BadgeBestOfThemAll",
	UNTOUCHABLE = "BadgeUntouchable",
	STRATEGIST = "BadgeStrategist"
}

const BADGE_LIST := [
	{
		"id": "BadgeBestOfThemAll",
		"title": "Best of Them All",
		"desc": "Finish a stage perfectly without guessing and without losing a heart.",
		"icon": "res://UI Assets/Badges/badge_best_of_them_all.png"
	},
	{
		"id": "BadgeUntouchable",
		"title": "The Untouchable",
		"desc": "Finish any stage without losing a single heart.",
		"icon": "res://UI Assets/Badges/badge_untouchable.png"
	},
	{
		"id": "BadgeStrategist",
		"title": "The Strategist",
		"desc": "Finish all 3 levels while taking your time to read carefully.",
		"icon": "res://UI Assets/Badges/badge_strategist.png"
	}
]


func _ready() -> void:
	load_badges()


func unlock_badge(badge_id: String) -> void:
	if badge_id not in unlocked_badges:
		unlocked_badges.append(badge_id)
		save_badges()
		badge_unlocked.emit(badge_id)
		print("Achievement Unlocked: " + badge_id)


func record_careful_level(module_id: int) -> void:
	if module_id not in careful_levels_completed:
		careful_levels_completed.append(module_id)
		save_badges()
	# Unlock The Strategist once all 3 levels have been completed thoughtfully
	if 1 in careful_levels_completed and 2 in careful_levels_completed and 3 in careful_levels_completed:
		unlock_badge(BADGES.STRATEGIST)


func has_badge(badge_id: String) -> bool:
	return badge_id in unlocked_badges


func save_badges() -> void:
	var file = FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if file:
		file.store_var({
			"unlocked_badges": unlocked_badges,
			"careful_levels_completed": careful_levels_completed
		})


func load_badges() -> void:
	if FileAccess.file_exists(SAVE_PATH):
		var file = FileAccess.open(SAVE_PATH, FileAccess.READ)
		if file:
			var saved = file.get_var()
			if typeof(saved) == TYPE_DICTIONARY:
				unlocked_badges = saved.get("unlocked_badges", [])
				careful_levels_completed = saved.get("careful_levels_completed", [])
			elif typeof(saved) == TYPE_ARRAY:
				unlocked_badges = saved
