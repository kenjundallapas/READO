extends Control

@onready var grid: GridContainer = $GridContainer


func _ready() -> void:
	UIThemeHelper.apply_archive_theme(self)
	_build_badge_cards()


func _build_badge_cards() -> void:
	# Hide legacy placeholder TextureRect nodes from the scene without modifying the .tscn
	for child in grid.get_children():
		child.hide()

	grid.columns = 1
	grid.offset_left = 36
	grid.offset_right = 684
	grid.offset_top = 250
	grid.offset_bottom = 1140
	grid.add_theme_constant_override("v_separation", 22)

	for info in BadgeManager.BADGE_LIST:
		var unlocked := BadgeManager.has_badge(info["id"])
		var card := _create_badge_card(info, unlocked)
		grid.add_child(card)


func _create_badge_card(info: Dictionary, unlocked: bool) -> PanelContainer:
	var panel := PanelContainer.new()
	panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL

	var sb := StyleBoxFlat.new()
	sb.bg_color = Color("#f6eedc") if unlocked else Color("#242030")
	sb.border_color = Color("#d9a538") if unlocked else Color("#524a68")
	sb.set_border_width_all(3)
	sb.set_corner_radius_all(16)
	sb.set_content_margin_all(18)
	panel.add_theme_stylebox_override("panel", sb)

	var hbox := HBoxContainer.new()
	hbox.add_theme_constant_override("separation", 20)
	panel.add_child(hbox)

	var icon_rect := TextureRect.new()
	icon_rect.custom_minimum_size = Vector2(104, 104)
	icon_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icon_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	var tex: Texture2D = load(info["icon"])
	if tex:
		icon_rect.texture = tex
	icon_rect.modulate = Color(1, 1, 1, 1) if unlocked else Color(0.18, 0.18, 0.22, 0.9)
	hbox.add_child(icon_rect)

	var vbox := VBoxContainer.new()
	vbox.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	vbox.alignment = BoxContainer.ALIGNMENT_CENTER
	vbox.add_theme_constant_override("separation", 6)
	hbox.add_child(vbox)

	var title_row := HBoxContainer.new()
	title_row.add_theme_constant_override("separation", 10)
	vbox.add_child(title_row)

	var title_lbl := Label.new()
	title_lbl.text = info["title"]
	title_lbl.add_theme_font_size_override("font_size", 28)
	title_lbl.add_theme_color_override("font_color", Color("#221a13") if unlocked else Color("#cbd5e1"))
	title_row.add_child(title_lbl)

	var status_lbl := Label.new()
	status_lbl.text = "UNLOCKED" if unlocked else "LOCKED"
	status_lbl.add_theme_font_size_override("font_size", 18)
	status_lbl.add_theme_color_override("font_color", Color("#16a34a") if unlocked else Color("#94a3b8"))
	title_row.add_child(status_lbl)

	var desc_lbl := Label.new()
	desc_lbl.text = info["desc"]
	desc_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	desc_lbl.add_theme_font_size_override("font_size", 20)
	desc_lbl.add_theme_color_override("font_color", Color("#4a3b2c") if unlocked else Color("#94a3b8"))
	vbox.add_child(desc_lbl)

	return panel


func _on_back_button_pressed() -> void:
	get_tree().change_scene_to_file("res://main_menu.tscn")
