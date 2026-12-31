import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createPinia, setActivePinia } from 'pinia'
import {
  useAttendanceStore,
  sessionState,
  localDate,
} from '../src/stores/attendance.js'

const data = new Map()
globalThis.localStorage = {
  getItem: (key) => data.get(key),
  setItem: (key, value) => data.set(key, value),
}
const start = new Date(2026, 0, 1, 8, 0).getTime()
const session = {
  subject: 'Pemrograman',
  date: '2026-01-01',
  startTime: '08:00',
  endTime: '09:00',
}

beforeEach((t) => {
  data.clear()
  setActivePinia(createPinia())
  t.mock.method(Date, 'now', () => start)
})

async function issue() {
  const store = useAttendanceStore()
  const { id } = await store.createQRCode(session)
  await store.refreshCode(id)
  return { store, qr: store.qrCodes[0] }
}

test('jadwal mengikuti tanggal lokal dan batas akhir eksklusif', () => {
  const q = { ...session, isActive: true }
  assert.equal(localDate(new Date(2026, 0, 1, 0, 1)), session.date)
  assert.equal(sessionState(q, start - 1), 'terjadwal')
  assert.equal(sessionState(q, start), 'berlangsung')
  assert.equal(sessionState(q, start + 3600000), 'selesai')
})

test('sesi baru menolak jam terbalik dan mata kuliah kosong', async () => {
  const store = useAttendanceStore()
  for (const patch of [{ endTime: '07:00' }, { subject: ' ' }])
    await assert.rejects(async () =>
      store.createQRCode({ ...session, ...patch }),
    )
})

test('rotasi menolak token dan kode lama, mencatat kode baru', async () => {
  const { store, qr } = await issue()
  assert.match(qr.manualCode, /^\d{6}$/)
  assert.equal(qr.expiresAt, start + 60000)
  Date.now.mock.mockImplementation(() => start + 60000)
  await assert.rejects(
    async () => store.recordAttendance(2, qr.id, qr.token),
    /kedaluwarsa/,
  )
  await store.refreshCode(qr.id)
  const next = store.qrCodes[0]
  assert.notEqual(next.token, qr.token)
  await assert.rejects(
    async () => store.recordAttendanceByCode(2, qr.manualCode),
    /kedaluwarsa/,
  )
  await store.recordAttendanceByCode(2, next.manualCode)
  assert.equal(store.getAttendancesByStudent(2).length, 1)
  assert.equal(store.getAttendancesByStudent(3).length, 0)
})

test('QR valid hanya sekali per mahasiswa termasuk setelah rotasi dan muat ulang', async () => {
  const { store, qr } = await issue()
  await assert.rejects(async () => store.recordAttendance(2, qr.id))
  await store.recordAttendance(2, qr.id, qr.token)
  Date.now.mock.mockImplementation(() => start + 65000)
  const other = useAttendanceStore(createPinia())
  await other.refreshCode(qr.id)
  await assert.rejects(
    async () => other.recordAttendanceByCode(2, other.qrCodes[0].manualCode),
    /sudah/,
  )
  await other.recordAttendance(3, qr.id, other.qrCodes[0].token)
  assert.equal(other.getAttendancesByQR(qr.id).length, 2)
})

test('penonaktifan langsung membatalkan kedua kode', async () => {
  const { store, qr } = await issue()
  await store.deactivateQRCode(qr.id)
  await assert.rejects(async () => store.recordAttendance(2, qr.id, qr.token))
  await assert.rejects(async () =>
    store.recordAttendanceByCode(2, qr.manualCode),
  )
})

test('riwayat lama dipertahankan, kode statis tidak berlaku', async () => {
  data.set('attendances', JSON.stringify([{ studentId: 4, qrCodeId: 1 }]))
  data.set(
    'qrCodes',
    JSON.stringify([
      { ...session, id: 1, manualCode: '123456', isActive: true },
    ]),
  )
  const store = useAttendanceStore()
  await assert.rejects(async () => store.recordAttendanceByCode(2, '123456'))
  await store.refreshCode(1)
  assert.ok(store.qrCodes[0].token)
  assert.equal(store.getAttendancesByStudent(4).length, 1)
})
