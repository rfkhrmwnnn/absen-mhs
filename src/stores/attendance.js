import { defineStore } from 'pinia'
import { ref, onScopeDispose } from 'vue'

export function localDate(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join(
    '-',
  )
}

export function sessionState(qr, now = Date.now()) {
  if (!qr?.isActive) return 'nonaktif'
  const start = Date.parse(qr.date + 'T' + qr.startTime)
  const end = Date.parse(qr.date + 'T' + qr.endTime)
  if (!Number.isFinite(start) || !(end > start)) return 'tidak valid'
  return now < start ? 'terjadwal' : now >= end ? 'selesai' : 'berlangsung'
}

const read = (key) => JSON.parse(localStorage.getItem(key) || '[]')
function save(key, target, rows) {
  localStorage.setItem(key, JSON.stringify(rows))
  target.value = rows
}

// Serialize read-modify-write operations between tabs where Web Locks is available.
function write(task) {
  return globalThis.window?.navigator?.locks
    ? navigator.locks.request('absen-v2', task)
    : task()
}

export const useAttendanceStore = defineStore('attendance', () => {
  const attendances = ref(read('attendances'))
  const qrCodes = ref(read('qrCodes'))
  function sync({ key }) {
    if (!key || key === 'attendances') attendances.value = read('attendances')
    if (!key || key === 'qrCodes') qrCodes.value = read('qrCodes')
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', sync)
    onScopeDispose(() => window.removeEventListener('storage', sync))
  }

  function createQRCode(data) {
    return write(() => {
      const rows = read('qrCodes')
      const session = {
        subject: data.subject.trim(),
        date: data.date,
        startTime: data.startTime,
        endTime: data.endTime,
        description: data.description || '',
        id: Math.max(
          Date.now(),
          ...rows.map((q) => Number(q.id) + 1).filter(Number.isFinite),
        ),
        isActive: true,
        createdAt: new Date().toISOString(),
      }
      if (
        !session.subject ||
        !['berlangsung', 'terjadwal'].includes(sessionState(session))
      )
        throw new Error('Isi mata kuliah dan pilih jadwal yang belum berakhir.')
      save('qrCodes', qrCodes, [...rows, session])
      return session
    })
  }

  function update(id, deactivate) {
    return write(() => {
      const rows = read('qrCodes')
      const qr = rows.find((row) => row.id === id)
      if (!qr?.isActive) return
      const now = Date.now()
      if (deactivate) {
        qr.isActive = false
        delete qr.token
        delete qr.manualCode
        delete qr.expiresAt
      } else {
        if (
          sessionState(qr, now) !== 'berlangsung' ||
          (qr.token && qr.expiresAt > now)
        )
          return
        const used = new Set(rows.map((row) => row.manualCode))
        let code
        do {
          code = String(
            100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000),
          )
        } while (used.has(code))
        qr.manualCode = code
        qr.token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
          n.toString(16).padStart(2, '0'),
        ).join('')
        qr.expiresAt = Math.min(
          now + 60000,
          Date.parse(qr.date + 'T' + qr.endTime),
        )
      }
      save('qrCodes', qrCodes, rows)
    })
  }

  function record(studentId, match) {
    return write(() => {
      const now = Date.now()
      const qr = read('qrCodes').find(
        (q) =>
          match(q) &&
          q.token &&
          q.expiresAt > now &&
          sessionState(q, now) === 'berlangsung',
      )
      if (!qr)
        throw new Error(
          'Kode salah atau kedaluwarsa. Gunakan kode terbaru dari admin.',
        )
      if (studentId == null) throw new Error('Silakan masuk kembali.')
      const rows = read('attendances')
      if (rows.some((a) => a.studentId === studentId && a.qrCodeId === qr.id))
        throw new Error('Anda sudah melakukan absensi untuk sesi ini')
      const item = {
        id: now,
        studentId,
        qrCodeId: qr.id,
        subject: qr.subject,
        date: qr.date,
        timestamp: new Date(now).toISOString(),
        status: 'present',
      }
      save('attendances', attendances, [...rows, item])
      return item
    })
  }

  return {
    attendances,
    qrCodes,
    createQRCode,
    refreshCode: (id) => update(id, false),
    deactivateQRCode: (id) => update(id, true),
    recordAttendance: (studentId, id, token) =>
      record(studentId, (q) => q.id === id && q.token === token),
    recordAttendanceByCode: (studentId, code) =>
      record(studentId, (q) => /^\d{6}$/.test(code) && q.manualCode === code),
    getAttendancesByStudent: (id) =>
      attendances.value.filter((a) => a.studentId === id),
    getAttendancesByQR: (id) =>
      attendances.value.filter((a) => a.qrCodeId === id),
    getAllAttendances: () => attendances.value,
    getActiveQRCodes: () => qrCodes.value.filter((q) => q.isActive),
  }
})
