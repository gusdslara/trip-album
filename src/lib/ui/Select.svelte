<script lang="ts">
  import { Check, ChevronDown } from '@lucide/svelte';
  import { tick } from 'svelte';

  export interface SelectOption {
    value: string;
    label: string;
  }

  interface Props {
    label?: string;
    value: string;
    options: SelectOption[];
    disabled?: boolean;
    compact?: boolean;
    testid?: string;
    onchange?: (value: string) => void;
  }

  let { label, value = $bindable(), options, disabled = false, compact = false, testid, onchange }: Props = $props();

  const uid = $props.id();
  const nativeId = `${uid}-native`;
  const listboxId = `${uid}-listbox`;

  let open = $state(false);
  let highlightedIndex = $state(-1);
  let triggerEl = $state<HTMLButtonElement | null>(null);
  let listboxEl = $state<HTMLDivElement | null>(null);

  let placement = $state<'bottom' | 'top'>('bottom');
  let menuStyle = $state('');

  const selectedIndex = $derived(options.findIndex((opt) => opt.value === value));
  const selectedLabel = $derived(selectedIndex >= 0 ? options[selectedIndex]!.label : '');

  function updatePosition() {
    if (!triggerEl) return;
    const rect = triggerEl.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      closeMenu(false);
      return;
    }

    const gap = 6;
    const margin = 12;
    const maxCap = 256; // 16rem
    const estimatedHeight = Math.min(maxCap, options.length * 44 + 10);
    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;

    const openUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    placement = openUp ? 'top' : 'bottom';

    const available = openUp ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(88, Math.min(maxCap, available));
    const width = Math.min(rect.width, window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));

    if (openUp) {
      const bottom = Math.max(margin, window.innerHeight - rect.top + gap);
      menuStyle = `left:${left}px;width:${width}px;bottom:${bottom}px;max-height:${maxHeight}px;`;
    } else {
      const top = rect.bottom + gap;
      menuStyle = `left:${left}px;width:${width}px;top:${top}px;max-height:${maxHeight}px;`;
    }
  }

  async function openMenu() {
    if (disabled || !options.length) return;
    highlightedIndex = selectedIndex >= 0 ? selectedIndex : 0;
    updatePosition();
    open = true;
    await tick();
    scrollHighlightedIntoView();
  }

  function closeMenu(restoreFocus = false) {
    if (!open) return;
    open = false;
    if (restoreFocus) triggerEl?.focus();
  }

  function toggle() {
    if (open) closeMenu(true);
    else void openMenu();
  }

  function selectValue(next: string) {
    const changed = next !== value;
    value = next;
    closeMenu(true);
    if (changed) onchange?.(next);
  }

  function moveHighlight(delta: number) {
    if (!options.length) return;
    const current = highlightedIndex >= 0 ? highlightedIndex : selectedIndex >= 0 ? selectedIndex : 0;
    highlightedIndex = (current + delta + options.length) % options.length;
  }

  function scrollHighlightedIntoView() {
    if (!listboxEl || highlightedIndex < 0) return;
    const el = listboxEl.querySelector<HTMLElement>(`[data-option-index="${highlightedIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }

  function handleTriggerKeydown(event: KeyboardEvent) {
    if (disabled) return;
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        void openMenu();
      }
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        moveHighlight(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        moveHighlight(-1);
        break;
      case 'Home':
        event.preventDefault();
        highlightedIndex = 0;
        break;
      case 'End':
        event.preventDefault();
        highlightedIndex = Math.max(0, options.length - 1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (highlightedIndex >= 0 && options[highlightedIndex]) {
          selectValue(options[highlightedIndex]!.value);
        }
        break;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
        break;
      case 'Tab':
        closeMenu(false);
        break;
    }
  }

  $effect(() => {
    if (!open) return;
    const handleScroll = (event: Event) => {
      if (listboxEl && event.target instanceof Node && listboxEl.contains(event.target)) return;
      updatePosition();
    };
    const handleResize = () => updatePosition();
    const handleWindowKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
      }
    };

    window.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleWindowKeydown, { capture: true });

    return () => {
      window.removeEventListener('scroll', handleScroll, { capture: true });
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleWindowKeydown, { capture: true });
    };
  });

  $effect(() => {
    if (open && highlightedIndex >= 0) {
      scrollHighlightedIntoView();
    }
  });
</script>

<div class="block">
  {#if label}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
    <label
      for={nativeId}
      class={compact ? 'mb-1 block text-xs font-medium text-muted' : 'field-label'}
      onclick={(event) => {
        event.preventDefault();
        if (!disabled) {
          triggerEl?.focus();
          toggle();
        }
      }}
    >
      {label}
    </label>
  {/if}

  <select
    id={nativeId}
    class="sr-only"
    tabindex="-1"
    {disabled}
    {value}
    onchange={(event) => {
      const next = event.currentTarget.value;
      value = next;
      onchange?.(next);
    }}
  >
    {#each options as option (option.value)}
      <option value={option.value}>{option.label}</option>
    {/each}
  </select>

  <button
    bind:this={triggerEl}
    type="button"
    role="combobox"
    class={['field select-trigger', compact && 'text-sm']}
    aria-haspopup="listbox"
    aria-expanded={open}
    aria-controls={open ? listboxId : undefined}
    aria-activedescendant={open && highlightedIndex >= 0 ? `${uid}-opt-${highlightedIndex}` : undefined}
    data-testid={testid}
    {disabled}
    onclick={toggle}
    onkeydown={handleTriggerKeydown}
  >
    <span class="min-w-0 flex-1 truncate">{selectedLabel}</span>
    <ChevronDown size={16} class={['select-chevron shrink-0 text-muted', open && 'rotate-180']} aria-hidden="true" />
  </button>

  {#if open}
    <div class="fixed inset-0 z-40" aria-hidden="true" onclick={() => closeMenu(false)}></div>
    <div
      bind:this={listboxEl}
      id={listboxId}
      role="listbox"
      tabindex="-1"
      class="select-listbox"
      data-placement={placement}
      data-testid={testid ? `${testid}-listbox` : undefined}
      style={menuStyle}
    >
      {#each options as option, index (option.value)}
        <button
          id={`${uid}-opt-${index}`}
          type="button"
          role="option"
          tabindex="-1"
          class={['select-option', compact && 'text-sm']}
          aria-selected={option.value === value}
          data-option-index={index}
          data-highlighted={index === highlightedIndex}
          onpointerenter={() => (highlightedIndex = index)}
          onclick={() => selectValue(option.value)}
        >
          <span class="min-w-0 flex-1 truncate">{option.label}</span>
          {#if option.value === value}
            <Check size={16} class="shrink-0 text-film" aria-hidden="true" />
          {/if}
        </button>
      {/each}
    </div>
  {/if}
</div>
