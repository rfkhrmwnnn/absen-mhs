<script setup>
import { computed, ref } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useAttendanceStore } from '../stores/attendance'

const auth = useAuthStore()
const store = useAttendanceStore()
const subject = ref('')
const month = ref('')
const history = computed(() =>
  store
    .getAttendancesByStudent(auth.user?.id)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
)
const subjects = computed(() =>
  [...new Set(history.value.map((a) => a.subject))].sort(),
)
const rows = computed(() =>
  history.value.filter(
    (a) =>
      (!subject.value || a.subject === subject.value) &&
      a.date.startsWith(month.value),
  ),
)
const time = (stamp) =>
  new Date(stamp).toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  })
function resetFilters() {
  month.value = ""
  subject.value = ""
}
</script>

<template>
  <section class="max-w-4xl mx-auto">
    <h1 class="text-2xl font-bold mb-5">Riwayat kehadiran</h1>
    <div class="glass rounded-2xl p-5">
      <div class="grid sm:grid-cols-2 gap-4">
        <label
          >Mata kuliah
          <select class="input-field mt-2" v-model="subject">
            <option value="">Semua mata kuliah</option>
            <option v-for="name in subjects" :key="name">{{ name }}</option>
          </select>
        </label>
        <label
          >Bulan<input class="input-field mt-2" v-model="month" type="month"
        /></label>
      </div>
      <div class="flex justify-between py-5 text-sm">
        <span role="status">{{ rows.length }} kehadiran</span>
        <button
          class="font-semibold text-primary-700 dark:text-primary-300"
          @click="resetFilters"
        >
          Hapus filter
        </button>
      </div>
      <p v-if="!rows.length">Tidak ada kehadiran yang sesuai.</p>
      <ul class="divide-y dark:divide-gray-700">
        <li
          v-for="a in rows"
          :key="a.id"
          class="flex items-center gap-3 justify-between py-4"
        >
          <div class="break-words min-w-0">
            <strong>{{ a.subject }}</strong>
            <p class="text-sm text-gray-600 dark:text-gray-300">
              {{ time(a.timestamp) }}
            </p>
          </div>
          <span
            class="rounded-full bg-green-100 text-green-800 px-3 py-1 text-xs font-bold"
            >Hadir</span
          >
        </li>
      </ul>
    </div>
  </section>
</template>
