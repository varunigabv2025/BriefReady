import * as T from 'three'
import art from '../../assets/entry.webp'
import { stations } from '../fixtures/case'

// Camera-mapped mesh. Depth is measured from the entrance viewpoint.
const mix = T.MathUtils.lerp,
  clamp = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => x * x * (3 - 2 * x)
function depth(u: number, v: number) {
  const wall = Math.max(9.8, 12 - 24 * (u - 0.69) ** 2)
  const floor = wall / (1 + Math.max(0, v - 0.59) * 4.6)
  const ceiling = wall / (1 + Math.max(0, 0.35 - v) * 3.8)
  const table = Math.hypot((u - 0.71) / 0.139, Math.max(Math.abs(v - 0.636) - 0.054, 0) / 0.035)
  return mix(Math.max(3.6, Math.min(floor, ceiling)), 6.45, ease(clamp((1.2 - table) * 4)))
}
const position = (u: number, v: number, d: number) => new T.Vector3((u - 0.71) * 2 * d, (0.5 - v) * d, -d)
export function create(canvas: HTMLCanvasElement, fail: () => void) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: devicePixelRatio < 1.4,
    powerPreference: 'low-power',
  })
  const gl = renderer.getContext(),
    debug = gl.getExtension('WEBGL_debug_renderer_info')
  const software =
    !!debug && /swiftshader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
  renderer.setPixelRatio(software ? 1 : Math.min(1.5, devicePixelRatio))
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(50, 2, 0.05, 40)
  const tex = new T.TextureLoader().load(
    art,
    () => {
      dirty = true
    },
    undefined,
    fail,
  )
  tex.colorSpace = T.SRGBColorSpace
  const surface = new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide })
  function panel(start: number, end: number, door = false) {
    const g = new T.PlaneGeometry(1, 1, door ? 1 : 120, door ? 1 : 70)
    const { position: p, uv } = g.attributes
    for (let i = 0; i < p.count; i++) {
      const u = mix(start, end, uv.getX(i)),
        v = 1 - uv.getY(i)
      const a = position(u, v, door ? 3.15 : depth(u, v))
      p.setXYZ(i, a.x, a.y, a.z)
      // Behind the opening panels only a narrow brass reveal is exposed.
      const reveal = u < 0.394 ? 0.394 - (0.394 - u) * 0.28 : Math.min(0.974, u)
      uv.setX(i, door ? u : reveal)
    }
    const m = new T.Mesh(g, surface)
    scene.add(m)
    return m
  }
  panel(0, 1)
  const left = panel(-0.025, 0.394, true),
    right = panel(0.974, 1.025, true)
  // Real volumetric thread model suspended over the central glass table.
  const model = new T.Group()
  scene.add(model)
  model.position.copy(position(0.709, 0.515, 6.1))
  const vertices = [
    [-0.62, -0.13, 0.1],
    [-0.49, 0.1, -0.26],
    [-0.26, -0.015, 0.28],
    [-0.19, 0.21, 0.04],
    [0, 0.34, -0.1],
    [0.08, 0.06, 0.23],
    [0.29, -0.12, 0.05],
    [0.37, 0.17, -0.21],
    [0.51, 0.01, 0.27],
    [0.63, -0.1, -0.12],
    [0, -0.21, -0.12],
  ].map((a) => new T.Vector3(...a))
  const pearl = new T.SphereGeometry(0.019, 14, 10),
    brassLight = new T.MeshBasicMaterial({ color: 0xffdd95 })
  const links: T.Vector3[] = []
  vertices.forEach((v, i) => {
    const m = new T.Mesh(pearl, brassLight)
    m.position.copy(v)
    model.add(m)
    vertices.slice(i + 1).forEach((w) => {
      if (w.distanceTo(v) < 0.59) links.push(v, w)
    })
  })
  const wire = new T.LineBasicMaterial({
    color: 0xffad49,
    transparent: true,
    opacity: 0.5,
    blending: T.AdditiveBlending,
  })
  model.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(links), wire))
  const props = new T.Group()
  scene.add(props)
  const dark = new T.MeshStandardMaterial({ color: 0x271b15, metalness: 0.42, roughness: 0.4 })
  const bronze = new T.MeshStandardMaterial({ color: 0xba8648, metalness: 0.52 })
  const paper = new T.MeshStandardMaterial({ color: 0xe7dcc6 })
  const lamp = new T.MeshBasicMaterial({ color: 0xffd797 })
  const boxGeometry = new T.BoxGeometry()
  function box(
    parent: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: T.Material,
  ) {
    const m = new T.Mesh(boxGeometry, mat)
    m.scale.set(w, h, d)
    m.position.set(x, y, z)
    parent.add(m)
    return m
  }
  const light = new T.DirectionalLight(0xffdeb2, 3)
  light.position.set(0, 5, 2)
  scene.add(light, new T.HemisphereLight(0xffe7d2, 0x321c16, 1.6))
  function desk(u: number, v: number, k: number) {
    const g = new T.Group()
    props.add(g)
    g.position.copy(position(u, v, 4.6))
    g.rotation.y = k * -0.34
    box(g, 0, -0.38, 0, 1.48, 0.68, 0.81, dark)
    box(g, 0, -0.04, 0, 1.6, 0.075, 0.91, bronze)
    box(g, 0, -0.01, 0, 1.61, 0.036, 0.92, dark)
    box(g, 0, -0.055, 0.457, 1.52, 0.006, 0.01, lamp)
    for (let i = -10; i <= 10; i++) box(g, i * 0.065, -0.39, 0.408, 0.007, 0.6, 0.012, bronze)
    if (k < 0) {
      for (let i = 0; i < 6; i++) {
        const p = box(g, -0.1, 0.025 + i * 0.01, 0, 0.59, 0.009, 0.68, paper)
        p.rotation.y = 0.12 * i
      }
      box(g, 0.42, 0.02, 0.16, 0.024, 0.02, 0.36, bronze).rotation.y = 0.2
    } else if (k === 0) {
      for (const s of [-1, 1]) {
        box(g, s * 0.34, 0.047, 0, 0.66, 0.066, 0.75, paper).rotation.z = s * 0.065
        for (let i = 0; i < 7; i++)
          box(g, s * 0.34, 0.085, i * 0.065 - 0.2, 0.42, 0.003, 0.008, bronze).rotation.z = s * 0.065
      }
    } else {
      const screen = new T.Group()
      g.add(screen)
      screen.position.set(0.16, 0.27, 0)
      screen.rotation.x = -0.43
      box(screen, 0, 0, 0, 1.03, 0.59, 0.043, dark)
      for (let i = 0; i < 5; i++) {
        box(screen, -0.39, 0.18 - i * 0.09, 0.024, 0.031, 0.031, 0.005, brassLight)
        box(
          screen,
          -0.07,
          0.18 - i * 0.09,
          0.024,
          0.45 + Math.sin(i) * 0.13,
          0.008,
          0.005,
          i === 0 ? lamp : bronze,
        )
      }
    }
  }
  desk(0.478, 0.805, -1)
  desk(0.699, 0.87, 0)
  desk(0.905, 0.82, 1)
  // Glass wall displays for audio, verification and evaluation.
  function display(u: number, v: number, type: number) {
    const group = new T.Group()
    props.add(group)
    group.position.copy(position(u, v, 8.15))
    group.rotation.y = type === 0 ? 0.43 : -0.28
    const glass = new T.MeshBasicMaterial({ color: 0x261913, transparent: true, opacity: 0.82 })
    box(group, 0, 0, 0, 1.51, 0.77, 0.018, glass)
    box(group, 0, -0.38, 0, 1.52, 0.014, 0.02, bronze)
    for (let i = 0; i < 31; i++) {
      const height =
        type === 0
          ? 0.04 + Math.abs(0.32 * Math.sin(i * 1.7) * Math.cos(i * 0.25))
          : type === 1
            ? 0.5
            : 0.08 + (0.34 * i) / 30 + 0.08 * Math.sin(i)
      box(
        group,
        i * 0.043 - 0.65,
        type === 2 ? height * 0.5 - 0.26 : 0,
        0.02,
        type === 1 ? 0.003 : 0.01,
        height,
        0.004,
        type === 2 ? lamp : brassLight,
      )
    }
    if (type === 1) box(group, 0, 0, 0.03, 1.35, 0.014, 0.006, lamp)
  }
  display(0.47, 0.565, 0)
  display(0.843, 0.48, 1)
  display(0.906, 0.342, 2)
  let screen = -1,
    reduced = false,
    entry = 0,
    zoom = 0,
    focusX = 0.5,
    focusY = 0.5,
    x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    frame = 0,
    last = 0,
    dirty = true
  function pointer(e: PointerEvent) {
    tx = e.clientX / innerWidth - 0.5
    ty = e.clientY / innerHeight - 0.5
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false)
    dirty = true
  }
  function render(now: number) {
    frame = requestAnimationFrame(render)
    const dt = Math.min(0.28, (now - last) / 1000)
    const dest = screen >= 0 ? 1 : 0,
      inside = screen !== -1 ? 1 : 0
    const s = stations[Math.max(0, screen)]
    const settled =
      Math.abs(entry - inside) < 0.001 &&
      Math.abs(zoom - dest) < 0.003 &&
      Math.abs(focusX - s[3] / 100) < 0.002 &&
      Math.abs(focusY - s[4] / 100) < 0.002
    if (
      !dirty &&
      (dt < (software ? 1 / 12 : 1 / 36) ||
        reduced ||
        document.hidden ||
        (settled && (dest || (software && Math.abs(x - tx) + Math.abs(y - ty) < 0.01))))
    )
      return
    last = now
    dirty = false
    const follow = reduced ? 1 : 1 - Math.exp(-dt * 7)
    x = mix(x, reduced ? 0 : tx, follow)
    y = mix(y, reduced ? 0 : ty, follow)
    entry = reduced ? inside : clamp(entry + ((inside ? 1 : -1) * dt) / 0.98)
    zoom = mix(zoom, dest, follow)
    const t = ease(entry)
    focusX = mix(focusX, s[3] / 100, follow)
    focusY = mix(focusY, s[4] / 100, follow)
    const width = mix(1, 0.573, t) * (1 - 0.41 * zoom)
    const height = mix(Math.min(1, (2.04 * innerHeight) / innerWidth), 0.79, t) * (1 - 0.41 * zoom)
    const cx = mix(0.5, 0.689, t) + zoom * 0.43 * (focusX - 0.5)
    const cy = mix(0.5, 0.539, t) + zoom * 0.52 * (focusY - 0.5)
    cam.position.set(x * 0.14 + t * 0.07 + (focusX - 0.5) * zoom * 0.8, -y * 0.085, -t * 0.49 - zoom * 0.64)
    cam.projectionMatrix.makePerspective(
      (cx - 0.71 - width / 2) * 0.1,
      (cx - 0.71 + width / 2) * 0.1,
      (0.5 - cy + height / 2) * 0.05,
      (0.5 - cy - height / 2) * 0.05,
      0.05,
      40,
    )
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    left.position.x = -t * 0.81
    right.position.x = t * 0.6
    model.rotation.y = reduced ? 0 : Math.sin(now * 0.00033) * 0.48 + x * 0.63
    props.position.y = -1.35 * (1 - t)
    props.visible = t > 0.4
    renderer.render(scene, cam)
    if (tex.image) canvas.style.opacity = '1'
  }
  resize()
  frame = requestAnimationFrame(render)
  window.addEventListener('resize', resize)
  window.addEventListener('pointermove', pointer)
  canvas.addEventListener('webglcontextlost', fail)
  return {
    update(n: number, r: boolean) {
      screen = n
      reduced = r
      dirty = true
      if (r) {
        x = 0
        y = 0
      }
    },
    dispose() {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', pointer)
      canvas.removeEventListener('webglcontextlost', fail)
      scene.traverse((m) => {
        if (m instanceof T.Mesh || m instanceof T.Line) {
          m.geometry.dispose()
          m.material.dispose()
        }
      })
      tex.dispose()
      renderer.dispose()
    },
  }
}
