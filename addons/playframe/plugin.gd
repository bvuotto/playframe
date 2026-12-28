@tool
extends EditorPlugin

const TITLE := "PlayFrame"
const MENU := "PlayFrame · Export demo…"
const BRIDGE := "PlayFrameBridge"
const BRIDGE_PATH := "res://addons/playframe/bridge.gd"
const CLI := "res://addons/playframe/sdk/godot.cjs"
const CONFIG := "user://playframe-editor.cfg"
const MP4 := "*.mp4 ; MP4 video"
const MP3 := "*.mp3 ; MP3 audio"

var _button: Button
var _dialog: ConfirmationDialog
var _picker: FileDialog
var _target: LineEdit
var _form: GridContainer
var _note: Label
var _preset: LineEdit
var _title: LineEdit
var _video: LineEdit
var _music: LineEdit
var _base: LineEdit
var _out: LineEdit
var _seconds: SpinBox
var _compact: CheckBox
var _shared_runtime: CheckBox
var _sync: CheckBox
var _folder: Button
var _timer: Timer
var _settings := ConfigFile.new()
var _pid := -1
var _status_path := ""
var _output := ""
var _missing_polls := 0
var _last_status := ""
var _scale := 1.0


func _enter_tree() -> void:
	_scale = EditorInterface.get_editor_scale()
	if FileAccess.file_exists(CONFIG):
		_settings.load(CONFIG)
	_button = Button.new()
	_button.flat = true
	_button.text = TITLE
	_button.tooltip_text = "Export a playable demo"
	_button.pressed.connect(_open)
	add_control_to_container(CONTAINER_TOOLBAR, _button)
	add_tool_menu_item(MENU, _open)
	_build_form()


func _enable_plugin() -> void:
	if not ProjectSettings.has_setting("autoload/" + BRIDGE):
		add_autoload_singleton(BRIDGE, BRIDGE_PATH)


func _disable_plugin() -> void:
	if str(ProjectSettings.get_setting("autoload/" + BRIDGE, "")).trim_prefix("*") == BRIDGE_PATH:
		remove_autoload_singleton(BRIDGE)


func _exit_tree() -> void:
	remove_tool_menu_item(MENU)
	if is_instance_valid(_button):
		remove_control_from_container(CONTAINER_TOOLBAR, _button)
		_button.queue_free()
	if is_instance_valid(_dialog):
		_dialog.queue_free()


func _build_form() -> void:
	_dialog = ConfirmationDialog.new()
	_dialog.title = "PlayFrame · Export demo"
	_dialog.dialog_hide_on_ok = false
	_dialog.ok_button_text = "Export"
	_dialog.cancel_button_text = "Close"
	_dialog.confirmed.connect(_export_demo)
	_dialog.min_size = Vector2i(510 * _scale, 350 * _scale)
	EditorInterface.get_base_control().add_child(_dialog)
	var body := VBoxContainer.new()
	body.add_theme_constant_override("separation", int(10 * _scale))
	_dialog.add_child(body)
	var heading := Label.new()
	heading.text = "Video + web game"
	heading.add_theme_font_size_override("font_size", int(20 * _scale))
	body.add_child(heading)
	var info := Label.new()
	info.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	info.text = "Disable threads in the Web preset. Leave the MP4 field blank to record the scene. Frame sync requires playframe_seek() and playframe_start()."
	body.add_child(info)
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	body.add_child(scroll)
	_form = GridContainer.new()
	_form.columns = 2
	_form.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_form.add_theme_constant_override("h_separation", int(16 * _scale))
	_form.add_theme_constant_override("v_separation", int(7 * _scale))
	scroll.add_child(_form)
	var project := ProjectSettings.globalize_path("res://").trim_suffix("/")
	var project_title := str(ProjectSettings.get_setting("application/config/name", "Demo"))
	if project_title.strip_edges().is_empty():
		project_title = "Demo"
	_title = _line("Title", "title", project_title, "Demo title")
	_preset = _line("Web preset", "preset", "Web", "Exact name of the export preset")
	_video = _line("MP4 video", "video", "", "Record the scene automatically", MP4)
	_seconds = SpinBox.new()
	_seconds.min_value = 1
	_seconds.max_value = 180
	_seconds.step = 1
	_seconds.suffix = "s"
	_seconds.value = float(_settings.get_value("export", "seconds", 12))
	_row("Duration", _seconds)
	_music = _line("MP3 music", "music", "", "Optional music for gameplay", MP3)
	_base = _line("Public URL", "base", "", "https://example.com/demo/  (optional)")
	var default_out := project.get_base_dir().path_join(project.get_file() + "-PlayFrame")
	_out = _line("Output folder", "out", default_out, "Choose a folder outside the project", "dir")
	_compact = _option("Compress demo", "compact")
	_shared_runtime = _option("Use shared runtime", "shared_runtime")
	var runtime_help := Label.new()
	runtime_help.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	runtime_help.text = "The player loads the runtime separately and can reuse it across demos. Clear this option to include the runtime in the PVID file."
	_shared_runtime.tooltip_text = runtime_help.text
	_row("", runtime_help)
	_sync = _option("Sync gameplay to the current video frame", "sync", FileAccess.file_exists("res://playframe/sync.flag"))
	_note = Label.new()
	_note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_note.text = "PlayFrame saves the package locally and uses the public URL to generate the embed code."
	_note.max_lines_visible = 4
	body.add_child(_note)
	_folder = Button.new()
	_folder.text = "Open output folder"
	_folder.pressed.connect(func(): OS.shell_open(_output))
	_folder.visible = false
	body.add_child(_folder)
	_picker = FileDialog.new()
	_picker.access = FileDialog.ACCESS_FILESYSTEM
	_picker.file_selected.connect(_selected)
	_picker.dir_selected.connect(_selected)
	_dialog.add_child(_picker)
	_timer = Timer.new()
	_timer.wait_time = 0.45
	_timer.timeout.connect(_poll)
	_dialog.add_child(_timer)


func _row(caption: String, control: Control) -> void:
	var label := Label.new()
	label.text = caption
	_form.add_child(label)
	control.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_form.add_child(control)


func _line(caption: String, key: String, fallback: String, hint: String, filter: String = "") -> LineEdit:
	var input := LineEdit.new()
	input.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	input.placeholder_text = hint
	input.text = str(_settings.get_value("export", key, fallback))
	input.clear_button_enabled = true
	var row := HBoxContainer.new()
	row.add_child(input)
	if not filter.is_empty():
		var browse := Button.new()
		browse.text = "…"
		browse.tooltip_text = "Browse"
		browse.pressed.connect(_browse.bind(input, filter))
		row.add_child(browse)
	_row(caption, row)
	return input


func _option(caption: String, key: String, enabled_by_default: bool = true) -> CheckBox:
	var option := CheckBox.new()
	option.text = caption
	option.button_pressed = bool(_settings.get_value("export", key, enabled_by_default))
	_row("", option)
	return option


func _browse(input: LineEdit, filter: String) -> void:
	_target = input
	_picker.clear_filters()
	if filter == "dir":
		_picker.file_mode = FileDialog.FILE_MODE_OPEN_DIR
		_picker.title = "Select output folder"
	else:
		_picker.file_mode = FileDialog.FILE_MODE_OPEN_FILE
		_picker.title = "Select file"
		_picker.filters = PackedStringArray([filter])
	var start := input.text.get_base_dir() if not input.text.is_empty() else ProjectSettings.globalize_path("res://")
	if DirAccess.dir_exists_absolute(start):
		_picker.current_dir = start
	_picker.popup_centered_ratio(0.75)


func _selected(path: String) -> void:
	if is_instance_valid(_target):
		_target.text = path


func _open() -> void:
	_dialog.popup_centered_clamped(Vector2i(660 * _scale, 610 * _scale), 0.92)


func _show_message(text: String, failure: bool = false) -> void:
	_note.text = text
	_note.tooltip_text = text
	if failure:
		_note.add_theme_color_override("font_color", Color("#ff7969"))
		push_error("PlayFrame · " + text)
	else:
		_note.remove_theme_color_override("font_color")


func _export_demo() -> void:
	if _pid >= 0:
		return
	_folder.visible = false
	if not FileAccess.file_exists(CLI):
		_show_message("SDK missing. Check for the file " + CLI, true)
		return
	var project := ProjectSettings.globalize_path("res://").trim_suffix("/").simplify_path()
	var output := _out.text.strip_edges().replace("\\", "/").simplify_path()
	if _title.text.strip_edges().is_empty() or _preset.text.strip_edges().is_empty():
		_show_message("Enter the demo title and the name of the Web preset.", true)
		return
	if not output.is_absolute_path() or "://" in output or (output.to_lower() + "/").begins_with(project.to_lower() + "/"):
		_show_message("Enter an absolute path to a folder outside the Godot project.", true)
		return
	var video := _video.text.strip_edges()
	var music := _music.text.strip_edges()
	for path in [video, music]:
		if not str(path).is_empty() and (not str(path).is_absolute_path() or not FileAccess.file_exists(path)):
			_show_message("File not found. Check the full path to " + str(path), true)
			return
	var url := _base.text.strip_edges()
	if not url.is_empty() and not url.begins_with("https://"):
		_show_message("The public URL must start with https://", true)
		return
	if not url.is_empty() and not url.ends_with("/"):
		url += "/"
	var values := {
		"preset": _preset.text.strip_edges(), "title": _title.text.strip_edges(),
		"video": video, "music": music, "base": url, "seconds": int(_seconds.value),
		"out": output, "compact": _compact.button_pressed, "sync": _sync.button_pressed,
		"shared_runtime": _shared_runtime.button_pressed
	}
	for key in values:
		_settings.set_value("export", key, values[key])
	_settings.save(CONFIG)
	_output = output
	_status_path = ProjectSettings.globalize_path("user://playframe-%d-%d.txt" % [OS.get_process_id(), Time.get_ticks_msec()])
	var args := PackedStringArray([
		ProjectSettings.globalize_path(CLI), "export",
		"--project", project, "--godot", OS.get_executable_path(),
		"--preset", values.preset, "--title", values.title,
		"--seconds", str(values.seconds), "--out", output,
		"--compact", "yes" if values.compact else "no",
		"--runtime", "shared" if values.shared_runtime else "bundled",
		"--sync", "yes" if values.sync else "no",
		"--status", _status_path
	])
	for key in ["video", "music", "base"]:
		if not str(values[key]).is_empty():
			args.append("--" + key)
			args.append(values[key])
	EditorInterface.save_all_scenes()
	var executable := "node.exe" if OS.get_name() == "Windows" else "node"
	_pid = OS.create_process(executable, args, false)
	if _pid < 0:
		_show_message("Could not start Node.js. Make sure node is on the editor's PATH.", true)
		return
	_dialog.get_ok_button().disabled = true
	_missing_polls = 0
	_last_status = ""
	_show_message("Preparing the export. You can close this window and reopen it later.")
	_timer.start()


func _poll() -> void:
	var status := ""
	if FileAccess.file_exists(_status_path):
		status = FileAccess.get_file_as_string(_status_path).strip_edges()
	if status.begins_with("OK") or status.begins_with("ERROR"):
		var ok := status.begins_with("OK")
		var detail := status.trim_prefix("OK" if ok else "ERROR").strip_edges()
		_end_export(detail if not detail.is_empty() else ("Demo exported." if ok else "Export failed."), ok)
		return
	if status.begins_with("RUNNING") and status != _last_status:
		_last_status = status
		_show_message(status.trim_prefix("RUNNING").strip_edges())
	if not OS.is_process_running(_pid):
		_missing_polls += 1
		if _missing_polls > 2:
			_end_export("The exporter exited without reporting a result. Check the SDK installation and make sure node is on the editor's PATH.", false)


func _end_export(text: String, ok: bool) -> void:
	_timer.stop()
	_pid = -1
	_dialog.get_ok_button().disabled = false
	_folder.visible = ok
	_show_message(text, not ok)
	if ok:
		print("PlayFrame · ", text)
	if FileAccess.file_exists(_status_path):
		DirAccess.remove_absolute(_status_path)
