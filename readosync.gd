extends Node
## ReadoSync (Autoload)
## Sends the learner's progress from the ReaDo game to the READO Teacher Dashboard.
##
## OFFLINE-FIRST: every event is saved on the device first
## (user://reado_sync_queue.json) and uploaded automatically whenever
## the internet is available. Nothing is lost if there is no Wi-Fi.

signal class_checked(is_ok: bool, message: String)
signal sync_finished(success: bool, uploaded: int)

# ---------------------------------------------------------------------------
# PASTE YOUR SUPABASE DETAILS HERE (the same values the dashboard uses).
# Supabase -> Project Settings -> API
# ---------------------------------------------------------------------------
const SUPABASE_URL := "https://pegwwqavgawerzxhvrfl.supabase.co"
const SUPABASE_ANON_KEY := "sb_publishable_f-29zxPFtWU3xC0yd1Hv8w_izk-lA5V"

const PROFILE_PATH := "user://reado_profile.json"
const QUEUE_PATH := "user://reado_sync_queue.json"
const REJECTED_PATH := "user://reado_sync_rejected.json"
const BATCH_SIZE := 50
const AUTO_SYNC_SECONDS := 30.0
const MAX_QUEUE := 5000

# Every row sent to the database has exactly these columns.
const COLUMNS := ["client_id", "class_code", "student_id", "student_name", "avatar", "event",
	"module_id", "chunk_index", "question", "is_correct", "time_seconds", "profile",
	"hearts_remaining", "played_at"]
const INT_COLUMNS := ["module_id", "chunk_index", "hearts_remaining"]

var profile: Dictionary = {"student_id": "", "student_name": "", "class_code": "", "class_label": ""}
var known_students: Dictionary = {} # "CLASS_CODE::lowercase_name" -> student_id (keeps shared-device learners separate)
var queue: Array = []

var _sync_http: HTTPRequest
var _check_http: HTTPRequest
var _is_syncing := false
var _batch_count := 0
var _setup_layer: CanvasLayer = null


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS # keep syncing even while the game is paused
	_load_profile()
	_load_queue()

	_sync_http = HTTPRequest.new()
	_sync_http.timeout = 20.0
	add_child(_sync_http)
	_sync_http.request_completed.connect(_on_sync_completed)

	_check_http = HTTPRequest.new()
	_check_http.timeout = 10.0
	add_child(_check_http)
	_check_http.request_completed.connect(_on_check_completed)

	var timer := Timer.new()
	timer.wait_time = AUTO_SYNC_SECONDS
	timer.autostart = true
	timer.timeout.connect(try_sync)
	add_child(timer)

	try_sync()


# ===========================================================================
# PUBLIC FUNCTIONS (call these from the game)
# ===========================================================================

func is_configured() -> bool:
	return not SUPABASE_URL.contains("YOUR-PROJECT") and not SUPABASE_ANON_KEY.contains("YOUR-ANON")


func has_profile() -> bool:
	return str(profile["student_name"]) != "" and str(profile["class_code"]) != ""


func pending_count() -> int:
	return queue.size()


func set_profile(student_name: String, class_code: String, class_label: String = "") -> void:
	var clean_name := student_name.strip_edges()
	var code := class_code.strip_edges().to_upper()
	var key := code + "::" + clean_name.to_lower()
	var changed: bool = code != str(profile["class_code"]) or clean_name.to_lower() != str(profile["student_name"]).to_lower()
	if known_students.has(key) and str(known_students[key]) != "":
		profile["student_id"] = str(known_students[key])
	else:
		var new_id := _new_id()
		known_students[key] = new_id
		profile["student_id"] = new_id
	profile["student_name"] = clean_name
	profile["class_code"] = code
	profile["class_label"] = class_label
	_save_profile()
	if changed:
		_add_event({"event": "joined"}) # tells the teacher this learner joined
	else:
		try_sync()


func record_answer(module_id: int, chunk_index: int, question: String, is_correct: bool,
		time_seconds: float, learner_profile: String, hearts_remaining: int) -> void:
	_add_event({
		"event": "answer",
		"module_id": module_id,
		"chunk_index": chunk_index,
		"question": question.left(300),
		"is_correct": is_correct,
		"time_seconds": snappedf(time_seconds, 0.01),
		"profile": learner_profile,
		"hearts_remaining": hearts_remaining,
	})


func record_level_complete(module_id: int, hearts_remaining: int) -> void:
	_add_event({"event": "level_complete", "module_id": module_id, "hearts_remaining": hearts_remaining})


func record_level_failed(module_id: int) -> void:
	_add_event({"event": "level_failed", "module_id": module_id, "hearts_remaining": 0})


# Uploads waiting events. Safe to call any time; it does nothing when offline.
func try_sync() -> void:
	if _is_syncing or queue.is_empty() or not is_configured() or not has_profile():
		return
	var batch: Array = []
	var batch_code := ""
	for item in queue:
		if batch.size() >= BATCH_SIZE:
			break
		var src: Dictionary = item
		var row := {}
		for col in COLUMNS:
			row[col] = src.get(col, null)
		if row["class_code"] == null or str(row["class_code"]) == "":
			row["class_code"] = profile["class_code"]
		if row["student_name"] == null or str(row["student_name"]) == "":
			row["student_name"] = profile["student_name"]
		# Keep one class_code per batch so an old invalid code never blocks a valid class
		var row_code := str(row["class_code"])
		if batch_code == "":
			batch_code = row_code
		elif row_code != batch_code:
			break
		for col in INT_COLUMNS:
			if row[col] != null:
				row[col] = int(row[col]) # JSON files store numbers as decimals
		batch.append(row)

	_batch_count = batch.size()
	# Plain INSERT (no on_conflict) so anon never needs SELECT permission on attempts
	var url := SUPABASE_URL.rstrip("/") + "/rest/v1/attempts"
	var headers := _headers()
	headers.append("Prefer: return=minimal")
	var err := _sync_http.request(url, headers, HTTPClient.METHOD_POST, JSON.stringify(batch))
	if err == OK:
		_is_syncing = true


# Asks the database if a class code exists. Answers with the class_checked signal.
func check_class_code(code: String) -> void:
	var clean := code.strip_edges().to_upper()
	if not is_configured():
		_emit_check.call_deferred(true, "")
		return
	var url := SUPABASE_URL.rstrip("/") + "/rest/v1/rpc/get_class_name"
	var err := _check_http.request(url, _headers(), HTTPClient.METHOD_POST, JSON.stringify({"p_code": clean}))
	if err != OK:
		_emit_check.call_deferred(true, "") # could not check now; progress waits on the phone


# Shows the "Join your class" window (name + class code), built entirely in code.
func open_profile_setup(parent: Node, allow_later: bool = true) -> void:
	if _setup_layer != null and is_instance_valid(_setup_layer):
		return
	var layer := CanvasLayer.new()
	layer.layer = 100
	layer.process_mode = Node.PROCESS_MODE_ALWAYS
	_setup_layer = layer

	var dim := ColorRect.new()
	dim.color = Color(0, 0, 0, 0.75)
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	dim.mouse_filter = Control.MOUSE_FILTER_STOP
	layer.add_child(dim)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	layer.add_child(center)

	var panel := PanelContainer.new()
	panel.custom_minimum_size = Vector2(620, 0)
	var style := StyleBoxFlat.new()
	style.bg_color = Color("#f5e6c8")
	style.border_color = Color("#8b5a2b")
	style.set_border_width_all(4)
	style.set_corner_radius_all(24)
	style.set_content_margin_all(36)
	panel.add_theme_stylebox_override("panel", style)
	center.add_child(panel)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 16)
	panel.add_child(box)

	box.add_child(_make_label("Join your class", 44, true, true))
	box.add_child(_make_label("Ask your teacher for the class code.", 27, true))
	box.add_child(_make_label("Your first name or nickname", 30, false, true))
	var name_edit := _make_line_edit(str(profile["student_name"]), "e.g. Ana", 20)
	box.add_child(name_edit)
	box.add_child(_make_label("Class code", 30, false, true))
	var code_edit := _make_line_edit(str(profile["class_code"]), "e.g. RDO421", 10)
	box.add_child(code_edit)
	var status := _make_label("", 26)
	box.add_child(status)

	var save_btn := _make_button("Save and Play")
	save_btn.pressed.connect(func() -> void: _on_setup_save(name_edit, code_edit, status, save_btn))
	box.add_child(save_btn)
	if allow_later:
		var later_btn := _make_button("Later")
		later_btn.pressed.connect(func() -> void: _close_setup())
		box.add_child(later_btn)

	parent.add_child(layer)


# ===========================================================================
# INTERNAL
# ===========================================================================

func _add_event(data: Dictionary) -> void:
	if str(profile["student_id"]) == "":
		profile["student_id"] = _new_id()
		_save_profile()
	data["client_id"] = _new_id()
	data["student_id"] = profile["student_id"]
	data["student_name"] = profile["student_name"]
	data["class_code"] = profile["class_code"]
	data["avatar"] = ""
	data["played_at"] = Time.get_datetime_string_from_system(true) + "Z"
	queue.append(data)
	if queue.size() > MAX_QUEUE:
		queue = queue.slice(queue.size() - MAX_QUEUE)
	_save_queue()
	try_sync()


func _headers() -> PackedStringArray:
	var h := PackedStringArray(["apikey: " + SUPABASE_ANON_KEY, "Content-Type: application/json"])
	if SUPABASE_ANON_KEY.begins_with("eyJ"): # legacy anon keys are JWTs
		h.append("Authorization: Bearer " + SUPABASE_ANON_KEY)
	return h


func _on_sync_completed(result: int, response_code: int, _headers_in: PackedStringArray, body: PackedByteArray) -> void:
	_is_syncing = false
	var text := body.get_string_from_utf8()
	if result == HTTPRequest.RESULT_SUCCESS and ((response_code >= 200 and response_code < 300) or response_code == 409):
		var uploaded := _batch_count
		queue = queue.slice(_batch_count)
		_save_queue()
		print("[ReadoSync] Sent %d events to the Teacher Dashboard." % uploaded)
		sync_finished.emit(true, uploaded)
		if not queue.is_empty():
			try_sync.call_deferred()
		return

	if result == HTTPRequest.RESULT_SUCCESS and (text.contains("42501") or response_code == 400 or response_code == 422):
		# The server refused these rows (for example, the class code was deleted).
		# Move them aside so they don't block newer progress. They are kept in REJECTED_PATH.
		push_warning("[ReadoSync] Server rejected %d events (%d): %s" % [_batch_count, response_code, text])
		var rejected: Array = []
		var old = _read_json(REJECTED_PATH)
		if typeof(old) == TYPE_ARRAY:
			rejected = old
		rejected.append_array(queue.slice(0, _batch_count))
		_write_json(REJECTED_PATH, rejected)
		queue = queue.slice(_batch_count)
		_save_queue()
	else:
		print("[ReadoSync] Offline or server busy (code %d). Will try again later." % response_code)
	sync_finished.emit(false, 0)


func _on_check_completed(result: int, response_code: int, _headers_in: PackedStringArray, body: PackedByteArray) -> void:
	if result != HTTPRequest.RESULT_SUCCESS:
		_emit_check(true, "") # offline: accept for now, progress waits on the phone
		return
	if response_code >= 200 and response_code < 300:
		var parsed = JSON.parse_string(body.get_string_from_utf8())
		if typeof(parsed) == TYPE_STRING and parsed != "":
			_emit_check(true, parsed)
		else:
			_emit_check(false, "We could not find that class code. Please check it with your teacher.")
	else:
		_emit_check(true, "")


func _emit_check(is_ok: bool, message: String) -> void:
	class_checked.emit(is_ok, message)


func _on_setup_save(name_edit: LineEdit, code_edit: LineEdit, status: Label, btn: Button) -> void:
	var student_name := name_edit.text.strip_edges()
	var code := code_edit.text.strip_edges().to_upper()
	if student_name == "":
		status.text = "Please type your name."
		return
	if code.length() < 4:
		status.text = "Please type the class code from your teacher."
		return
	btn.disabled = true
	status.text = "Checking the class code..."
	check_class_code(code)
	var res: Array = await class_checked
	if not is_instance_valid(btn):
		return
	btn.disabled = false
	if not res[0]:
		status.text = str(res[1])
		return
	set_profile(student_name, code, str(res[1]))
	_close_setup()


func _close_setup() -> void:
	if _setup_layer != null and is_instance_valid(_setup_layer):
		_setup_layer.queue_free()
	_setup_layer = null


func _make_label(text: String, font_size: int, centered: bool = false, bold: bool = false) -> Label:
	var l := Label.new()
	l.text = text
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER if centered else HORIZONTAL_ALIGNMENT_LEFT
	UIThemeHelper.apply_label_font(l, bold, font_size)
	l.add_theme_color_override("font_color", Color("#3b2410"))
	return l


func _make_line_edit(value: String, placeholder: String, max_len: int) -> LineEdit:
	var e := LineEdit.new()
	e.text = value
	e.placeholder_text = placeholder
	e.max_length = max_len
	e.custom_minimum_size = Vector2(0, 78)
	var f_reg := UIThemeHelper.get_font_regular()
	if f_reg:
		e.add_theme_font_override("font", f_reg)
	e.add_theme_font_size_override("font_size", 32)
	return e


func _make_button(text: String) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(0, 86)
	var f_bold := UIThemeHelper.get_font_bold()
	if f_bold:
		b.add_theme_font_override("font", f_bold)
	b.add_theme_font_size_override("font_size", 32)
	return b


func _new_id() -> String:
	return Crypto.new().generate_random_bytes(16).hex_encode()


func _load_profile() -> void:
	var data = _read_json(PROFILE_PATH)
	if typeof(data) == TYPE_DICTIONARY:
		for key in profile.keys():
			if data.has(key) and data[key] != null:
				profile[key] = str(data[key])
		if data.has("known_students") and typeof(data["known_students"]) == TYPE_DICTIONARY:
			known_students = data["known_students"]
		# Remember any existing profile from older saves under its own key
		if str(profile["student_id"]) != "" and str(profile["student_name"]) != "" and str(profile["class_code"]) != "":
			var cur_key := str(profile["class_code"]).to_upper() + "::" + str(profile["student_name"]).to_lower()
			if not known_students.has(cur_key):
				known_students[cur_key] = str(profile["student_id"])


func _save_profile() -> void:
	var payload := profile.duplicate()
	payload["known_students"] = known_students
	_write_json(PROFILE_PATH, payload)


func _load_queue() -> void:
	var data = _read_json(QUEUE_PATH)
	if typeof(data) == TYPE_ARRAY:
		queue = data


func _save_queue() -> void:
	_write_json(QUEUE_PATH, queue)


func _read_json(path: String) -> Variant:
	if not FileAccess.file_exists(path):
		return null
	return JSON.parse_string(FileAccess.get_file_as_string(path))


func _write_json(path: String, value: Variant) -> void:
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(value))
