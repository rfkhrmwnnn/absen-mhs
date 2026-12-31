<script setup>
import { computed, ref } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useAttendanceStore } from '../stores/attendance'
import { useLeaveStore } from '../stores/leave'
const auth = useAuthStore()
const store = useAttendanceStore()
const leaves = useLeaveStore()
const open = ref(false)
const key = 'notices-read:' + auth.user.id
const seen = ref(localStorage.getItem(key) || '')
const items = computed(() => {
  const id = auth.user?.id
  const pending = leaves.getPendingLeaves().map((l) => ({
    time: l.submittedAt,
    text: 'Pengajuan izin menunggu pemeriksaan · ' + l.leaveDate,
    url: '/admin/leave-requests',
  }))
  const decisions = leaves
    .getLeavesByStudent(id)
    .filter((l) => l.processedAt)
    .map((l) => ({
      time: l.processedAt,
      text:
        'Izin ' +
        l.leaveDate +
        (l.status === 'approved' ? ' disetujui' : ' ditolak'),
      url: '/student/leave-request',
    }))
  const attendance = store.getAttendancesByStudent(id).map((a) => ({
    time: a.timestamp,
    text: 'Hadir · ' + a.subject,
    url: '/student/history',
  }))
  return (auth.isAdmin ? pending : [...decisions, ...attendance]).sort((a, b) =>
    b.time.localeCompare(a.time),
  )
})
const unread = computed(
  () => items.value.filter((i) => i.time > seen.value).length,
)
function markRead() {
  seen.value = items.value[0]?.time || ''
  localStorage.setItem(key, seen.value)
}
</script>
<template>
  <div class="mb-4 text-sm">
    <div class="flex justify-end">
      <button
        class="glass flex items-center gap-2 rounded-xl px-4 py-2 font-semibold"
        @click="open = !open"
        :aria-expanded="open"
      >
        <svg
          viewBox="0 0 24 24"
          class="w-5 h-5"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          aria-hidden="true"
        >
          <path d="M5 10a7 7 0 0114 0v4l2 3H3l2-3zM10 20q2 3 4 0" />
        </svg>
        Notifikasi
        <span
          aria-live="polite"
          class="bg-sky-700 text-white rounded-full px-2"
          >{{ unread }}</span
        >
      </button>
    </div>
    <section
      v-if="open"
      class="glass rounded-xl mt-2 p-4 max-h-72 overflow-y-auto"
    >
      <button
        v-if="unread"
        class="font-semibold text-primary-700 dark:text-primary-300 mb-2"
        @click="markRead"
      >
        Tandai semua dibaca
      </button>
      <p v-if="!items.length">Belum ada notifikasi.</p>
      <router-link
        v-for="(item, index) in items"
        :key="index"
        :to="item.url"
        @click="open = false"
        class="block py-2 border-t dark:border-gray-700 break-words"
      >
        <span :class="{ 'font-bold': item.time > seen }">{{ item.text }}</span>
        <time class="block text-xs mt-1">{{
          new Date(item.time).toLocaleString('id-ID')
        }}</time>
      </router-link>
    </section>
  </div>
</template>
