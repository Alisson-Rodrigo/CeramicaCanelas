import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { api } from '@/lib/api';

export interface ExpenseCategory {
  id: string;
  name: string;
  nameGroupCategory?: string;
}

const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

interface CategoryPage {
  items: ExpenseCategory[];
  totalItems: number;
}

interface ExpenseCategoryPickerProps {
  value: ExpenseCategory | null;
  onChange: (category: ExpenseCategory) => void;
}

export function ExpenseCategoryPicker({ value, onChange }: ExpenseCategoryPickerProps) {
  const inputId = useId();
  const dialogId = `${inputId}-dialog`;
  const labelId = `${inputId}-label`;
  const valueId = `${inputId}-value`;
  const listId = `${inputId}-options`;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<AbortController | null>(null);
  const [categories, setCategories] = useState<ExpenseCategory[] | null>(null);
  const [hasLoadError, setHasLoadError] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);

  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const options = (categories ?? []).filter((category) => {
    if (!terms.length) return true;
    const searchable = normalize(`${category.name} ${category.nameGroupCategory ?? ''}`);
    return terms.every((term) => searchable.includes(term));
  });
  const selected = categories?.find((category) => category.id === value?.id) ?? value;

  useEffect(() => () => requestRef.current?.abort(), []);

  async function loadCategories() {
    if (requestRef.current) return;
    const controller = new AbortController();
    requestRef.current = controller;
    setHasLoadError(false);
    try {
      const items = new Map<string, ExpenseCategory>();
      const pageSize = 100;
      let page = 1;
      let totalPages: number;
      do {
        const { data } = await api.get<CategoryPage>('/api/financial/launch-categories/paged', {
          params: { Page: page, PageSize: pageSize },
          signal: controller.signal,
        });
        for (const category of data.items) items.set(category.id, category);
        totalPages = Math.ceil(data.totalItems / pageSize);
        page++;
      } while (page <= totalPages);
      if (!controller.signal.aborted) setCategories([...items.values()]);
    } catch {
      if (!controller.signal.aborted) setHasLoadError(true);
    } finally {
      requestRef.current = null;
    }
  }

  function updateQuery(nextQuery: string) {
    setQuery(nextQuery);
    setActiveIndex(-1);
    if (listRef.current) listRef.current.scrollTop = 0;
  }

  function open() {
    updateQuery('');
    dialogRef.current?.showModal();
    inputRef.current?.focus();
    if (!categories && !hasLoadError) void loadCategories();
  }

  function close() {
    dialogRef.current?.close();
  }

  function select(category: ExpenseCategory) {
    onChange(category);
    close();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      if (options[activeIndex]) select(options[activeIndex]);
      else if (options.length === 1) select(options[0]);
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!options.length) return;

      const nextIndex = event.key === 'ArrowDown'
        ? Math.min(activeIndex + 1, options.length - 1)
        : activeIndex < 0 ? options.length - 1 : Math.max(activeIndex - 1, 0);
      setActiveIndex(nextIndex);
    }
  }

  useEffect(() => {
    if (activeIndex >= 0) {
      listRef.current?.children[activeIndex]?.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  return (
    <div>
      <span id={labelId} className="mb-1 block text-xs font-bold uppercase text-slate-500">
        Categoria da despesa
      </span>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-controls={dialogId}
        aria-labelledby={`${labelId} ${valueId}`}
        aria-describedby={selected?.nameGroupCategory ? `${inputId}-group` : undefined}
        onClick={open}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm hover:border-blue-400 focus-visible:outline-2 focus-visible:outline-blue-500"
      >
        <span className="min-w-0 wrap-break-word">
          <span id={valueId} className={selected ? 'font-medium text-slate-800' : 'text-slate-600'}>
            {selected?.name ?? 'Selecionar categoria'}
          </span>
          {selected?.nameGroupCategory && (
            <span id={`${inputId}-group`} className="block text-xs text-slate-600">{selected.nameGroupCategory}</span>
          )}
        </span>
        <ChevronDown aria-hidden="true" size={18} className="shrink-0 text-slate-500" />
      </button>

      <dialog
        ref={dialogRef}
        id={dialogId}
        aria-labelledby={`${dialogId}-title`}
        onClick={(event) => { if (event.target === event.currentTarget) close(); }}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-xl bg-white p-0 text-slate-800 shadow-xl backdrop:bg-black/50"
      >
        <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
          <div className="border-b border-slate-200 px-4 pb-3 pt-2 sm:px-5">
            <div className="mb-1 flex items-center justify-between gap-3">
              <h3 id={`${dialogId}-title`} className="font-semibold">Selecionar categoria da despesa</h3>
              <button type="button" aria-label="Fechar busca" onClick={close} className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-500">
                <X aria-hidden="true" size={20} />
              </button>
            </div>
            <div className="relative">
              <Search aria-hidden="true" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                ref={inputRef}
                id={inputId}
                role="combobox"
                aria-label="Buscar por categoria ou grupo"
                aria-autocomplete="list"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={options[activeIndex] ? `${listId}-${activeIndex}` : undefined}
                type="text"
                autoComplete="off"
                placeholder="Buscar por categoria ou grupo"
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white py-2 pl-10 pr-12 text-base text-slate-800 outline-none placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500 sm:text-sm"
                value={query}
                onChange={(event) => updateQuery(event.target.value)}
                onKeyDown={handleKeyDown}
              />
              {query && (
                <button
                  type="button"
                  aria-label="Limpar busca"
                  className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-500"
                  onClick={() => { updateQuery(''); inputRef.current?.focus(); }}
                >
                  <X aria-hidden="true" size={16} />
                </button>
              )}
            </div>
          </div>

          <div id={listId} ref={listRef} role="listbox" aria-label="Categorias da despesa" className="max-h-80 min-h-0 divide-y divide-slate-100 overflow-y-auto overscroll-contain">
            {options.map((category, index) => (
              <div
                id={`${listId}-${index}`}
                key={category.id}
                role="option"
                aria-selected={category.id === value?.id}
                className={`flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2 text-slate-800 hover:bg-blue-50 sm:px-5 ${activeIndex === index ? 'bg-blue-50' : ''}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => select(category)}
              >
                <span className="min-w-0 flex-1 wrap-break-word">
                  <span className="block text-sm font-medium">{category.name}</span>
                  <span className="block text-xs text-slate-600">{category.nameGroupCategory ?? 'Sem categoria principal'}</span>
                </span>
                {category.id === value?.id && <Check aria-hidden="true" size={16} className="shrink-0 text-blue-600" />}
              </div>
            ))}
          </div>

          {hasLoadError ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-sm sm:px-5">
              <p role="status" className="text-slate-700">Não foi possível carregar as categorias.</p>
              <button
                type="button"
                className="min-h-10 rounded font-medium text-blue-700 underline focus-visible:outline-2 focus-visible:outline-blue-500"
                onClick={() => { inputRef.current?.focus(); void loadCategories(); }}
              >
                Tentar novamente
              </button>
            </div>
          ) : (
            <p role="status" className="shrink-0 border-t border-slate-100 px-4 py-3 text-xs text-slate-600 sm:px-5">
              {!categories ? 'Carregando categorias…' : options.length ? `${options.length} ${options.length === 1 ? 'categoria encontrada' : 'categorias encontradas'}.` : terms.length ? 'Nenhuma categoria encontrada. Tente outro termo.' : 'Nenhuma categoria cadastrada.'}
            </p>
          )}
        </div>
      </dialog>
    </div>
  );
}
