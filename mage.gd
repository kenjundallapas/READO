extends CharacterBody2D

signal encounter_started

const SPEED = 100.0
var is_walking = true
var enemy_list = ["Bat", "Fly", "MR"]
var current_enemy_name = ""

# Maps each story chunk's "enemy" tag to its custom transparent sprite
const CUSTOM_MOBS := {
	"PlantMonster": {"path": "res://Enemy/mobs/plant_monster.png", "height": 125.0},
	"IceSlime":     {"path": "res://Enemy/mobs/ice_slime.png",     "height": 110.0},
	"FogGhost":     {"path": "res://Enemy/mobs/fog_ghost.png",     "height": 130.0},
	"RockGolem":    {"path": "res://Enemy/mobs/rock_golem.png",    "height": 135.0},
	"IronDoor":     {"path": "res://Enemy/mobs/iron_door.png",     "height": 150.0},
	"FireMinion":   {"path": "res://Enemy/mobs/fire_minion.png",   "height": 130.0},
	"WoodenGolem":  {"path": "res://Enemy/mobs/wooden_golem.png",  "height": 140.0},
	"IronKnight":   {"path": "res://Enemy/mobs/iron_knight.png",   "height": 160.0},
}

var _using_custom_mob := false
var _current_custom_enemy_id := ""
var _custom_mob: Sprite2D = null
var _custom_base_pos := Vector2.ZERO
var _custom_base_scale := Vector2.ONE
var _anomaly_base_pos := Vector2.ZERO
var _anomaly_base_scale := Vector2.ONE
var _mob_idle_tween: Tween = null

# Boss multi-heart state
var _boss_hearts_label: Label = null
var _pending_enemy_hearts: int = 0
var _pending_enemy_max_hearts: int = 1


func _ready():
	$Anomaly.hide()
	$AnimatedSprite2D.play("walk")

	_anomaly_base_pos = $Anomaly.position
	_anomaly_base_scale = $Anomaly.scale

	# Create a lightweight Sprite2D right at $Anomaly's spot for story-matched mobs
	_custom_mob = Sprite2D.new()
	_custom_mob.name = "CustomMobSprite"
	_custom_mob.position = $Anomaly.position
	_custom_mob.visible = false
	add_child(_custom_mob)
	_custom_base_pos = $Anomaly.position

	# Floating boss heart indicator above multi-heart mobs
	_boss_hearts_label = Label.new()
	_boss_hearts_label.name = "BossHeartsLabel"
	_boss_hearts_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_boss_hearts_label.add_theme_font_size_override("font_size", 28)
	_boss_hearts_label.add_theme_color_override("font_color", Color("#ff4d6d"))
	_boss_hearts_label.add_theme_color_override("font_outline_color", Color("#140b18"))
	_boss_hearts_label.add_theme_constant_override("outline_size", 6)
	_boss_hearts_label.size = Vector2(180, 38)
	_boss_hearts_label.position = _custom_base_pos + Vector2(-90, -120)
	_boss_hearts_label.visible = false
	add_child(_boss_hearts_label)


func _physics_process(_delta):
	if is_walking:
		velocity.x = SPEED
	else:
		velocity.x = 0
	move_and_slide()


func _update_boss_hearts_display(current: int, maximum: int) -> void:
	if _boss_hearts_label == null:
		return
	if maximum <= 1 or current <= 0:
		_boss_hearts_label.hide()
		return
	var hearts_str := ""
	for i in range(maximum):
		hearts_str += "♥ " if i < current else "♡ "
	_boss_hearts_label.text = hearts_str.strip_edges()
	var y_offset := -128.0 if (_using_custom_mob or current_enemy_name == "Bat") else -95.0
	_boss_hearts_label.position = _custom_base_pos + Vector2(-90, y_offset)
	_boss_hearts_label.show()


func set_pending_hit_result(remaining_hearts: int, max_hearts: int) -> void:
	_pending_enemy_hearts = remaining_hearts
	_pending_enemy_max_hearts = max_hearts


# Called by Continue Reading button; accepts optional enemy_id & max_hearts from questions.json
func force_encounter(enemy_id: String = "", max_hearts: int = 1):
	if not is_walking:
		return
	is_walking = false
	$AnimatedSprite2D.play("idle")
	_stop_idle_tween()
	_pending_enemy_hearts = max(0, max_hearts - 1)
	_pending_enemy_max_hearts = max_hearts

	# Reset Anomaly transform before spawning any new enemy
	$Anomaly.scale = _anomaly_base_scale
	$Anomaly.position = _anomaly_base_pos
	$Anomaly.modulate = Color.WHITE

	if CUSTOM_MOBS.has(enemy_id):
		var info: Dictionary = CUSTOM_MOBS[enemy_id]
		var tex: Texture2D = load(info["path"])
		if tex:
			_using_custom_mob = true
			_current_custom_enemy_id = enemy_id
			$Anomaly.hide()
			_custom_mob.texture = tex
			var h := tex.get_size().y
			var s := (float(info["height"]) / h) if h > 0.0 else 1.0
			_custom_base_scale = Vector2(s, s)
			_custom_mob.scale = _custom_base_scale
			_custom_mob.position = _custom_base_pos
			_custom_mob.rotation = 0.0
			_custom_mob.modulate = Color.WHITE
			_custom_mob.show()
			_update_boss_hearts_display(max_hearts, max_hearts)
			_start_idle_tween()
			encounter_started.emit()
			return

	# Fallback / animated sprite-sheet enemies (e.g., Level 2 Boss Giant "Bat")
	_using_custom_mob = false
	_current_custom_enemy_id = ""
	_custom_mob.hide()
	if enemy_id != "" and enemy_id in enemy_list:
		current_enemy_name = enemy_id
	else:
		current_enemy_name = enemy_list.pick_random()

	# Make the Level 2 Giant Bat noticeably larger and looming overhead!
	if current_enemy_name == "Bat":
		$Anomaly.scale = _anomaly_base_scale * 1.85
		$Anomaly.position = _anomaly_base_pos + Vector2(0, -18)

	$Anomaly.play(current_enemy_name + "Idle")
	$Anomaly.show()
	_update_boss_hearts_display(max_hearts, max_hearts)
	encounter_started.emit()


func _start_idle_tween() -> void:
	_stop_idle_tween()
	_mob_idle_tween = create_tween().set_loops()
	_mob_idle_tween.tween_property(_custom_mob, "position:y", _custom_base_pos.y - 6.0, 0.7).set_trans(Tween.TRANS_SINE)
	_mob_idle_tween.tween_property(_custom_mob, "position:y", _custom_base_pos.y, 0.7).set_trans(Tween.TRANS_SINE)


func _stop_idle_tween() -> void:
	if _mob_idle_tween:
		_mob_idle_tween.kill()
		_mob_idle_tween = null


func _spawn_pixel_burst(origin: Vector2, count: int, colors: Array, mode: String) -> void:
	for i in range(count):
		var p := Polygon2D.new()
		var sz := randf_range(4.5, 9.5)
		match mode:
			"rain":
				p.polygon = PackedVector2Array([Vector2(-2, -sz), Vector2(2, -sz), Vector2(2, sz), Vector2(-2, sz)])
			"crumble":
				p.polygon = PackedVector2Array([Vector2(-sz, -sz), Vector2(sz, -sz), Vector2(sz, sz), Vector2(-sz, sz)])
			_:
				p.polygon = PackedVector2Array([Vector2(0, -sz), Vector2(sz, 0), Vector2(0, sz), Vector2(-sz, 0)])
		p.color = colors[i % colors.size()]
		p.position = origin + Vector2(randf_range(-34.0, 34.0), randf_range(-42.0, 26.0))
		add_child(p)

		var dur := randf_range(0.45, 0.80)
		var dest := p.position
		var rot_end := randf_range(-2.2, 2.2)
		match mode:
			"crumble":
				dest = p.position + Vector2(randf_range(-42.0, 42.0), randf_range(55.0, 105.0))
			"ash":
				dest = p.position + Vector2(randf_range(28.0, 95.0), randf_range(-75.0, -15.0))
			"burn":
				dest = p.position + Vector2(randf_range(-26.0, 26.0), randf_range(-95.0, -40.0))
			"steam":
				dest = p.position + Vector2(randf_range(-30.0, 30.0), randf_range(-85.0, -35.0))
			"rain":
				dest = p.position + Vector2(randf_range(-6.0, 6.0), randf_range(75.0, 125.0))
				rot_end = 0.0
			"wilt":
				dest = p.position + Vector2(randf_range(-35.0, 35.0), randf_range(35.0, 75.0))
			_:
				var angle := (TAU / float(count)) * i + randf_range(-0.3, 0.3)
				dest = p.position + Vector2(cos(angle), sin(angle)) * randf_range(40.0, 88.0)

		var tw := create_tween()
		var trans_type := Tween.TRANS_QUAD
		var ease_type := Tween.EASE_IN if (mode == "crumble" or mode == "rain") else Tween.EASE_OUT
		tw.tween_property(p, "position", dest, dur).set_trans(trans_type).set_ease(ease_type)
		tw.parallel().tween_property(p, "rotation", rot_end, dur)
		tw.parallel().tween_property(p, "scale", Vector2(0.2, 0.2), dur)
		tw.parallel().tween_property(p, "modulate:a", 0.0, dur)
		tw.finished.connect(p.queue_free)


func _finish_custom_defeat() -> void:
	_custom_mob.hide()
	_custom_mob.modulate = Color.WHITE
	_custom_mob.scale = _custom_base_scale
	_custom_mob.position = _custom_base_pos
	_custom_mob.rotation = 0.0
	$AnimatedSprite2D.play("walk")
	is_walking = true


func _play_custom_defeat_animation(enemy_id: String) -> void:
	_stop_idle_tween()
	var tw := create_tween()

	match enemy_id:
		"RockGolem":
			# CRUMBLE: violent stone shake + falling boulder chunks + collapse downward
			_spawn_pixel_burst(_custom_mob.position, 18, [Color("#94a3b8"), Color("#64748b"), Color("#475569"), Color("#cbd5e1")], "crumble")
			tw.tween_property(_custom_mob, "modulate", Color(1.6, 1.6, 1.6, 1.0), 0.08)
			tw.tween_property(_custom_mob, "position:x", _custom_base_pos.x + 12.0, 0.06)
			tw.tween_property(_custom_mob, "position:x", _custom_base_pos.x - 12.0, 0.06)
			tw.tween_property(_custom_mob, "position:x", _custom_base_pos.x + 8.0, 0.06)
			tw.tween_property(_custom_mob, "position:y", _custom_base_pos.y + 52.0, 0.42).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
			tw.parallel().tween_property(_custom_mob, "scale", Vector2(_custom_base_scale.x * 1.25, _custom_base_scale.y * 0.20), 0.42)
			tw.parallel().tween_property(_custom_mob, "modulate", Color(0.55, 0.55, 0.60, 0.0), 0.42)

		"WoodenGolem":
			# BURN & CRUMBLE TO ASH: wood catches orange fire, breaks apart with embers & grey ash
			_spawn_pixel_burst(_custom_mob.position, 12, [Color("#f97316"), Color("#facc15"), Color("#ef4444")], "burn")
			_spawn_pixel_burst(_custom_mob.position, 14, [Color("#9ca3af"), Color("#6b7280"), Color("#78350f")], "crumble")
			tw.tween_property(_custom_mob, "modulate", Color(2.2, 1.1, 0.4, 1.0), 0.14)
			tw.tween_property(_custom_mob, "position:x", _custom_base_pos.x + 10.0, 0.06)
			tw.tween_property(_custom_mob, "position:x", _custom_base_pos.x - 10.0, 0.06)
			tw.tween_property(_custom_mob, "position:y", _custom_base_pos.y + 46.0, 0.44).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
			tw.parallel().tween_property(_custom_mob, "scale", Vector2(_custom_base_scale.x * 1.15, _custom_base_scale.y * 0.18), 0.44)
			tw.parallel().tween_property(_custom_mob, "modulate", Color(0.35, 0.35, 0.38, 0.0), 0.44)

		"IceSlime":
			# MELT INTO PUDDLE: squashes wide & flat into a shimmering icy puddle + droplets & steam
			_spawn_pixel_burst(_custom_mob.position, 14, [Color("#7dd3fc"), Color("#bae6fd"), Color("#38bdf8")], "rain")
			_spawn_pixel_burst(_custom_mob.position, 8, [Color("#e0f2fe"), Color("#ffffff")], "steam")
			tw.tween_property(_custom_mob, "modulate", Color(1.4, 2.0, 2.4, 1.0), 0.10)
			tw.tween_property(_custom_mob, "scale", Vector2(_custom_base_scale.x * 1.65, _custom_base_scale.y * 0.14), 0.50).set_trans(Tween.TRANS_SINE)
			tw.parallel().tween_property(_custom_mob, "position:y", _custom_base_pos.y + 48.0, 0.50).set_trans(Tween.TRANS_SINE)
			tw.parallel().tween_property(_custom_mob, "modulate", Color(0.45, 0.85, 1.0, 0.0), 0.52)

		"FireMinion":
			# LAVA MELT & STEAM: flashes steam-white, melts flat into cooling magma while billowing steam
			_spawn_pixel_burst(_custom_mob.position, 16, [Color("#f8fafc"), Color("#cbd5e1"), Color("#e2e8f0")], "steam")
			_spawn_pixel_burst(_custom_mob.position, 10, [Color("#fb923c"), Color("#ef4444"), Color("#facc15")], "crumble")
			tw.tween_property(_custom_mob, "modulate", Color(2.4, 1.8, 1.2, 1.0), 0.12)
			tw.tween_property(_custom_mob, "scale", Vector2(_custom_base_scale.x * 1.60, _custom_base_scale.y * 0.15), 0.52).set_trans(Tween.TRANS_SINE)
			tw.parallel().tween_property(_custom_mob, "position:y", _custom_base_pos.y + 48.0, 0.52).set_trans(Tween.TRANS_SINE)
			tw.parallel().tween_property(_custom_mob, "modulate", Color(0.35, 0.12, 0.10, 0.0), 0.54)

		"IronKnight":
			# RUST & TURN TO ASH: flashes rusty orange (oxidation), turns grey, blows away as swirling ash
			_spawn_pixel_burst(_custom_mob.position, 24, [Color("#94a3b8"), Color("#64748b"), Color("#475569"), Color("#ea580c")], "ash")
			tw.tween_property(_custom_mob, "modulate", Color(2.1, 0.95, 0.35, 1.0), 0.16)
			tw.tween_property(_custom_mob, "position:x", _custom_base_pos.x + 10.0, 0.06)
			tw.tween_property(_custom_mob, "position:x", _custom_base_pos.x - 10.0, 0.06)
			tw.tween_property(_custom_mob, "modulate", Color(0.50, 0.52, 0.58, 0.9), 0.18)
			tw.tween_property(_custom_mob, "position", _custom_base_pos + Vector2(36.0, -24.0), 0.46).set_trans(Tween.TRANS_SINE)
			tw.parallel().tween_property(_custom_mob, "scale", Vector2(_custom_base_scale.x * 0.55, _custom_base_scale.y * 0.35), 0.46)
			tw.parallel().tween_property(_custom_mob, "modulate", Color(0.35, 0.37, 0.42, 0.0), 0.46)

		"FogGhost":
			# CONDENSE INTO RAIN: chills frost-blue and dissolves into falling raindrops
			_spawn_pixel_burst(_custom_mob.position, 20, [Color("#93c5fd"), Color("#60a5fa"), Color("#dbeafe")], "rain")
			tw.tween_property(_custom_mob, "modulate", Color(0.75, 1.3, 2.2, 1.0), 0.14)
			tw.tween_property(_custom_mob, "scale", _custom_base_scale * 1.20, 0.16)
			tw.tween_property(_custom_mob, "position:y", _custom_base_pos.y + 30.0, 0.42)
			tw.parallel().tween_property(_custom_mob, "modulate", Color(0.5, 0.75, 1.0, 0.0), 0.42)

		"PlantMonster":
			# WILT & DRY UP: turns dry brown, droops sideways, sheds dried leaf pixels
			_spawn_pixel_burst(_custom_mob.position, 14, [Color("#854d0e"), Color("#65a30d"), Color("#a16207")], "wilt")
			tw.tween_property(_custom_mob, "modulate", Color(0.9, 0.7, 0.4, 1.0), 0.16)
			tw.tween_property(_custom_mob, "rotation_degrees", 28.0, 0.44).set_trans(Tween.TRANS_SINE)
			tw.parallel().tween_property(_custom_mob, "position:y", _custom_base_pos.y + 34.0, 0.44)
			tw.parallel().tween_property(_custom_mob, "scale", Vector2(_custom_base_scale.x * 0.85, _custom_base_scale.y * 0.35), 0.44)
			tw.parallel().tween_property(_custom_mob, "modulate:a", 0.0, 0.44)

		"IronDoor":
			# UNSEAL & OPEN: emerald gem glow + rumble + fades/slides cleanly open
			_spawn_pixel_burst(_custom_mob.position, 14, [Color("#4ade80"), Color("#86efac"), Color("#fde047")], "steam")
			tw.tween_property(_custom_mob, "modulate", Color(0.7, 1.8, 1.1, 1.0), 0.15)
			tw.tween_property(_custom_mob, "position:x", _custom_base_pos.x + 6.0, 0.06)
			tw.tween_property(_custom_mob, "position:x", _custom_base_pos.x - 6.0, 0.06)
			tw.tween_property(_custom_mob, "scale", Vector2(_custom_base_scale.x * 0.15, _custom_base_scale.y * 1.05), 0.42)
			tw.parallel().tween_property(_custom_mob, "modulate:a", 0.0, 0.42)

		_:
			# Fallback dissolve
			_spawn_pixel_burst(_custom_mob.position, 12, [Color("#fde047"), Color("#fb923c")], "spark")
			tw.tween_property(_custom_mob, "modulate:a", 0.0, 0.40)

	tw.finished.connect(_finish_custom_defeat)


func _on_main_screen_correct_answer_selected():
	$AnimatedSprite2D.play("attack")


func _on_animated_sprite_2d_animation_finished():
	if $AnimatedSprite2D.animation == "attack":
		$SpellParticle.position = $SpellSpawnPoint.position
		$SpellParticle.show()
		$SpellParticle.play("default")

		var tween = create_tween()
		var target_pos = $Anomaly.position + Vector2(0, -30)
		tween.tween_property($SpellParticle, "position", target_pos, 0.5)
		tween.finished.connect(_on_spell_hit)
	elif $AnimatedSprite2D.animation == "hurt":
		$AnimatedSprite2D.play("idle")


func _on_spell_hit():
	$SpellParticle.hide()
	$SpellParticle.stop()

	var is_defeat := (_pending_enemy_hearts <= 0)
	_update_boss_hearts_display(_pending_enemy_hearts, _pending_enemy_max_hearts)

	# --- BOSS DAMAGED BUT STILL ALIVE (multi-heart boss!) ---
	if not is_defeat:
		$AnimatedSprite2D.play("idle")
		var target_node: Node2D = _custom_mob if _using_custom_mob else $Anomaly
		var base_x: float = _custom_base_pos.x if _using_custom_mob else $Anomaly.position.x
		_spawn_pixel_burst(target_node.position, 7, [Color("#fde047"), Color("#fb923c")], "spark")
		if _using_custom_mob:
			_stop_idle_tween()
		var hit_tw := create_tween()
		hit_tw.tween_property(target_node, "modulate", Color(2.4, 0.7, 0.7, 1.0), 0.08)
		hit_tw.parallel().tween_property(target_node, "position:x", base_x + 22.0, 0.08)
		hit_tw.tween_property(target_node, "position:x", base_x - 14.0, 0.08)
		hit_tw.tween_property(target_node, "position:x", base_x + 8.0, 0.07)
		hit_tw.tween_property(target_node, "position:x", base_x, 0.07)
		hit_tw.parallel().tween_property(target_node, "modulate", Color.WHITE, 0.14)
		if _using_custom_mob:
			hit_tw.finished.connect(_start_idle_tween)
		return

	# --- ENEMY DEFEATED! ---
	if _using_custom_mob:
		_play_custom_defeat_animation(_current_custom_enemy_id)
		return

	# Level 2 Giant Bat: BURN UP in rising flames & dark smoke!
	_spawn_pixel_burst($Anomaly.position, 18, [Color("#f97316"), Color("#facc15"), Color("#ef4444"), Color("#374151")], "burn")
	var burn_tw := create_tween()
	burn_tw.tween_property($Anomaly, "modulate", Color(2.4, 0.9, 0.25, 1.0), 0.16)
	burn_tw.tween_property($Anomaly, "modulate", Color(0.25, 0.18, 0.18, 1.0), 0.35)
	$Anomaly.play(current_enemy_name + "Death")


func _on_anomaly_animation_finished():
	if $Anomaly.animation == current_enemy_name + "Death":
		$Anomaly.hide()
		$Anomaly.scale = _anomaly_base_scale
		$Anomaly.position = _anomaly_base_pos
		$Anomaly.modulate = Color.WHITE
		$AnimatedSprite2D.play("walk")
		is_walking = true
	elif $Anomaly.animation == current_enemy_name + "Attack":
		$Anomaly.play(current_enemy_name + "Idle")


func _on_main_screen_wrong_answer_selected():
	if _using_custom_mob:
		_stop_idle_tween()
		var atk_tw := create_tween()
		atk_tw.tween_property(_custom_mob, "position:x", _custom_base_pos.x - 45.0, 0.18).set_trans(Tween.TRANS_BACK)
		atk_tw.tween_property(_custom_mob, "position:x", _custom_base_pos.x, 0.22)
		atk_tw.finished.connect(_start_idle_tween)
	else:
		$Anomaly.play(current_enemy_name + "Attack")

	await get_tree().create_timer(0.4).timeout
	$AnimatedSprite2D.play("hurt")
	$AnimatedSprite2D.modulate = Color(1, 0, 0)

	var color_tween = create_tween()
	color_tween.tween_property($AnimatedSprite2D, "modulate", Color(1, 1, 1), 0.3)


func reset_to_walking():
	_stop_idle_tween()
	if _boss_hearts_label:
		_boss_hearts_label.hide()
	$Anomaly.hide()
	$Anomaly.scale = _anomaly_base_scale
	$Anomaly.position = _anomaly_base_pos
	$Anomaly.modulate = Color.WHITE
	if _custom_mob:
		_custom_mob.hide()
		_custom_mob.rotation = 0.0
		_custom_mob.position = _custom_base_pos
		_custom_mob.scale = _custom_base_scale
		_custom_mob.modulate = Color.WHITE
	$AnimatedSprite2D.play("walk")
	is_walking = true
