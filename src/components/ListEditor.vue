<script setup>
// Shows one list and lets you add, check off and delete items.
// Every change goes through the JSON API in src/pages/api/lists/.
import { ref, onMounted } from 'vue';

const props = defineProps({ listId: { type: String, required: true } });

const status = ref('loading'); // 'loading' | 'ready' | 'not-found' | 'error'
const list = ref(null);
const items = ref([]);
const newText = ref('');
const error = ref('');
const pageUrl = ref('');

const base = `/api/lists/${props.listId}`;

// fetch() wrapper: sends JSON, and turns an error response into an exception
// carrying the API's { error } message.
async function api(path, method = 'GET', body) {
  const response = await fetch(base + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) {
    const err = new Error(data.error);
    err.status = response.status;
    throw err;
  }
  return data;
}

onMounted(async () => {
  pageUrl.value = window.location.href;
  try {
    const data = await api('');
    list.value = data.list;
    items.value = data.items;
    status.value = 'ready';
  } catch (err) {
    status.value = err.status === 404 ? 'not-found' : 'error';
  }
});

async function addItem() {
  error.value = '';
  try {
    const item = await api('/items', 'POST', { text: newText.value });
    items.value.push(item);
    newText.value = '';
  } catch (err) {
    error.value = err.message;
  }
}

async function toggle(item) {
  error.value = '';
  try {
    const updated = await api(`/items/${item.id}`, 'PATCH', { done: !item.done });
    item.done = updated.done;
  } catch (err) {
    error.value = err.message;
  }
}

async function remove(item) {
  error.value = '';
  try {
    await api(`/items/${item.id}`, 'DELETE');
    items.value = items.value.filter((i) => i.id !== item.id);
  } catch (err) {
    error.value = err.message;
  }
}
</script>

<template>
  <p v-if="status === 'loading'">Loading…</p>
  <p v-else-if="status === 'not-found'">List not found. <a href="/lists/">Make a new list</a>.</p>
  <p v-else-if="status === 'error'" class="error">Something went wrong loading this list.</p>

  <section v-else>
    <h2>{{ list.title }}</h2>

    <ul>
      <li v-for="item in items" :key="item.id">
        <label :class="{ done: item.done }">
          <input type="checkbox" :checked="item.done" @change="toggle(item)" />
          {{ item.text }}
        </label>
        <button class="delete" @click="remove(item)" :aria-label="`Delete ${item.text}`">✕</button>
      </li>
    </ul>
    <p v-if="items.length === 0"><em>No items yet.</em></p>

    <form @submit.prevent="addItem">
      <input v-model="newText" required maxlength="200" placeholder="New item" />
      <button>Add</button>
    </form>
    <p v-if="error" class="error">{{ error }}</p>

    <p class="share">Share this link: <code>{{ pageUrl }}</code></p>
  </section>
</template>

<style scoped>
ul { list-style: none; padding: 0; }
li { display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem 0; }
.done { text-decoration: line-through; color: #888; }
.delete { border: none; background: none; color: #b00020; cursor: pointer; }
input:not([type]) { padding: 0.3rem; margin-right: 0.5rem; }
.error { color: #b00020; }
.share { margin-top: 2rem; font-size: 0.9rem; color: #555; }
</style>
