extends RefCounted
class_name UIThemeHelper
## Clean, non-destructive Cozy Pixel-RPG Storybook UI styling.
## Keeps all .tscn scenes untouched so nothing in the editor breaks.

const FONT_REGULAR_PATH := "res://fonts/Lexend-Regular.ttf"
const FONT_BOLD_PATH := "res://fonts/Lexend-Bold.ttf"

const LEVEL_THEMES := {
	1: {"name": "Whispering Woods", "accent": Color("#34a867"), "dark": Color("#14261c")},
	2: {"name": "Crystal Caves", "accent": Color("#7c6cf0"), "dark": Color("#1b1630")},
	3: {"name": "Volcano Heart", "accent": Color("#d9483b"), "dark": Color("#2a1212")},
}

const GOOD_PHRASES := [
	"Great reading! Spell cast!",
	"Awesome job, Mage!",
	"Spot on! You understood the story!",
	"Brilliant answer! Keep going!"
]

const TRY_PHRASES := [
	"Nice try! Let's check the clue.",
	"Almost! Take a breath and review.",
	"You've got this! Look closely at the story."
]


static func get_font_regular() -> Font:
	return load(FONT_REGULAR_PATH) as Font


static func get_font_bold() -> Font:
	return load(FONT_BOLD_PATH) as Font


static func apply_label_font(lbl: Label, bold: bool = false, font_size: int = -1) -> void:
	if lbl == null:
		return
	var f := get_font_bold() if bold else get_font_regular()
	if f:
		lbl.add_theme_font_override("font", f)
	if font_size > 0:
		lbl.add_theme_font_size_override("font_size", font_size)


static func apply_richtext_font(rtl: RichTextLabel, font_size: int = -1, bold_default: bool = false) -> void:
	if rtl == null:
		return
	var f_reg := get_font_regular()
	var f_bold := get_font_bold()
	if f_reg:
		rtl.add_theme_font_override("normal_font", f_bold if bold_default else f_reg)
	if f_bold:
		rtl.add_theme_font_override("bold_font", f_bold)
	if font_size > 0:
		rtl.add_theme_font_size_override("normal_font_size", font_size)
		rtl.add_theme_font_size_override("bold_font_size", font_size)


static func _make_box(bg: Color, border: Color, border_w: int = 3, radius: int = 10, pad_x: int = 16, pad_y: int = 10) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(border_w)
	sb.set_corner_radius_all(radius)
	sb.content_margin_left = pad_x
	sb.content_margin_right = pad_x
	sb.content_margin_top = pad_y
	sb.content_margin_bottom = pad_y
	return sb


static func _style_button(btn: Button, bg: Color, hover_bg: Color, press_bg: Color, border: Color, text_col: Color, font_size: int = 26) -> void:
	if btn == null:
		return
	var f_bold := get_font_bold()
	if f_bold:
		btn.add_theme_font_override("font", f_bold)
	btn.add_theme_stylebox_override("normal", _make_box(bg, border, 3, 10, 18, 12))
	btn.add_theme_stylebox_override("hover", _make_box(hover_bg, border.lightened(0.2), 3, 10, 18, 12))
	btn.add_theme_stylebox_override("pressed", _make_box(press_bg, border, 3, 10, 18, 12))
	btn.add_theme_stylebox_override("focus", _make_box(hover_bg, border.lightened(0.25), 3, 10, 18, 12))
	btn.add_theme_color_override("font_color", text_col)
	btn.add_theme_color_override("font_hover_color", Color.WHITE)
	btn.add_theme_color_override("font_pressed_color", Color("#f5d78e"))
	btn.add_theme_font_size_override("font_size", font_size)


static func apply_background(screen: Control, texture_path: String) -> void:
	var bg := screen.get_node_or_null("TextureRect") as TextureRect
	if bg == null:
		return
	var tex := load(texture_path) as Texture2D
	if tex:
		bg.texture = tex
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	bg.offset_left = 0
	bg.offset_top = 0
	bg.offset_right = 0
	bg.offset_bottom = 0
	bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED


static func apply_main_menu_theme(menu: Control) -> void:
	apply_background(menu, "res://Backgrounds/menus/bg_main_menu.png")
	# Replace Selvina on the animated ReaDo title with crisp, legible Lexend Bold
	for title_name in ["TitleBack", "TitleMiddle", "TitleFront"]:
		var title_rtl := menu.get_node_or_null(title_name) as RichTextLabel
		if title_rtl:
			apply_richtext_font(title_rtl, 175, true)
	var vbox := menu.get_node_or_null("VBoxContainer")
	if vbox == null:
		return
	var labels := {
		"PlayButton": "Start Journey",
		"ArchiveButton": "Badge Archive",
		"SettingsButton": "Class & Profile",
		"QuitButton": "Quit"
	}
	for btn_name in labels.keys():
		var btn := vbox.get_node_or_null(btn_name) as Button
		if btn:
			btn.text = labels[btn_name]
			var is_primary: bool = (btn_name == "PlayButton")
			var bg := Color("#2a1f45") if is_primary else Color("#1c1a2b")
			var hover := Color("#3b2d61") if is_primary else Color("#2b2842")
			var press := Color("#1a132c") if is_primary else Color("#12111d")
			var border := Color("#e2b857") if is_primary else Color("#7a6c9d")
			_style_button(btn, bg, hover, press, border, Color("#fdf6e3"), 34 if is_primary else 30)


static func apply_archive_theme(screen: Control) -> void:
	apply_background(screen, "res://Backgrounds/menus/bg_badge_archive.png")
	var banner := screen.get_node_or_null("Label") as Label
	if banner:
		apply_label_font(banner, true, 42)
	var back_btn := screen.get_node_or_null("BackButton") as Button
	if back_btn:
		back_btn.text = "Back"
		_style_button(back_btn, Color("#1f1a30"), Color("#30284a"), Color("#141120"), Color("#d9a538"), Color("#fdf6e3"), 30)


static func apply_level_select_theme(screen: Control) -> void:
	apply_background(screen, "res://Backgrounds/menus/bg_level_select.png")
	var banner := screen.get_node_or_null("Label") as Label
	if banner:
		apply_label_font(banner, true, 42)
	var map_area := screen.get_node_or_null("Map Area")
	if map_area:
		for level_id in [1, 2, 3]:
			var btn := map_area.get_node_or_null("Level%dButton" % level_id) as Button
			if btn == null:
				continue
			var theme_info: Dictionary = LEVEL_THEMES[level_id]
			var accent: Color = theme_info["accent"]
			var dark: Color = theme_info["dark"]
			_style_button(btn, dark.lightened(0.08), dark.lightened(0.24), dark, accent, Color("#fdf6e3"), 36)
			var num_lbl := btn.get_node_or_null("Label") as Label
			if num_lbl:
				apply_label_font(num_lbl, true, 40)
				num_lbl.add_theme_color_override("font_color", Color("#fdf6e3"))
			# Add a crisp realm subtitle pill right below each level node
			var tag_name := "Level%dRealmTag" % level_id
			var tag := map_area.get_node_or_null(tag_name) as PanelContainer
			if tag == null:
				tag = PanelContainer.new()
				tag.name = tag_name
				tag.mouse_filter = Control.MOUSE_FILTER_IGNORE
				var center_x := (btn.offset_left + btn.offset_right) * 0.5
				tag.offset_left = center_x - 118.0
				tag.offset_right = center_x + 118.0
				tag.offset_top = btn.offset_bottom + 6.0
				tag.offset_bottom = btn.offset_bottom + 40.0
				var bg_col := dark
				bg_col.a = 0.90
				tag.add_theme_stylebox_override("panel", _make_box(bg_col, accent, 2, 10, 10, 3))
				var lbl := Label.new()
				lbl.text = theme_info["name"]
				lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
				lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
				apply_label_font(lbl, true, 21)
				lbl.add_theme_color_override("font_color", Color("#fdf6e3"))
				tag.add_child(lbl)
				map_area.add_child(tag)

	var back_btn := screen.get_node_or_null("BackButton") as Button
	if back_btn:
		back_btn.text = "Back"
		_style_button(back_btn, Color("#1f1a30"), Color("#30284a"), Color("#141120"), Color("#d9a538"), Color("#fdf6e3"), 30)


static func apply_gameplay_theme(screen: Control, module_id: int) -> void:
	var theme_info: Dictionary = LEVEL_THEMES.get(module_id, LEVEL_THEMES[1])
	var accent: Color = theme_info["accent"]
	var dark: Color = theme_info["dark"]

	# 1. Story & question readability: Lexend Regular + Bold, slightly larger & airy line spacing
	var story := screen.get_node_or_null("%RichTextLabel") as RichTextLabel
	if story:
		apply_richtext_font(story, 29, false)
		story.add_theme_color_override("default_color", Color("#221a13"))
		story.add_theme_constant_override("line_separation", 7)

	# 2. Subtle dark accent strip behind the NinePatchRect border for cohesion with dark backgrounds
	var panel := screen.get_node_or_null("VBoxContainer/NinePatchRect") as Control
	if panel:
		var border_bar := panel.get_node_or_null("LevelAccentStrip") as ColorRect
		if border_bar == null:
			border_bar = ColorRect.new()
			border_bar.name = "LevelAccentStrip"
			border_bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
			border_bar.set_anchors_preset(Control.PRESET_TOP_WIDE)
			border_bar.custom_minimum_size = Vector2(0, 6)
			border_bar.offset_bottom = 6
			panel.add_child(border_bar)
		border_bar.color = accent

	# 3. High-contrast RPG answer buttons with readable Lexend Bold
	var container := screen.get_node_or_null("%ButtonContainer")
	if container:
		for child in container.get_children():
			if child is Button:
				_style_button(child, dark.lightened(0.08), dark.lightened(0.2), dark, accent, Color("#fdf6e3"), 25)
				child.alignment = HORIZONTAL_ALIGNMENT_LEFT
				child.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART

	# 4. Continue & Try Again buttons
	var cont_btn := screen.get_node_or_null("%ContinueReadingButton") as Button
	if cont_btn:
		_style_button(cont_btn, accent.darkened(0.25), accent.darkened(0.1), accent.darkened(0.4), Color("#f3d179"), Color.WHITE, 28)

	var retry_btn := screen.get_node_or_null("%TryAgainButton") as Button
	if retry_btn:
		_style_button(retry_btn, Color("#8a4b14"), Color("#a85c19"), Color("#63340c"), Color("#f3d179"), Color.WHITE, 28)

	# 5. Pause menu, tutorial overlay, and glossary definition popup fonts
	var pause_lbl := screen.get_node_or_null("PauseOverlay/NinePatchRect/VBoxContainer/Label") as Label
	if pause_lbl:
		apply_label_font(pause_lbl, true, 42)
	var resume_btn := screen.get_node_or_null("%ResumeButton") as Button
	if resume_btn:
		var f_b := get_font_bold()
		if f_b:
			resume_btn.add_theme_font_override("font", f_b)
		resume_btn.add_theme_font_size_override("font_size", 36)
	var menu_btn := screen.get_node_or_null("%BackToMenuButton") as Button
	if menu_btn:
		var f_b := get_font_bold()
		if f_b:
			menu_btn.add_theme_font_override("font", f_b)
		menu_btn.add_theme_font_size_override("font_size", 36)

	var tut_rtl := screen.get_node_or_null("TutorialOverlay/RichTextLabel") as RichTextLabel
	if tut_rtl:
		apply_richtext_font(tut_rtl, 26, false)
		tut_rtl.add_theme_constant_override("line_separation", 5)

	var glossary := screen.get_node_or_null("GlossaryPopup") as AcceptDialog
	if glossary:
		var gl_lbl := glossary.get_label()
		if gl_lbl:
			apply_label_font(gl_lbl, false, 26)
			gl_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		var ok_btn := glossary.get_ok_button()
		if ok_btn:
			var f_b := get_font_bold()
			if f_b:
				ok_btn.add_theme_font_override("font", f_b)
			ok_btn.add_theme_font_size_override("font_size", 24)

	# 6. Top HUD pill showing Level Name + Progress (1 / 3)
	_ensure_top_hud(screen, theme_info)


static func _ensure_top_hud(screen: Control, theme_info: Dictionary) -> void:
	var hud := screen.get_node_or_null("TopLevelHUD") as PanelContainer
	if hud == null:
		hud = PanelContainer.new()
		hud.name = "TopLevelHUD"
		hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
		hud.set_anchors_preset(Control.PRESET_TOP_WIDE)
		hud.offset_left = 76
		hud.offset_right = -76
		hud.offset_top = 12
		hud.offset_bottom = 60

		var lbl := Label.new()
		lbl.name = "HUDLabel"
		lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		apply_label_font(lbl, true, 24)
		lbl.add_theme_color_override("font_color", Color("#fdf6e3"))
		hud.add_child(lbl)
		screen.add_child(hud)

	var accent: Color = theme_info["accent"]
	var dark: Color = theme_info["dark"]
	dark.a = 0.88
	hud.add_theme_stylebox_override("panel", _make_box(dark, accent, 2, 14, 14, 6))


static func update_progress_hud(screen: Control, module_id: int, chunk_index: int, total_chunks: int) -> void:
	var theme_info: Dictionary = LEVEL_THEMES.get(module_id, LEVEL_THEMES[1])
	var hud := screen.get_node_or_null("TopLevelHUD")
	if hud == null:
		return
	var lbl := hud.get_node_or_null("HUDLabel") as Label
	if lbl:
		var step := mini(chunk_index + 1, max(total_chunks, 1))
		lbl.text = "Level %d: %s  •  %d / %d" % [module_id, theme_info["name"], step, max(total_chunks, 1)]


static func show_encouragement(screen: Control, is_correct: bool) -> void:
	var banner := screen.get_node_or_null("FeedbackBanner") as PanelContainer
	if banner == null:
		banner = PanelContainer.new()
		banner.name = "FeedbackBanner"
		banner.mouse_filter = Control.MOUSE_FILTER_IGNORE
		banner.set_anchors_preset(Control.PRESET_TOP_WIDE)
		banner.offset_left = 72
		banner.offset_right = -72
		banner.offset_top = 68
		banner.offset_bottom = 118
		var lbl := Label.new()
		lbl.name = "FeedbackLabel"
		lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		apply_label_font(lbl, true, 25)
		lbl.add_theme_color_override("font_color", Color.WHITE)
		banner.add_child(lbl)
		screen.add_child(banner)

	var bg := Color("#1e6f43") if is_correct else Color("#9a4b16")
	var border := Color("#86efac") if is_correct else Color("#fcd34d")
	banner.add_theme_stylebox_override("panel", _make_box(bg, border, 2, 12, 14, 6))

	var lbl := banner.get_node_or_null("FeedbackLabel") as Label
	if lbl:
		lbl.text = GOOD_PHRASES.pick_random() if is_correct else TRY_PHRASES.pick_random()

	banner.modulate.a = 1.0
	banner.show()
	var tw := screen.create_tween()
	tw.tween_interval(1.3)
	tw.tween_property(banner, "modulate:a", 0.0, 0.4)
	tw.tween_callback(banner.hide)
