<template>
    <div v-html="strAboutContent"></div>
</template>

<script setup lang="ts">
import { onBeforeMount } from 'vue';
import { api } from '~utils';

let strAboutContent = api.i18n.getMessage("aboutContent");
const strIssue = api.i18n.getMessage("issue");
const extName = api.runtime.getManifest().name;
const version = api.runtime.getManifest().version;
const author = api.runtime.getManifest().author as any;

onBeforeMount(() => {
    strAboutContent = strAboutContent.replace("{name}", extName).replace("{version}", version).replace("{author}", author);
})
</script>