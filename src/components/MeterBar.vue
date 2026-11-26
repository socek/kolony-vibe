<script setup>
import { computed } from 'vue'
import { pct } from '../game/format.js'

// after – prognoza (np. stan po przylocie statku z Imperium): przyrost to osobny odcinek „inc”, ubytek – „dec”
const props = defineProps({ value: { type: Number, default: 0 }, max: { type: Number, default: 1 }, cls: { type: String, default: '' }, after: { type: Number, default: null } })
const w = v => pct(v, props.max) + '%'
const base = computed(() => w(props.after == null ? props.value : Math.min(props.value, props.after)))
const diff = computed(() => props.after == null || props.after === props.value ? null
  : { cls: props.after > props.value ? 'inc' : 'dec', width: pct(Math.abs(props.after - props.value), props.max) + '%' })
</script>

<template>
  <div class="meter"><i :class="cls" :style="{ width: base }"></i><i v-if="diff" :class="diff.cls" :style="{ width: diff.width }" data-after></i></div>
</template>
