<script lang="ts">
  import { onMount } from 'svelte';
  import { locale, preloadChinese, setLocale, t, type Locale } from '$lib/i18n';

  onMount(() => { void preloadChinese(); });
</script>

<label class="field-label settings-field" for="ui-language">{$t('App Language')}</label>
<select id="ui-language" value={$locale} onchange={(event) => { void setLocale(event.currentTarget.value as Locale); }}>
  <option value="en" lang="en">English</option>
  <option value="zh-CN" lang="zh-CN">简体中文</option>
</select>
