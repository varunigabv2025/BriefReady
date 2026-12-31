import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

// An interactive desk miniature. Local canvas printing keeps the paper legible at every zoom.
function print(side: number) {
  const c = document.createElement('canvas')
  c.width = 720
  c.height = 880
  const g = c.getContext('2d')!
  const fill = g.createLinearGradient(0, 0, 724, 880)
  fill.addColorStop(0, '#fff7df')
  fill.addColorStop(1, '#e4c9a4')
  g.fillStyle = fill
  g.fillRect(0, 0, 720, 880)
  g.fillStyle = '#352617'
  g.font = 'bold 24px monospace'
  g.fillText('B R I E F R E A D Y      /      ' + (side ? 'E–08' : 'E–05'), 49, 76)
  g.fillRect(49, 108, 620, 3)
  g.font = '78px Georgia'
  g.fillText(side ? 'Client reply' : 'Saffron Table', 49, 223)
  g.font = 'bold 22px monospace'
  g.fillStyle = '#802f1a'
  g.fillText(side ? 'CHANGE REQUEST   •   R-05' : 'ORIGINAL REQUEST   •   R-05', 50, 280)
  g.fillStyle = '#342413'
  g.font = 'italic 49px Georgia'
  const lines = side
    ? ['“Please add Razorpay so', 'guests can pay online.”']
    : ['“We do not want', 'online payments.”']
  lines.forEach((line, i) => g.fillText(line, 50, 384 + i * 54))
  g.fillStyle = '#a53521'
  g.fillRect(50, 457, side ? 425 : 318, 5)
  g.fillStyle = '#806849'
  for (let i = 0; i < 5; i++) g.fillRect(50, 538 + i * 26, [547, 480, 571, 530, 320][i], 5)
  g.save()
  g.translate(190, 750)
  g.rotate(-0.08)
  g.strokeStyle = '#a73824'
  g.lineWidth = 4
  g.strokeRect(-132, -35, 270, 70)
  g.font = 'bold 38px monospace'
  g.fillStyle = '#a73824'
  g.textAlign = 'center'
  g.fillText(side ? 'REVIEW' : 'EXCLUDED', 0, 12)
  g.restore()
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
export function makeDossier(canvas: HTMLCanvasElement, reduce: boolean) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-4, 4, 3, -3, 0.1, 48)
  cam.position.set(0, 0, 13)
  const pmrem = new T.PMREMGenerator(renderer)
  const studio = new RoomEnvironment(),
    env = pmrem.fromScene(studio, 0.035)
  studio.dispose()
  pmrem.dispose()
  scene.environment = env.texture
  scene.environmentIntensity = 0.27
  const sun = new T.DirectionalLight(0xfff5dc, 1.32)
  sun.position.set(-4, 6, 8)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, far: 24 })
  sun.shadow.normalBias = 0.015
  sun.shadow.bias = -0.00015
  scene.add(sun, new T.HemisphereLight(0xffefdd, 0xad7752, 0.42))
  const root = new T.Group()
  scene.add(root)
  const mat = (color: number, metalness = 0, roughness = 0.75) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide })
  const folder = mat(0xc28b4e),
    paper = mat(0xecd8b5),
    red = mat(0xa22514, 0.18, 0.27),
    gold = mat(0xdc9e45, 0.8, 0.18),
    wood = mat(0x37160d, 0.12, 0.32)
  function add(parent: T.Group, geo: T.BufferGeometry, m: T.Material, x: number, y: number, z: number) {
    const o = new T.Mesh(geo, m)
    o.castShadow = true
    o.receiveShadow = true
    o.position.set(x, y, z)
    parent.add(o)
    return o
  }
  function box(
    parent: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: T.Material,
    r = 0.025,
  ) {
    return add(parent, new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z)
  }
  const backing = new T.Group()
  root.add(backing)
  backing.rotation.z = 0.12
  box(backing, -0.32, 0, -0.22, 4.7, 4.07, 0.18, folder, 0.08)
  box(backing, -1.72, 2.09, -0.22, 1.6, 0.44, 0.15, folder, 0.07)
  box(backing, -1.77, 2.165, -0.14, 1.07, 0.06, 0.02, red)
  for (let i = 0; i < 4; i++)
    box(backing, -0.34, 0, -0.125 + 0.035 * i, 4.45, 3.86, 0.032, paper).rotation.z = 0.025 * i
  box(backing, -0.31, -0.15, 0.014, 4.76, 3.72, 0.066, folder)
  box(backing, -2.37, -0.15, 0.052, 0.025, 3.57, 0.01, wood)
  const textures = [print(0), print(1)]
  function sheet(i: number) {
    const g = new T.Group()
    root.add(g)
    box(g, 0, 0, 0, 3.14, 3.84, 0.043, paper)
    const face = add(
      g,
      new T.PlaneGeometry(3.14, 3.84),
      new T.MeshStandardMaterial({ map: textures[i], roughness: 0.98, color: 0xeee1cd }),
      0,
      0,
      0.024,
    )
    face.castShadow = false
    add(g, new T.CylinderGeometry(0.04, 0.04, 0.19, 18), gold, 0.96, 1.63, 0.1).rotation.x = Math.PI / 2
    add(g, new T.SphereGeometry(0.117, 30, 24), red, 0.96, 1.63, 0.214)
    return g
  }
  const a = sheet(0),
    b = sheet(1)
  const glass = new T.Group()
  root.add(glass)
  add(glass, new T.TorusGeometry(0.79, 0.065, 20, 72), gold, 0, 0, 0)
  add(glass, new T.TorusGeometry(0.733, 0.022, 12, 72), wood, 0, 0, 0)
  const lens = add(
    glass,
    new T.SphereGeometry(0.735, 60, 24),
    new T.MeshPhysicalMaterial({
      color: 0xffe8c1,
      roughness: 0.08,
      metalness: 0.32,
      opacity: 0.23,
      transparent: true,
      depthWrite: false,
      clearcoat: 0.94,
    }),
    0,
    0,
    0,
  )
  lens.scale.z = 0.13
  lens.castShadow = false
  function handle(y: number, r: number, h: number, m: T.Material) {
    add(glass, new T.CylinderGeometry(r, r * 0.96, h, 32), m, 0, y, 0)
  }
  handle(-0.98, 0.118, 0.41, gold)
  handle(-1.68, 0.138, 1.07, wood)
  for (const y of [-1.19, -1.31, -2.14, -2.21]) handle(y, 0.149, 0.055, gold)
  add(glass, new T.SphereGeometry(0.143, 24, 20), gold, 0, -2.2, 0).scale.y = 0.51
  const thread = add(root, new T.CylinderGeometry(0.021, 0.021, 1, 12), red, 0, 0, 0)
  const yAxis = new T.Vector3(0, 1, 0)
  let drag = false,
    x = 0,
    y = 0,
    oldX = 0,
    oldY = 0,
    angleX = 0,
    angleY = 0,
    amount = 0,
    target = 0,
    frame = 0,
    last = 0,
    dirty = true
  function request() {
    dirty = true
    if (!frame) frame = requestAnimationFrame(draw)
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    const span = Math.max(2.94, (3.88 * h) / w)
    cam.top = span
    cam.bottom = -span
    cam.right = (span * w) / h
    cam.left = -cam.right
    cam.updateProjectionMatrix()
    request()
  }
  function draw(now: number) {
    frame = 0
    const ease = reduce ? 1 : 1 - Math.exp(-Math.min(80, now - last) * 0.012)
    last = now
    angleX += (x - angleX) * ease
    angleY += (y - angleY) * ease
    amount += (target - amount) * ease
    root.rotation.set(-0.31 + angleX + 0.25 * amount, -0.18 + angleY + 0.18 * amount, 0.055 - 0.05 * amount)
    a.position.set(-0.4 - amount * 1.35, 0.13, 0.42)
    a.rotation.z = -0.055 + 0.15 * amount
    b.position.set(0.51 + amount * 1.23, 0.08, 0.15 + 0.09 * amount)
    b.rotation.z = -0.245 + 0.13 * amount
    glass.position.set(0.85 + amount * 0.33, -0.46 - amount * 0.97, 0.68)
    glass.rotation.z = 0.91 + 0.3 * amount
    glass.scale.setScalar(1 - 0.28 * amount)
    const ends = [a, b].map((g) => new T.Vector3(0.96, 1.63, 0.18).applyEuler(g.rotation).add(g.position))
    thread.position.copy(ends[0]).lerp(ends[1], 0.5)
    thread.scale.y = ends[0].distanceTo(ends[1])
    thread.quaternion.setFromUnitVectors(yAxis, ends[1].sub(ends[0]).normalize())
    if (dirty) renderer.render(scene, cam)
    dirty = false
    if (Math.abs(target - amount) + Math.abs(angleX - x) + Math.abs(angleY - y) > 0.001) request()
  }
  function down(e: PointerEvent) {
    canvas.setPointerCapture(e.pointerId)
    drag = true
    oldX = e.clientX
    oldY = e.clientY
  }
  function move(e: PointerEvent) {
    if (!drag) return
    x = T.MathUtils.clamp(x + (e.clientY - oldY) * 0.009, -0.65, 1.1)
    y = T.MathUtils.clamp(y + (e.clientX - oldX) * 0.009, -1.2, 1.4)
    oldX = e.clientX
    oldY = e.clientY
    request()
  }
  function up() {
    drag = false
  }
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('lostpointercapture', up)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  return {
    spread(value: boolean) {
      target = value ? 1 : 0
      x = 0
      y = 0
      request()
    },
    turn(delta: number) {
      x = 0
      y = delta === 0 ? 0 : T.MathUtils.clamp(y + delta, -1.2, 1.4)
      request()
    },
    dispose() {
      observer.disconnect()
      cancelAnimationFrame(frame)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('lostpointercapture', up)
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.material.dispose()
          obj.geometry.dispose()
        }
      })
      textures.forEach((t) => t.dispose())
      sun.shadow.dispose()
      env.dispose()
      renderer.dispose()
    },
  }
}
