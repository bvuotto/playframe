extends Node
## PlayFrame bridge. The editor and native builds run without JavaScript.

var _message_callback: JavaScriptObject
var _window: JavaScriptObject
var _scene_ready := false
var _start_frame := -1
var _pause_requested := false


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	if not OS.has_feature("web"):
		return
	_window = JavaScriptBridge.get_interface("window")
	if _window == null:
		return
	if not (_window.playframeHost is bool and _window.playframeHost):
		return
	_message_callback = JavaScriptBridge.create_callback(_on_message)
	_window.playframeBind(_message_callback)
	# Autoloads enter the scene tree before the main scene.
	await get_tree().process_frame
	while get_tree().current_scene == null or not get_tree().current_scene.is_node_ready():
		await get_tree().process_frame
	_scene_ready = true
	_window.playframeReady()
	if _start_frame >= 0:
		_start(_start_frame)
	if _pause_requested:
		_pause(true)


func _on_message(args: Array) -> void:
	if args.is_empty() or not args[0] is JavaScriptObject:
		return
	var event: JavaScriptObject = args[0]
	if not event.data is JavaScriptObject:
		return
	var data: JavaScriptObject = event.data
	match data.type:
		"pf-start":
			var value: Variant = data.frame
			if (value is int or value is float) and is_finite(float(value)) and value >= 0 and value < 5400:
				_start_frame = int(value)
				if _scene_ready:
					_start(_start_frame)
		"pf-pause":
			if data.paused is bool:
				_pause_requested = data.paused
				if _scene_ready:
					_pause(_pause_requested)


func _start(frame: int) -> void:
	var scene := get_tree().current_scene
	if scene != null and scene.has_method("playframe_start"):
		scene.call("playframe_start", frame)


func _pause(value: bool) -> void:
	var scene := get_tree().current_scene
	if scene != null and scene.has_method("playframe_pause"):
		scene.call("playframe_pause", value)
	else:
		get_tree().paused = value


func _exit_tree() -> void:
	if _window != null and _message_callback != null:
		_window.playframeBind(null)
	_message_callback = null
	_window = null
