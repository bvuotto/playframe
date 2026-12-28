extends Node2D
## Lumen is a one-tap reef game. Each simulation tick lasts 1/30 of a second.
const CENTERS := [488, 368, 550, 405, 522, 340, 452, 560, 395]
const X := 148.0
const STEP := 1.0 / 30.0
const SKY := Color("77fbff")
const GOLD := Color("ffdc68")
const INK := Color("061435")
const WHITE := Color("edffff")
var tick := 0
var depth := 482.0
var speed := -4.0
var lives := 3
var pearls := 0
var last_pearl := -1
var burst := -100
var hit := -100
var pulse := -100
var active := false
var held := false
var impulse := false
var elapsed := 0.0
var sea: Texture2D
var halo: Texture2D
var font: Font
var bold: FontVariation

func _ready() -> void:
 font = ThemeDB.fallback_font
 bold = FontVariation.new()
 bold.base_font = font
 bold.variation_embolden = 0.9
 # Procedural color ramps keep the demo independent of image files.
 var img := Image.create(2, 256, false, Image.FORMAT_RGBA8)
 var ramp := Gradient.new()
 ramp.offsets = PackedFloat32Array([0.0, 0.09, 0.30, 0.65, 1.0])
 ramp.colors = PackedColorArray([Color("062754"), Color("0da7bd"), Color("0c5f8f"), Color("17295d"), Color("100b32")])
 for i in 256:
  for k in 2:
   img.set_pixel(k, i, ramp.sample(i/255.0))
 sea = ImageTexture.create_from_image(img)
 var glow_img := Image.create(96,96,false,Image.FORMAT_RGBA8)
 for i in 96:
  for j in 96:
   var d := Vector2(i-47.5,j-47.5).length()/48.0
   glow_img.set_pixel(i,j,Color(1,1,1,pow(maxf(0,1-d),2.0)))
 halo = ImageTexture.create_from_image(glow_img)
 playframe_seek(0)
 if not OS.has_feature("web") and not OS.get_cmdline_args().has("--script"):
  playframe_start(0)

func center(index: int) -> float:
 return CENTERS[posmod(index,CENTERS.size())]

func gate(index: int) -> float:
 return 356.0 + 280.0*index - tick*4.0

func first_gate() -> int:
 return maxi(0,floori((tick*4.0-356.0)/280.0))

func playframe_seek(frame: int) -> void:
 active = false
 held = false
 elapsed = 0
 impulse = false
 tick = 0
 depth = 482.0
 speed = -4.0
 lives = 3
 pearls = 0
 last_pearl = -1
 burst = -100
 hit = -100
 pulse = -100
 for i in clampi(frame,0,359):
  var progress := maxf(0,(tick+6.0-52.0)/70.0)
  var j := floori(progress)
  var target := lerpf(center(j),center(j+1),progress-j)
  advance(speed>=-0.7 and depth>=target+25.0)
 queue_redraw()

func playframe_start(frame: int) -> void:
 playframe_seek(frame)
 active = true
 queue_redraw()

func playframe_pause(paused: bool) -> void:
 held = paused
 impulse = false

func advance(boost: bool) -> void:
 tick += 1
 if boost:
  speed = -8.65
  pulse = tick
 speed = minf(8,speed+0.58)
 depth = clampf(depth+speed,146.0,806.0)
 var danger := depth>=806 or depth<=146
 var start := first_gate()
 for i in range(start,start+4):
  var dx := gate(i)-X
  var dy := center(i)-depth
  if i>last_pearl and dx*dx+dy*dy <= 1764:
   pearls += 1
   last_pearl = i
   burst = tick
  if absf(dx)<44 and absf(dy)>132:
   danger = true
 if danger and tick-hit>42:
  lives -= 1
  hit = tick
  speed = -6 if depth>480 else 6

func _process(delta: float) -> void:
 if not active or held or lives<=0:
  return
 elapsed += minf(delta,0.14)
 while elapsed>=STEP and lives>0:
  elapsed -= STEP
  advance(impulse)
  impulse = false
 queue_redraw()

func _input(e: InputEvent) -> void:
 if not active or held:
  return
 var tap: bool = e is InputEventScreenTouch and e.pressed
 tap = tap or (e is InputEventMouseButton and e.button_index==MOUSE_BUTTON_LEFT and e.pressed)
 tap = tap or (e is InputEventKey and e.pressed and not e.echo and e.keycode in [KEY_SPACE,KEY_UP,KEY_W])
 if tap:
  if lives<=0:
   playframe_start(0)
  else:
   impulse = true

func disk(x: float,y: float,r: float,c: Color) -> void:
 draw_circle(Vector2(x,y),r,c,true,-1,true)

func oval(x: float,y: float,w: float,h: float,c: Color) -> void:
 draw_set_transform(Vector2(x,y),0,Vector2(1,h/w))
 disk(0,0,w,c)
 draw_set_transform(Vector2.ZERO)

func glow(x: float,y: float,r: float,c: Color) -> void:
 draw_texture_rect(halo,Rect2(x-r,y-r,r*2,r*2),false,c)

func poly(points: Array,c: Color) -> void:
 draw_colored_polygon(PackedVector2Array(points),c)

func line(a: Vector2,b: Vector2,w: float,c: Color) -> void:
 draw_line(a,b,c,w,true)

func word(txt: String,x: float,y: float,size: int,c: Color=WHITE,heavy: bool=true) -> void:
 var face: Font = bold if heavy else font
 draw_string(face,Vector2(x-264,y),txt,HORIZONTAL_ALIGNMENT_CENTER,528,size,c)

func sparkle(x: float,y: float,r: float,c: Color) -> void:
 poly([Vector2(x-r,y),Vector2(x-r*0.18,y-r*0.18),Vector2(x,y-r*1.35),Vector2(x+r*0.18,y-r*0.18),Vector2(x+r,y),Vector2(x+r*0.18,y+r*0.18),Vector2(x,y+r*1.35),Vector2(x-r*0.18,y+r*0.18)],c)

func water(t: float) -> void:
 draw_texture_rect(sea,Rect2(0,0,540,960),false)
 glow(370,100,370,Color("84fff66f"))
 for i in 9:
  var x := i*97.0+sin(i*3+t)*18
  var w := 12.0 + posmod(317*i,50)
  draw_polygon(PackedVector2Array([Vector2(x,78),Vector2(x+w,78),Vector2(x+w-195,680),Vector2(x-260,680)]),PackedColorArray([Color("b2ffff2d"),Color("b2ffff2d"),Color("a0ffff00"),Color("a0ffff00")]))
 for i in 43:
  var x := fposmod(i*127.8 - 9*t,620)-40
  var y := 81 + (i*17)%42 + 4*sin(i+t*1.4)
  oval(x,y,9+(i*23)%30,1.7,Color("a9fbff47"))
 for layer in 3:
  var terrain := PackedVector2Array([Vector2(-30,960)])
  for i in 22:
   var x := i*30.0-30
   var a := x + t*(13+layer*17)
   var y := 570+layer*106+sin(a*0.012+layer*8)*64+cos(a*0.023)*28+sin(a*0.06)*10
   terrain.append(Vector2(x,y))
  terrain.append(Vector2(600,960))
  draw_colored_polygon(terrain,[Color("163366a8"),Color("111f4bcf"),Color("0d153a")][layer])
 for i in 11:
  var x := fposmod(546+38*t+cos(i*3.4)*65+i*16,825)-100
  var y := 280+47*sin(0.6*t+i*1.5)+9*i
  var n := 0.55 + 0.4*sin(i*2.1)
  var c := Color("04346292")
  oval(x,y,17*n,6*n,c)
  poly([Vector2(x-12*n,y),Vector2(x-22*n,y-6*n),Vector2(x-22*n,y+6*n)],c)
 for i in 80:
  var x := fposmod(i*280.73-t*(6+posmod(i*759,40)),560)-10
  var y := fposmod(i*286.6-t*17,820)+90
  var r := 1.0+0.8*sin(i*0.74+t)
  if i%8==2:
   draw_arc(Vector2(x,y),r+3,0,TAU,12,Color("bffaff69"),1.2,true)
   disk(x-1,y-2,1.2,Color("bffaffe0"))
  else:
   disk(x,y,r,Color("bffaff77"))

func polyp(x: float,tip: float,dir: float,k: int) -> void:
 var base := 832.0 if dir>0 else 88.0
 var tall := absf(tip-base)
 var dark := Color("52165b")
 var mid := Color("ba296b")
 var light := Color("ff538d")
 var hi := Color("ffb2ae")
 for j in 5:
  var r := (j-2)*16.0
  var reach := minf(tall-7,absf(r)*1.8+posmod(k*j*71,32))
  var tx := x+r
  var ty := tip+dir*reach
  var a := Vector2(x+r*0.55,base)
  var b := Vector2(x+r*0.5,lerpf(base,ty,0.7))
  var c := Vector2(tx,ty+dir*18)
  var d := Vector2(tx,ty)
  var points := PackedVector2Array([a,b,c,d])
  draw_polyline(points,dark,21,true)
  draw_polyline(points,mid,13,true)
  draw_polyline(PackedVector2Array([b,c,d]),light,10,true)
  var side := signf(r)
  if j!=2:
   var branch := Vector2(tx+side*13,ty+dir*27)
   line(c,branch,7,light)
   line(branch,branch+Vector2(0,-dir*12),7,light)
   disk(branch.x,branch.y-dir*12,4,hi)
  glow(tx,ty,33,Color("ff4998b2"))
  disk(tx,ty,8,light)
  disk(tx-1,ty-dir*2,5,hi)
 for m in 9:
  var sx := x-44+posmod(k*17+27*m,92)
  var sy := base-dir*posmod(k*317+11*m,37)
  disk(sx,sy,17+posmod(m*21,13),Color("45154e"))
  disk(sx-3,sy-dir*4,11,Color("722063"))
  disk(sx-6,sy-dir*11,4,light)

func pearl(x: float,y: float,t: float) -> void:
 glow(x,y,68,Color("ffab29da"))
 draw_arc(Vector2(x,y),24+sin(4*t)*2,0,TAU,32,Color("ffe978af"),1.5,true)
 disk(x,y,15,Color("ff813a"))
 disk(x,y-2,14,GOLD)
 disk(x-2,y-4,10,Color("fff5a8"))
 disk(x-5,y-7,5,Color.WHITE)
 sparkle(x+17,y-12,7+3*sin(6*t),WHITE)

func jelly(x: float,y: float,t: float) -> void:
 if tick-hit<30 and tick%4<2:
  return
 var d := clampf((tick-pulse)/12.0,0,1)
 var squash := sin(6*t)*2+5*(1-d)
 glow(x,y,110,Color("00ffd782"))
 for j in 6:
  var pts := PackedVector2Array()
  for i in 10:
   var a := (j-2.5)*6 + 4*sin(i*0.8+j+t*5)*i*0.15
   pts.append(Vector2(x+a-i*1.8,y+9+(i*(3.0+sin(j)*0.9))*d+i*1.3))
  draw_polyline(pts,Color("55dfe5") if j%2==0 else Color("6d8bff"),4.7,true)
  disk(pts[9].x,pts[9].y,2.7,WHITE)
 var w := 32+squash
 oval(x,y-2,w,28-squash,Color("5afde4"))
 oval(x,y+2,w-3,22-squash,Color("1ecedb"))
 oval(x,y+10,w-4,11,Color("396dc6"))
 for j in 5:
  var z := j-2
  disk(x+z*w*0.38,y+11-z*z*1.1,7.8,Color("9affed"))
 oval(x-7,y-18+squash,11,4,WHITE)
 disk(x-21,y-10+squash,3,WHITE)
 for j in 2:
  var px := x-4+j*19
  oval(px,y-1,3.8,6,INK)
  disk(px+1,y-3,1.4,WHITE)
  oval(px-6+j*12,y+5,4.2,2.4,Color("ff9fe3"))
 draw_arc(Vector2(x+5,y+1),3.7,0.15,PI-0.15,10,INK,1.8,true)
 for j in 7:
  var a := fposmod(t*1.8+0.334*j,1)
  disk(x-26-a*80,y+17+7*sin(4*t+0.9*j)-speed*3*a,2.6*(1-a),Color("72edffbb"))

func hud() -> void:
 draw_rect(Rect2(0,0,540,87),Color("041733"))
 draw_rect(Rect2(0,85,540,2),Color("54ede1"))
 for i in 3:
  var x := 34+i*31
  var c := Color("ff669e") if i<lives else Color("313b61")
  disk(x-5,42,6.8,c)
  disk(x+5,42,6.8,c)
  poly([Vector2(x-11,45),Vector2(x,56),Vector2(x+11,45)],c)
 word("L U M E N",270,56,35,SKY)
 disk(413,43,11,GOLD)
 disk(410,40,4,Color.WHITE)
 word("%03d"%pearls,471,56,34)
 draw_rect(Rect2(0,832,540,128),Color("081430"))
 draw_rect(Rect2(0,831,540,2),Color("4261ac"))
 if lives<=0:
  word("DIVE OVER",270,882,31,GOLD)
  word("Tap to dive again",270,925,23)
 elif active:
  word("TAP TO SWIM UP",270,887,27,SKY)
  word("Dodge the coral",270,922,21,WHITE,false)
 else:
  var cap := ["COLLECT PEARLS","DODGE THE CORAL","TAP TO SWIM UP","YOUR TURN!"]
  word(cap[floori(tick/90.0)%4],270,889,35,WHITE)
  for i in 4:
   draw_rect(Rect2(160+i*56,917,48,5),SKY if i==floori(tick/90.0) else Color("284666"))

func _draw() -> void:
 var t := tick/30.0
 water(t)
 var start := first_gate()
 for i in range(start,start+5):
  var x := gate(i)
  if x< -82 or x>622:
   continue
  var y := center(i)
  polyp(x,y-150,-1,i+3)
  polyp(x,y+150,1,i+7)
  if i>last_pearl:
   pearl(x,y,t)
 jelly(X,depth,t)
 if tick-burst<25:
  var f := (tick-burst)/25.0
  for i in 9:
   var a := i*TAU/9.0
   sparkle(X+cos(a)*97*f,depth+sin(a)*97*f,10*(1-f),GOLD)
  word("+1",X+36,depth-38-54*f,29,Color(GOLD,1-f))
 hud()
