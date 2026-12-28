extends SceneTree
# Runs in a separate desktop process. Uses the same scene and 30 Hz clock as the player.
func _initialize() -> void:
	call_deferred("_record")

func _fail(message: String) -> void:
	printerr("PLAYFRAME: " + message)
	quit(2)

func _record() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 3:
		return _fail("Specify the capture folder, frame count, and sync mode.")
	if DisplayServer.get_name() == "headless":
		return _fail("Recording requires a monitor or virtual display.")
	var scene := str(ProjectSettings.get_setting("application/run/main_scene", ""))
	var err := change_scene_to_file(scene)
	if err != OK:
		return _fail("Could not load the main scene.")
	await scene_changed
	var node := current_scene
	var sync := args[2] == "yes"
	if sync and not node.has_method("playframe_seek"):
		return _fail("Implement playframe_seek(frame) or turn off frame sync to record the scene as it starts.")
	if sync and not node.has_method("playframe_start"):
		return _fail("Implement playframe_start(frame) to resume gameplay from the video.")
	for frame in range(int(args[1])):
		if sync:
			node.call("playframe_seek",frame)
		await RenderingServer.frame_post_draw
		var image := root.get_texture().get_image()
		if image == null or image.is_empty():
			return _fail("The viewport did not render an image.")
		image.convert(Image.FORMAT_RGB8)
		if image.save_png(args[0].path_join("%05d.png" % frame)) != OK:
			return _fail("Could not save frame " + str(frame))
	print("PLAYFRAME_CAPTURE_OK")
	quit()
