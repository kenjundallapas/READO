extends Control

func _ready() -> void:
	# Apply clean high-contrast Storybook RPG styling to Main Menu buttons
	UIThemeHelper.apply_main_menu_theme(self)
	# First launch: ask the learner for their name and class code (for the Teacher Dashboard)
	if not ReadoSync.has_profile():
		ReadoSync.open_profile_setup(self)
	# The Settings button lets the learner change their name or class code later
	var settings_btn := get_node_or_null("VBoxContainer/SettingsButton") as Button
	if settings_btn and not settings_btn.pressed.is_connected(_on_settings_button_pressed):
		settings_btn.pressed.connect(_on_settings_button_pressed)

func _on_play_button_pressed():
	get_tree().change_scene_to_file("res://level_select_screen.tscn")

func _on_archive_button_pressed():
	get_tree().change_scene_to_file("res://archive_screen.tscn")

func _on_settings_button_pressed() -> void:
	ReadoSync.open_profile_setup(self)

func _on_quit_button_pressed():
	get_tree().quit()
