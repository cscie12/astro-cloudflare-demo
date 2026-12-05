<script setup>
// Creates a list with POST /api/lists, then goes to the new list's page.
import { ref } from 'vue';

const title = ref('');
const error = ref('');
const saving = ref(false);

async function createList() {
  error.value = '';
  saving.value = true;
  try {
    const response = await fetch('/api/lists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: title.value }),
    });
    const data = await response.json();
    if (!response.ok) {
      error.value = data.error;
      return;
    }
    window.location.href = `/lists/${data.id}`;
  } catch {
    error.value = 'Could not reach the server.';
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <form @submit.prevent="createList">
    <label>
      List title
      <input v-model="title" required maxlength="200" placeholder="Groceries" />
    </label>
    <button :disabled="saving">Create list</button>
    <p v-if="error" class="error">{{ error }}</p>
  </form>
</template>

<style scoped>
input { margin: 0 0.5rem; padding: 0.3rem; }
.error { color: #b00020; }
</style>
