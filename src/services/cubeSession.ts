// What a child has done with Professorterning, on THIS device: which lessons they have been through, so
// the next one can glow. Per child, never synced (cube PRD §2.1), and nothing in it is a score.
//
// The `newSeen` / `kreaSession` lifecycle: `profileStore` attaches and detaches it, and it is cleared
// wherever they clear a child. INERT until attached.
//
// Node-importable, so relative imports carry `.ts`.

export const CUBE_KEY_PREFIX = 'bornelaering-cube:'
export const cubeKeyFor = (profileId: string): string => `${CUBE_KEY_PREFIX}${profileId}`

/** The child's own cube, half way (`ownCube.ts` makes and checks it; here it is only kept). */
export interface OwnSave {
  kind: 'solve' | 'learn'
  start: string
  at: number
  pays: boolean
  layout: string
  hold?: string
  turns?: string
}
export type OwnMode = 'knap' | 'kamera'

export interface CubeRecord {
  /** Lesson ids whose Selv has been done. */
  lessons: string[]
  own?: OwnSave
  /** How the child goes on with their own cube; Knap until they choose otherwise (D9). */
  mode?: OwnMode
  /** The voice is off while they solve their own cube. */
  quiet?: boolean
}
const EMPTY: CubeRecord = { lessons: [] }

const ownOf = (o: unknown): OwnSave | undefined => {
  const s = o as OwnSave | null | undefined
  const good = !!s && (s.kind === 'solve' || s.kind === 'learn') && typeof s.start === 'string' && typeof s.layout === 'string' &&
    Number.isInteger(s.at) && (s.turns === undefined || typeof s.turns === 'string') && (s.hold === undefined || typeof s.hold === 'string')
  return good ? { ...s, pays: s.pays === true } : undefined
}

const storage = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

function read(profileId: string): CubeRecord {
  try {
    const raw = JSON.parse(storage()?.getItem(cubeKeyFor(profileId)) ?? 'null') as Partial<CubeRecord> | null
    const own = ownOf(raw?.own)
    return {
      lessons: Array.isArray(raw?.lessons) ? raw.lessons.filter((x): x is string => typeof x === 'string') : [],
      ...(own ? { own } : {}),
      ...(raw?.mode === 'kamera' ? { mode: 'kamera' as const } : {}),
      ...(raw?.quiet === true ? { quiet: true } : {}),
    }
  } catch {
    return EMPTY
  }
}

export class CubeSession {
  private profileId: string | null = null
  private record: CubeRecord = EMPTY

  attach(profileId: string): void {
    if (!profileId || profileId === this.profileId) return
    this.profileId = profileId
    this.record = read(profileId)
  }

  detach(): void {
    this.profileId = null
    this.record = EMPTY
  }

  /** Forget a child (reset, deletion). */
  clear(profileId?: string | null): void {
    const target = profileId ?? this.profileId
    if (!target) return
    if (target === this.profileId) this.record = EMPTY
    try {
      storage()?.removeItem(cubeKeyFor(target))
    } catch {
      /* ignore */
    }
  }

  /** The guest's cube goes with the first child, like their drawings. Never overwrites the child's own. */
  adopt(from: string, to: string): void {
    const s = storage()
    if (!s || !from || !to || from === to) return
    try {
      const raw = s.getItem(cubeKeyFor(from))
      if (raw != null && s.getItem(cubeKeyFor(to)) == null) s.setItem(cubeKeyFor(to), raw)
      s.removeItem(cubeKeyFor(from))
    } catch {
      /* ignore — the child simply starts at the first lesson */
    }
  }

  lessons(): readonly string[] {
    return this.record.lessons
  }

  markLesson(id: string): void {
    if (!this.record.lessons.includes(id)) this.save({ ...this.record, lessons: [...this.record.lessons, id] })
  }

  own(): OwnSave | null {
    return this.record.own ?? null
  }

  /** `null` = nothing is under way. */
  saveOwn(own: OwnSave | null): void {
    const record = { ...this.record }
    delete record.own
    this.save(own ? { ...record, own } : record)
  }

  mode(): OwnMode {
    return this.record.mode ?? 'knap'
  }

  setMode(mode: OwnMode): void {
    this.save({ ...this.record, mode })
  }

  quiet(): boolean {
    return this.record.quiet ?? false
  }

  setQuiet(quiet: boolean): void {
    this.save({ ...this.record, quiet })
  }

  private save(record: CubeRecord): void {
    if (!this.profileId) return
    this.record = record
    try {
      storage()?.setItem(cubeKeyFor(this.profileId), JSON.stringify(record))
    } catch {
      /* private mode → it is remembered until the app closes */
    }
  }
}

// An adult has passed the gate and read what the camera is for. Per DEVICE, not per child: the system asks
// per device too.
const CAMERA_KEY = 'bl-cube-camera'
export function cameraAllowed(): boolean {
  try { return storage()?.getItem(CAMERA_KEY) === '1' } catch { return false }
}
export function rememberCameraAllowed(): void {
  try { storage()?.setItem(CAMERA_KEY, '1') } catch { /* asked again next time */ }
}

export const cubeSession = new CubeSession()
