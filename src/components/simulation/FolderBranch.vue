<script setup lang="ts">
import type {LessonFolderNode} from '@/simulation/module/types'
defineProps<{node:LessonFolderNode}>()
</script>
<template><li class="sim-folder-node" :data-folder-state="node.state"><div><strong>{{node.label}}</strong><span v-if="node.note">{{node.note}}</span></div><ul v-if="node.children?.length"><FolderBranch v-for="child in node.children" :key="child.label" :node="child"/></ul></li></template>
