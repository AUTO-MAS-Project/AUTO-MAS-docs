<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{ en?: boolean }>()
const names = ['MFW', 'M9A', 'MSS']
const selected = ref(['M9A'])
const shared = [
  { title: ['服务插件', 'Service plugins'], names: ['agent-env', 'project-update', 'runner'] },
  { title: ['共享库', 'Libraries'], names: ['native', 'interface', 'adapter-kit'] },
]
const count = computed(() => selected.value.length)
const summary = computed(() => props.en
  ? `6 shared packages + ${count.value} adapter${count.value === 1 ? '' : 's'} = ${6 + count.value} packages`
  : `6 个共享包 + ${count.value} 个专项 = ${6 + count.value} 个包`)
</script>

<template>
  <figure class="mfw-map">
    <fieldset>
      <legend>{{ en ? 'Select one or more adapters' : '选择一个或多个专项，查看依赖数量' }}</legend>
      <div class="mfw-grid">
        <label v-for="name in names" :key="name" :class="{ active: selected.includes(name) }">
          <input
            v-model="selected"
            type="checkbox"
            :value="name"
            :disabled="count === 1 && selected.includes(name)"
          >
          {{ name }}
        </label>
      </div>
    </fieldset>
    <div class="mfw-bridge">{{ en ? 'Each adapter uses all six packages below' : '每个专项都依赖下面六个包' }}</div>
    <div v-for="row in shared" :key="row.title[0]" class="mfw-row">
      <strong>{{ row.title[en ? 1 : 0] }}</strong>
      <div class="mfw-grid">
        <span v-for="name in row.names" :key="name">{{ name }}</span>
      </div>
    </div>
    <figcaption>
      <output aria-live="polite">{{ summary }}</output>
      <small>{{ en ? 'The host supplies auto-mas-core separately.' : 'auto-mas-core 由宿主提供，单独计算。' }}</small>
    </figcaption>
  </figure>
</template>

<style scoped>
.mfw-map {
  margin: 24px 0;
  padding: clamp(12px, 3vw, 22px);
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 14px;
}
.mfw-map fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
.mfw-map legend { font-weight: 600; padding: 0; }
.mfw-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 6px;
}
.mfw-grid > * {
  padding: 8px 2px;
  border-radius: 7px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  text-align: center;
  font: 500 13px/1.5 var(--vp-font-family-mono);
  overflow-wrap: anywhere;
}
.mfw-map label {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  cursor: pointer;
}
.mfw-map input { accent-color: var(--vp-c-brand-1); width: 15px; height: 15px; }
.mfw-map label.active { border-color: var(--vp-c-brand-1); background: var(--vp-c-brand-soft); }
.mfw-map label:focus-within { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; }
.mfw-bridge { color: var(--vp-c-text-2); text-align: center; padding: 14px 0 2px; }
.mfw-row { margin-bottom: 12px; }
.mfw-map figcaption { padding-top: 12px; border-top: 1px solid var(--vp-c-divider); }
.mfw-map output { display: block; font-size: 16px; font-weight: 650; color: var(--vp-c-brand-1); }
.mfw-map small { display: block; color: var(--vp-c-text-2); font-size: 13px; }
@media (max-width: 520px) {
  .mfw-grid { gap: 4px; }
  .mfw-row .mfw-grid { grid-template-columns: 1fr; }
  .mfw-map label { gap: 4px; }
}
</style>
