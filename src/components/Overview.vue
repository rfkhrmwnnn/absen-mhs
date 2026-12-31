<script setup>
import { computed, ref, onUnmounted } from 'vue'
import {
  useAttendanceStore,
  localDate,
  sessionState,
} from '../stores/attendance'
import { useAuthStore } from '../stores/auth'
import { useLeaveStore } from '../stores/leave'

const auth = useAuthStore()
const store = useAttendanceStore()
const leave = useLeaveStore()
const now = ref(new Date())
const timer = setInterval(() => (now.value = new Date()), 15000)
onUnmounted(() => clearInterval(timer))
const days = computed(() =>
  Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now.value)
    date.setDate(date.getDate() - 6 + i)
    const key = localDate(date)
    return {
      key,
      label: date.toLocaleDateString('id-ID', { weekday: 'short' }),
      count: store.attendances.filter((a) => a.date === key).length,
    }
  }),
)
const max = computed(() => Math.max(1, ...days.value.map((day) => day.count)))
const active = computed(() =>
  store.qrCodes.filter(
    (q) => sessionState(q, now.value.getTime()) === 'berlangsung',
  ),
)
const metrics = computed(() => [
  ['Mahasiswa terdaftar', auth.getStudents().length, '/admin/students'],
  ['Kehadiran hari ini', days.value[6].count, '/admin/attendance'],
  ['Sesi berlangsung', active.value.length, '/admin/create-qr'],
  ['Izin menunggu', leave.getPendingLeaves().length, '/admin/leave-requests'],
])
</script>

<template>
  <section class="space-y-6 max-w-6xl mx-auto">
    <div
      class="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-sky-800 to-indigo-800 p-6 text-white"
    >
      <div>
        <p class="text-xs uppercase tracking-widest text-sky-100">
          {{ now.toLocaleDateString('id-ID', { dateStyle: 'full' }) }}
        </p>
        <h1 class="mt-2 text-2xl sm:text-3xl font-bold">Ringkasan absensi</h1>
      </div>
      <router-link
        class="bg-white text-indigo-900 rounded-xl py-3 px-4 font-semibold"
        to="/admin/create-qr"
        >+ Buat sesi QR</router-link
      >
    </div>
    <div class="grid grid-cols-2 xl:grid-cols-4 gap-3">
      <router-link
        v-for="[label, value, url] in metrics"
        :key="url"
        :to="url"
        class="glass card-hover rounded-2xl p-4 flex flex-col justify-between"
      >
        <span class="text-sm">{{ label }}</span>
        <strong class="text-3xl mt-2">{{ value }}</strong>
      </router-link>
    </div>
    <div class="grid xl:grid-cols-3 gap-5">
      <div class="glass rounded-2xl p-5 xl:col-span-2">
        <h2 class="font-bold text-lg">Kehadiran tujuh hari terakhir</h2>
        <p class="text-sm text-gray-500 dark:text-gray-300">
          Satu mahasiswa bisa hadir di beberapa sesi.
        </p>
        <ol class="grid grid-cols-7 gap-2 mt-5">
          <li
            v-for="day in days"
            :key="day.key"
            class="text-center text-xs sm:text-sm"
          >
            <div
              class="h-40 flex flex-col justify-end items-center gap-1 border-b dark:border-gray-600"
            >
              <strong>{{ day.count }}</strong>
              <div
                aria-hidden="true"
                class="rounded-t w-full max-w-10 bg-sky-600 dark:bg-sky-400"
                :style="{ height: (day.count / max) * 78 + '%' }"
              ></div>
            </div>
            <div class="mt-2">{{ day.label }}</div>
          </li>
        </ol>
      </div>
      <div class="glass rounded-2xl p-5">
        <h2 class="font-bold text-lg mb-4">Sesi berlangsung</h2>
        <p v-if="!active.length" class="text-sm">Belum ada sesi berlangsung.</p>
        <div
          v-for="q in active"
          :key="q.id"
          class="py-3 border-b dark:border-gray-700 break-words"
        >
          <strong>{{ q.subject }}</strong>
          <p class="text-sm">
            {{ q.startTime }} – {{ q.endTime }} ·
            {{ store.getAttendancesByQR(q.id).length }} hadir
          </p>
        </div>
        <router-link
          to="/admin/create-qr"
          class="inline-block mt-5 font-semibold text-primary-700 dark:text-primary-300"
          >Kelola sesi →</router-link
        >
      </div>
    </div>
    <p class="text-sm text-gray-500 dark:text-gray-400">
      Mode lokal · Data hanya tersedia di profil browser ini.
    </p>
  </section>
</template>
